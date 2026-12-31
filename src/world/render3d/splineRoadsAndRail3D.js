// Project Love Fighter v3.8.0 (Final Polish & Release) — Subdivided 3D Terrain-Hugging Plazas + Granite Curb Skirts,
// Smooth Miter/Swallowtail-Clamped Curved Sidewalks, Single Straight Crosswalks & Zero-Gap Modeled 3D Entrances.

import * as THREE from 'three';
import * as HeightField from '../schema/heightField.js';
import {
  buildArcLengthTable,
  sampleByArcLength,
  offsetPolyline,
  projectPointToPolyline,
  pointInPolygon,
  segmentIntersection2D,
  normalizeAngle,
  smoothstep,
  clamp,
} from '../spline/splineMath.js';
import {
  applyPalworldStyle,
  ensureArchitecturalUVs,
  getPalworldSurfaceMaps,
  createNaturalForestRoadMaterial,
  createSoftDirtSkirtMaterial,
  createPath3DCurbMaterial,
  createSandstoneBastionMaterial,
} from './palworldMaterials.js';
import { attachHoneyWetRoadShader } from '../honeyWetRoad3D.js';

const TILE = 10;

function safeGetPalworldSurfaceMaps(kind) {
  if (typeof document === 'undefined') return null;
  try {
    return getPalworldSurfaceMaps(kind);
  } catch (_) {
    return null;
  }
}

function makeCanvas2D(w, h) {
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(w, h);
  }
  const noop = () => {};
  const grad = { addColorStop: noop };
  const ctx = {
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    font: '16px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    shadowColor: 'transparent',
    shadowBlur: 0,
    fillRect: noop,
    clearRect: noop,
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
    fillText: noop,
    strokeText: noop,
    measureText: (t) => ({ width: String(t || '').length * 10 }),
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
  };
  return { width: w, height: h, getContext: () => ctx };
}

function paintAsphaltBase(ctx, w, h) {
  // Sunlit Palworld slate-blue road asphalt (unified across roads, highways & junctions)
  ctx.fillStyle = '#566275';
  ctx.fillRect(0, 0, w, h);

  // Soft painterly variation (zero harsh pixel noise)
  for (let i = 0; i < 36; i++) {
    const x = (i * 73) % w;
    const y = (i * 139) % h;
    const r = 24 + (i % 5) * 10;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(148,168,196,0.08)' : 'rgba(34,42,56,0.10)');
    g.addColorStop(1, 'rgba(86,98,117,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function createAsphaltRibbonTexture(isHighway = false) {
  const w = 256;
  const h = 256;
  const c = makeCanvas2D(w, h);
  const ctx = c.getContext('2d');

  paintAsphaltBase(ctx, w, h);

  // Crisp edge lines
  ctx.fillStyle = 'rgba(248, 250, 252, 0.82)';
  ctx.fillRect(10, 0, 5, h);
  ctx.fillRect(w - 15, 0, 5, h);

  // Crisp dashed center divider
  ctx.fillStyle = isHighway ? '#fef08a' : '#f8fafc';
  for (let y = 14; y < h; y += 64) {
    ctx.fillRect(w * 0.5 - 4, y, 8, 34);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createUnmarkedJunctionAsphaltTexture() {
  const w = 256;
  const h = 256;
  const c = makeCanvas2D(w, h);
  const ctx = c.getContext('2d');

  // Solid #566275 painted asphalt base with subtle painterly micro-variation, ZERO white/yellow stripes
  paintAsphaltBase(ctx, w, h);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createEdgeOnlyCollarAsphaltTexture() {
  const w = 256;
  const h = 256;
  const c = makeCanvas2D(w, h);
  const ctx = c.getContext('2d');

  // Exact same #566275 asphalt base + outer curb edge lines, ZERO center dashes under crosswalks/stop bars
  paintAsphaltBase(ctx, w, h);
  ctx.fillStyle = 'rgba(248, 250, 252, 0.82)';
  ctx.fillRect(10, 0, 5, h);
  ctx.fillRect(w - 15, 0, 5, h);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createCrosswalkMarkingTexture() {
  const w = 256;
  const h = 128;
  const c = makeCanvas2D(w, h);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  const drawPill = (x, y, pw, ph, r) => {
    const rad = Math.min(r, pw * 0.5, ph * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + pw - rad, y);
    ctx.quadraticCurveTo(x + pw, y, x + pw, y + rad);
    ctx.lineTo(x + pw, y + ph - rad);
    ctx.quadraticCurveTo(x + pw, y + ph, x + pw - rad, y + ph);
    ctx.lineTo(x + rad, y + ph);
    ctx.quadraticCurveTo(x, y + ph, x, y + ph - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
    ctx.fill();
  };

  // Crisp SimplePoly-style pedestrian zebra crosswalk bars (junction side: v in 0.08..0.66 -> y in 44..118)
  const barCount = 6;
  const marginX = 14;
  const usableW = w - marginX * 2;
  const slotW = usableW / barCount;
  const barW = slotW * 0.58;
  for (let i = 0; i < barCount; i++) {
    const bx = marginX + i * slotW + (slotW - barW) * 0.5;
    ctx.fillStyle = 'rgba(30, 41, 59, 0.24)';
    drawPill(bx - 1, 43, barW + 2, 74, 4);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
    drawPill(bx, 44, barW, 72, 4);
  }

  // Crisp white stop bar (Haltelinie) across the approaching right-hand lane (y in 10..24)
  ctx.fillStyle = 'rgba(30, 41, 59, 0.25)';
  drawPill(marginX - 1, 9, usableW * 0.48 + 2, 16, 3);
  ctx.fillStyle = 'rgba(248, 250, 252, 0.95)';
  drawPill(marginX, 10, usableW * 0.48, 14, 3);

  // Subtle yield dashes on outgoing half
  for (let k = 0; k < 3; k++) {
    const dx = w * 0.54 + k * 34;
    ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
    drawPill(dx, 12, 20, 9, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createTransitionApronTexture(kind = 'country') {
  const w = 256;
  const h = 256;
  const c = makeCanvas2D(w, h);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  const isSand = kind === 'sand_road';
  const targetMid = isSand ? '#e2cfa0' : '#8a7e6c';
  const targetEnd = isSand ? '#e8d59c' : '#6c6862';

  // Rounded natural curb-crossover bell silhouette (v=0 at bottom y=h is sidewalk curb edge; v=1 at top y=0 fades into gravel/sand)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(18, h - 2);
  ctx.quadraticCurveTo(24, h * 0.48, 34, 10);
  ctx.quadraticCurveTo(w * 0.5, 2, w - 34, 10);
  ctx.quadraticCurveTo(w - 24, h * 0.48, w - 18, h - 2);
  ctx.closePath();
  ctx.clip();

  // Warm sidewalk limestone/cobble threshold blending smoothly into earth gravel or beach sand (ZERO dark slate border!)
  const bg = ctx.createLinearGradient(0, h, 0, 0);
  bg.addColorStop(0.0, '#dfd7c8');
  bg.addColorStop(0.22, '#cec4b1');
  bg.addColorStop(0.55, targetMid);
  bg.addColorStop(0.84, targetEnd);
  bg.addColorStop(1.0, isSand ? 'rgba(232, 213, 156, 0.0)' : 'rgba(108, 104, 98, 0.0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle lowered granite/cobble curb stones flush along the sidewalk edge
  const blockCount = 8;
  const bw = (w - 44) / blockCount;
  for (let i = 0; i < blockCount; i++) {
    const bx = 22 + i * bw;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(236, 230, 218, 0.78)' : 'rgba(214, 206, 191, 0.78)';
    ctx.fillRect(bx + 2, h - 30, bw - 4, 20);
    ctx.strokeStyle = 'rgba(112, 102, 88, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx + 2, h - 30, bw - 4, 20);
  }

  // Soft pebble scatter blending into the forest/sand lane
  for (let i = 0; i < 48; i++) {
    const px = 38 + ((i * 67) % (w - 76));
    const py = 26 + ((i * 97) % (h - 66));
    const fade = clamp((py - 18) / (h * 0.75), 0.06, 0.42);
    const rad = 3.5 + (i % 4) * 2.0;
    ctx.fillStyle =
      i % 2 === 0
        ? isSand
          ? `rgba(255, 247, 224, ${fade * 0.45})`
          : `rgba(196, 184, 164, ${fade * 0.38})`
        : isSand
          ? `rgba(176, 140, 82, ${fade * 0.32})`
          : `rgba(74, 68, 58, ${fade * 0.32})`;
    ctx.beginPath();
    ctx.ellipse(px, py, rad * 1.15, rad * 0.85, (i % 5) * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

// (v3.9) `createCountryLaneTexture` removed — its white edge stripes & r=22 polka-dot circles caused the
// artificial look of `bav_forest`; country lanes now use `createNaturalForestRoadMaterial` (palworldMaterials.js).


function createSidewalkRibbonTexture() {
  const c = makeCanvas2D(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e5ded0';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(120, 112, 98, 0.25)';
  ctx.lineWidth = 3;
  for (let y = 0; y <= 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createCobbleStreetRibbonTexture() {
  const w = 256;
  const h = 256;
  const c = makeCanvas2D(w, h);
  const ctx = c.getContext('2d');

  // Warm Heidelberg Neckar sandstone-grey cobble base (#8c8275), ZERO highway center dashes
  ctx.fillStyle = '#8c8275';
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 28; i++) {
    const gx = (i * 71) % w;
    const gy = (i * 131) % h;
    const rad = 26 + (i % 4) * 10;
    const g = ctx.createRadialGradient(gx, gy, 2, gx, gy, rad);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(218, 200, 174, 0.14)' : 'rgba(64, 56, 48, 0.14)');
    g.addColorStop(1, 'rgba(140, 130, 117, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(gx, gy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Staggered historic cobblestone courses (Kopfsteinpflaster) across carriageway
  const borderW = 18;
  const rows = 16;
  const rowH = h / rows;
  const cols = 10;
  const innerW = w - borderW * 2;
  const colW = innerW / cols;
  const palette = ['#9b8f80', '#877d71', '#948878', '#7f756a', '#a39686'];

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const shift = (r % 2) * (colW * 0.5);
    for (let k = -1; k <= cols; k++) {
      const x0 = Math.max(borderW, borderW + k * colW + shift + 1.5);
      const x1 = Math.min(w - borderW, borderW + (k + 1) * colW + shift - 1.5);
      if (x1 - x0 < 3) continue;
      ctx.fillStyle = palette[((r * 7 + k * 13) % palette.length + palette.length) % palette.length];
      ctx.fillRect(x0, y + 1.5, x1 - x0, rowH - 3);
      ctx.fillStyle = 'rgba(244, 236, 222, 0.18)';
      ctx.fillRect(x0 + 1, y + 1.5, Math.max(1, x1 - x0 - 2), 2);
      ctx.strokeStyle = 'rgba(54, 48, 40, 0.34)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x0, y + 1.5, x1 - x0, rowH - 3);
    }
  }

  // Pale-granite edge border setts along left & right curbs
  ctx.fillStyle = '#d9d2c5';
  ctx.fillRect(0, 0, borderW, h);
  ctx.fillRect(w - borderW, 0, borderW, h);
  ctx.strokeStyle = 'rgba(78, 70, 60, 0.42)';
  ctx.lineWidth = 1.6;
  for (let y = 0; y <= h; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(borderW, y);
    ctx.moveTo(w - borderW, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(borderW, 0);
  ctx.lineTo(borderW, h);
  ctx.moveTo(w - borderW, 0);
  ctx.lineTo(w - borderW, h);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createHeidelbergCobblePlazaTexture() {
  const s = 256;
  const c = makeCanvas2D(s, s);
  const ctx = c.getContext('2d');

  // Exact same warm Heidelberg Neckar sandstone-grey cobble palette as createCobbleStreetRibbonTexture(),
  // seamlessly repeating in both U & V with ZERO pale concrete border stripes!
  ctx.fillStyle = '#8c8275';
  ctx.fillRect(0, 0, s, s);

  for (let i = 0; i < 24; i++) {
    const gx = (i * 71) % s;
    const gy = (i * 131) % s;
    const rad = 28 + (i % 4) * 10;
    const g = ctx.createRadialGradient(gx, gy, 2, gx, gy, rad);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(218, 200, 174, 0.14)' : 'rgba(64, 56, 48, 0.14)');
    g.addColorStop(1, 'rgba(140, 130, 117, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(gx, gy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const rows = 16;
  const rowH = s / rows;
  const cols = 12;
  const colW = s / cols;
  const palette = ['#9b8f80', '#877d71', '#948878', '#7f756a', '#a39686'];

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const shift = (r % 2) * (colW * 0.5);
    for (let k = -1; k <= cols; k++) {
      const x = k * colW + shift;
      const toneIdx = (((r * 7 + k * 13) % palette.length) + palette.length) % palette.length;
      ctx.fillStyle = palette[toneIdx];
      ctx.fillRect(x + 1.2, y + 1.2, colW - 2.4, rowH - 2.4);
      ctx.fillStyle = 'rgba(244, 236, 222, 0.16)';
      ctx.fillRect(x + 2, y + 1.4, Math.max(1, colW - 4), 1.8);
      ctx.strokeStyle = 'rgba(54, 48, 40, 0.34)';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(x + 1.2, y + 1.2, colW - 2.4, rowH - 2.4);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createCafeTerraceTexture() {
  const s = 256;
  const c = makeCanvas2D(s, s);
  const ctx = c.getContext('2d');

  // Warm Schwabing café sandstone & limestone flagstone paving (harmonious with ludwig_blvd sidewalk)
  ctx.fillStyle = '#d9cab0';
  ctx.fillRect(0, 0, s, s);

  const rows = 8;
  const rowH = s / rows;
  const cols = 6;
  const colW = s / cols;
  const tones = ['#e4d7c1', '#d6c4a6', '#dfd0b7', '#cbb798', '#eadfce'];

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const shift = (r % 2) * (colW * 0.5);
    for (let k = -1; k <= cols; k++) {
      const x = k * colW + shift;
      const idx = (((r * 5 + k * 9) % tones.length) + tones.length) % tones.length;
      ctx.fillStyle = tones[idx];
      ctx.fillRect(x + 1.5, y + 1.5, colW - 3, rowH - 3);
      ctx.fillStyle = 'rgba(255, 250, 240, 0.18)';
      ctx.fillRect(x + 2, y + 2, colW - 4, 2);
      ctx.strokeStyle = 'rgba(130, 102, 74, 0.28)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(x + 1.5, y + 1.5, colW - 3, rowH - 3);
    }
  }

  // Subtle decorative warm terracotta diamond inlays at intersections
  ctx.fillStyle = 'rgba(180, 92, 58, 0.26)';
  for (let r = 2; r < rows; r += 4) {
    for (let k = 1; k < cols; k += 3) {
      const dx = k * colW;
      const dy = r * rowH;
      ctx.beginPath();
      ctx.moveTo(dx, dy - 6);
      ctx.lineTo(dx + 6, dy);
      ctx.lineTo(dx, dy + 6);
      ctx.lineTo(dx - 6, dy);
      ctx.closePath();
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createFlaredBellmouthTexture() {
  const w = 256;
  const h = 256;
  const c = makeCanvas2D(w, h);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Smooth gravel/asphalt trumpet blend: v=0 (bottom y=h) meets paved asphalt #566275,
  // v=1 (top y=0) merges seamlessly into #6c6862 Bavarian forest gravel lane!
  const g = ctx.createLinearGradient(0, h, 0, 0);
  g.addColorStop(0.0, '#5a6474');
  g.addColorStop(0.18, '#6f706f');
  g.addColorStop(0.45, '#7c756b');
  g.addColorStop(0.78, '#6c6862');
  g.addColorStop(1.0, 'rgba(108, 104, 98, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Subtle organic gravel aggregate scatter fading smoothly from asphalt throat into country lane
  for (let i = 0; i < 90; i++) {
    const px = 12 + ((i * 73) % (w - 24));
    const py = 10 + ((i * 107) % (h - 24));
    const alpha = clamp((1 - py / h) * 0.25 + 0.08, 0.06, 0.28);
    const rx = 2.5 + (i % 5) * 1.4;
    const ry = 2.0 + (i % 4) * 1.2;
    ctx.fillStyle = i % 2 === 0 ? `rgba(186, 174, 154, ${alpha})` : `rgba(68, 62, 54, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, (i % 7) * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft shoulder fade along outer lateral edges so the trumpet curve melts naturally into grass
  const edgeFadeL = ctx.createLinearGradient(0, 0, 26, 0);
  edgeFadeL.addColorStop(0, 'rgba(185, 170, 132, 0.65)');
  edgeFadeL.addColorStop(1, 'rgba(185, 170, 132, 0.0)');
  ctx.fillStyle = edgeFadeL;
  ctx.fillRect(0, 0, 26, h);

  const edgeFadeR = ctx.createLinearGradient(w, 0, w - 26, 0);
  edgeFadeR.addColorStop(0, 'rgba(185, 170, 132, 0.65)');
  edgeFadeR.addColorStop(1, 'rgba(185, 170, 132, 0.0)');
  ctx.fillStyle = edgeFadeR;
  ctx.fillRect(w - 26, 0, 26, h);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createEntranceWalkwayTexture() {
  const w = 256;
  const h = 256;
  const c = makeCanvas2D(w, h);
  const ctx = c.getContext('2d');

  // Warm herringbone brick & sunlit sandstone flagstone paver base
  ctx.fillStyle = '#d6c8b4';
  ctx.fillRect(0, 0, w, h);

  const edgeW = 22;
  const rows = 12;
  const rowH = h / rows;
  const cols = 6;
  const usableW = w - edgeW * 2;
  const colW = usableW / cols;
  const tones = ['#dfd3c0', '#cbb99f', '#d5c4ac', '#c4ae92', '#e4d9c8'];

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const shift = (r % 2) * (colW * 0.5);
    for (let k = -1; k <= cols; k++) {
      const x0 = Math.max(edgeW, edgeW + k * colW + shift + 1.5);
      const x1 = Math.min(w - edgeW, edgeW + (k + 1) * colW + shift - 1.5);
      if (x1 - x0 < 4) continue;
      ctx.fillStyle = tones[((r * 5 + k * 11) % tones.length + tones.length) % tones.length];
      ctx.fillRect(x0, y + 1.5, x1 - x0, rowH - 3);
      ctx.strokeStyle = 'rgba(92, 78, 62, 0.28)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(x0, y + 1.5, x1 - x0, rowH - 3);
    }
  }

  // Crisp pale-granite border runners flanking the walkway
  ctx.fillStyle = '#e5dfd3';
  ctx.fillRect(0, 0, edgeW, h);
  ctx.fillRect(w - edgeW, 0, edgeW, h);
  ctx.strokeStyle = 'rgba(104, 94, 80, 0.36)';
  ctx.lineWidth = 1.8;
  for (let y = 0; y <= h; y += 42.67) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(edgeW, y);
    ctx.moveTo(w - edgeW, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(edgeW, 0);
  ctx.lineTo(edgeW, h);
  ctx.moveTo(w - edgeW, 0);
  ctx.lineTo(w - edgeW, h);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createGpsRibbonTexture() {
  const c = makeCanvas2D(128, 128);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgba(6, 182, 212, 0.36)';
  ctx.fillRect(14, 0, 100, 128);
  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(30, 86);
  ctx.lineTo(64, 34);
  ctx.lineTo(98, 86);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createBarrierStripeTexture() {
  const c = makeCanvas2D(256, 32);
  const ctx = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#ef4444' : '#f8fafc';
    ctx.fillRect(i * 32, 0, 32, 32);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSBahnCubeSignTexture() {
  const c = makeCanvas2D(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 14;
  ctx.strokeRect(12, 12, 232, 232);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 170px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('S', 128, 138);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createStationNameSignTexture(label = 'Viehhof') {
  const w = 512;
  const h = 128;
  const c = makeCanvas2D(w, h);
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0f3d85');
  g.addColorStop(1, '#082659');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(224, 242, 254, 0.92)';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillRect(28, 22, w - 56, 3);
  ctx.fillRect(28, h - 25, w - 56, 3);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 62px "Inter", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, w * 0.5, h * 0.52);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createMvvTicketScreenTexture() {
  const c = makeCanvas2D(128, 128);
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#0c4a6e';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(8, 8, 112, 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MVV Ticket', 64, 22);

  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(12, 44, 48, 28);
  ctx.fillRect(68, 44, 48, 28);
  ctx.fillStyle = '#bae6fd';
  ctx.fillRect(12, 80, 48, 28);
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(68, 80, 48, 28);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createCrossingPadTexture() {
  const w = 512;
  const h = 512;
  const c = makeCanvas2D(w, h);
  const ctx = c.getContext('2d');

  // Elastomeric Strail / heavy concrete level-crossing panels
  ctx.fillStyle = '#464f5d';
  ctx.fillRect(0, 0, w, h);

  // Subtle concrete end borders at v = 0 and v = 1
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, w, 18);
  ctx.fillRect(0, h - 18, w, 18);

  // Modular rubber Strail panel joints along rail axis (u)
  ctx.strokeStyle = 'rgba(20, 26, 36, 0.55)';
  ctx.lineWidth = 4;
  for (let x = 64; x < w; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 18);
    ctx.lineTo(x, h - 18);
    ctx.stroke();
  }

  // Anti-slip micro-ribbing across rubber panels
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  for (let y = 26; y < h - 26; y += 16) {
    ctx.fillRect(0, y, w, 5);
  }

  // Recessed dark flangeway channels aligned 1:1 with twin steel rails at +-0.75 m inside +-1.24 m deck
  // Rail V positions: 0.5 +- (0.75 / 2.48) = 0.1976 and 0.8024
  for (const frac of [0.1976, 0.8024]) {
    const cy = Math.round((1 - frac) * h);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, cy - 18, w, 36);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, cy - 5, w, 10);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createOktoberfestForecourtTexture() {
  const s = 512;
  const c = makeCanvas2D(s, s);
  const ctx = c.getContext('2d');

  // Warm sunlit Bavarian sandstone/granite cobblestone base
  ctx.fillStyle = '#e8dfd0';
  ctx.fillRect(0, 0, s, s);

  const rows = 16;
  const rowH = s / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const cols = 10;
    const colW = s / cols;
    const shift = (r % 2) * (colW * 0.5);
    for (let k = -1; k <= cols; k++) {
      const x = k * colW + shift;
      const tone = (r * 7 + k * 13) % 4;
      ctx.fillStyle =
        tone === 0 ? '#efe7d8' : tone === 1 ? '#e4d9c5' : tone === 2 ? '#dad0bc' : '#ece2d0';
      ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
    }
  }

  // Festive subtle Bavarian blue-and-cream inlaid stone lozenges (Rautenmuster)
  const step = 128;
  for (let gy = step * 0.5; gy < s; gy += step) {
    for (let gx = step * 0.5; gx < s; gx += step) {
      ctx.save();
      ctx.translate(gx, gy);
      ctx.fillStyle = 'rgba(2, 132, 199, 0.20)';
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(18, 0);
      ctx.lineTo(0, 24);
      ctx.lineTo(-18, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 252, 245, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createBavarianDiamondColumnTexture() {
  const w = 256;
  const h = 512;
  const c = makeCanvas2D(w, h);
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, w, h);

  // Classic Bavarian blue-and-white lozenge / spiral diamond pattern
  const dw = 64;
  const dh = 86;
  ctx.fillStyle = '#0284c7';
  for (let row = -1; row <= Math.ceil(h / (dh * 0.5)) + 1; row++) {
    const cy = row * (dh * 0.5);
    const offset = (row % 2) * (dw * 0.5);
    for (let col = -1; col <= Math.ceil(w / dw) + 1; col++) {
      if ((row + col) % 2 !== 0) continue;
      const cx = col * dw + offset;
      ctx.beginPath();
      ctx.moveTo(cx, cy - dh * 0.5);
      ctx.lineTo(cx + dw * 0.5, cy);
      ctx.lineTo(cx, cy + dh * 0.5);
      ctx.lineTo(cx - dw * 0.5, cy);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Crisp gold trim bands top & bottom
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, w, 18);
  ctx.fillRect(0, h - 18, w, 18);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createOktoberfestArchBannerTexture() {
  const w = 1024;
  const h = 256;
  const c = makeCanvas2D(w, h);
  const ctx = c.getContext('2d');

  // Deep royal Bavarian blue background gradient
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0c4a8a');
  g.addColorStop(0.5, '#0369a1');
  g.addColorStop(1, '#083666');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Festive Bavarian white-blue diamond border along top & bottom edges
  const step = 48;
  for (const bandY of [0, h - 26]) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, bandY, w, 26);
    ctx.fillStyle = '#0284c7';
    for (let x = 0; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x + step * 0.5, bandY);
      ctx.lineTo(x + step, bandY + 13);
      ctx.lineTo(x + step * 0.5, bandY + 26);
      ctx.lineTo(x, bandY + 13);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Ornate double gold framing lines
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 7;
  ctx.strokeRect(14, 32, w - 28, h - 64);
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.72)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(26, 44, w - 52, h - 88);

  // Golden hop/star medallions flanking the lettering
  for (const mx of [76, w - 76]) {
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(mx, h * 0.5, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#083666';
    ctx.beginPath();
    ctx.arc(mx, h * 0.5, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(mx, h * 0.5, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp gold-outlined white lettering: "OKTOBERFEST · WIESN"
  const title = 'OKTOBERFEST · WIESN';
  ctx.font = '900 66px "Inter", "Segoe UI", Georgia, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = 'rgba(6, 20, 42, 0.65)';
  ctx.fillText(title, w * 0.5 + 4, h * 0.52 + 5);

  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 10;
  ctx.lineJoin = 'round';
  ctx.strokeText(title, w * 0.5, h * 0.52);

  ctx.fillStyle = '#fffbeb';
  ctx.fillText(title, w * 0.5, h * 0.52);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createBavarianParasolTexture() {
  const w = 256;
  const h = 128;
  const c = makeCanvas2D(w, h);
  const ctx = c.getContext('2d');

  // 8 alternating Bavarian sky-blue & crisp white wedges across U
  const stripes = 8;
  const sw = w / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#0284c7' : '#ffffff';
    ctx.fillRect(i * sw, 0, sw + 1, h);
  }
  // Golden hem stripe near canopy rim
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(0, h - 10, w, 5);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Computes unit normals perpendicular to a 2D polyline (matches splineMath convention: (-ty, tx)),
 * smoothly averaging adjacent segment normals so curved sidewalks & roads never form jagged steps.
 */
function computePolylineNormals(pts) {
  const n = pts.length;
  if (n === 0) return [];
  if (n === 1) return [{ x: 0, y: 1 }];
  const closed = n > 3 && Math.hypot(pts[0].x - pts[n - 1].x, pts[0].y - pts[n - 1].y) < 1e-4;
  const segCount = n - 1;
  const segNorms = new Array(segCount);
  for (let i = 0; i < segCount; i++) {
    const dx = pts[i + 1].x - pts[i].x;
    const dy = pts[i + 1].y - pts[i].y;
    const len = Math.hypot(dx, dy);
    if (len > 1e-8) {
      segNorms[i] = { x: -dy / len, y: dx / len };
    } else {
      segNorms[i] = i > 0 ? segNorms[i - 1] : { x: 0, y: 1 };
    }
  }

  const raw = new Array(n);
  for (let i = 0; i < n; i++) {
    let nPrev;
    let nNext;
    if (i === 0) {
      nPrev = closed ? segNorms[segCount - 1] : segNorms[0];
      nNext = segNorms[0];
    } else if (i === n - 1) {
      nPrev = segNorms[segCount - 1];
      nNext = closed ? segNorms[0] : segNorms[segCount - 1];
    } else {
      nPrev = segNorms[i - 1];
      nNext = segNorms[i];
    }
    const bx = nPrev.x + nNext.x;
    const by = nPrev.y + nNext.y;
    const bLen = Math.hypot(bx, by);
    raw[i] = bLen > 1e-6 ? { x: bx / bLen, y: by / bLen } : { x: nNext.x, y: nNext.y };
  }

  // Gentle 3-tap normal relaxation eliminates Catmull-Rom inflection micro-wiggles on curved sidewalks
  const smoothed = new Array(n);
  for (let i = 0; i < n; i++) {
    if (!closed && (i === 0 || i === n - 1)) {
      smoothed[i] = raw[i];
      continue;
    }
    const iPrev = i === 0 ? n - 2 : i - 1;
    const iNext = i === n - 1 ? 1 : i + 1;
    const sx = 0.24 * raw[iPrev].x + 0.52 * raw[i].x + 0.24 * raw[iNext].x;
    const sy = 0.24 * raw[iPrev].y + 0.52 * raw[i].y + 0.24 * raw[iNext].y;
    const sLen = Math.hypot(sx, sy);
    smoothed[i] = sLen > 1e-6 ? { x: sx / sLen, y: sy / sLen } : raw[i];
  }
  if (closed) {
    smoothed[n - 1] = { x: smoothed[0].x, y: smoothed[0].y };
  }
  return smoothed;
}

/**
 * Removes inner-corner swallowtail self-intersection loops & retrograde steps on an offset rail
 * when ribbon halfWidth exceeds a curve's inner radius of curvature (e.g. tight bends on Ladenburger Str.).
 */
function cleanOffsetRailSwallowtails(rail, pts, closed = false) {
  const n = rail.length;
  if (n < 4) return rail;
  const out = rail.map((p) => ({ x: p.x, y: p.y }));
  const maxWindow = Math.min(28, n - 2);

  let a = 0;
  while (a < n - 3) {
    let hitB = -1;
    let hitPt = null;
    const bLimit = Math.min(n - 2, a + maxWindow);
    // Search widest crossing first so nested multi-sample swallowtail loops collapse cleanly in one pass
    for (let b = bLimit; b >= a + 2; b--) {
      if (closed && a === 0 && b === n - 2) continue;
      const inter = segmentIntersection2D(out[a], out[a + 1], out[b], out[b + 1]);
      if (inter) {
        hitB = b;
        hitPt = { x: inter.x, y: inter.y };
        break;
      }
    }

    if (hitB > a + 1 && hitPt) {
      const pEntry = {
        x: out[a].x + (hitPt.x - out[a].x) * 0.72,
        y: out[a].y + (hitPt.y - out[a].y) * 0.72,
      };
      const pExit = {
        x: hitPt.x + (out[hitB + 1].x - hitPt.x) * 0.28,
        y: hitPt.y + (out[hitB + 1].y - hitPt.y) * 0.28,
      };
      const spanCount = hitB - a + 1;
      for (let k = a + 1; k <= hitB; k++) {
        const u = (k - a) / spanCount;
        const mu = 1 - u;
        out[k] = {
          x: mu * mu * pEntry.x + 2 * mu * u * hitPt.x + u * u * pExit.x,
          y: mu * mu * pEntry.y + 2 * mu * u * hitPt.y + u * u * pExit.y,
        };
      }
      a = hitB;
    } else {
      a++;
    }
  }

  // Clamp any residual retrograde micro-steps along centerline forward tangent on open polylines
  if (!closed) {
    for (let i = 0; i < n - 1; i++) {
      const tx = pts[i + 1].x - pts[i].x;
      const ty = pts[i + 1].y - pts[i].y;
      const tLen = Math.hypot(tx, ty);
      if (tLen <= 1e-7) continue;
      const ux = tx / tLen;
      const uy = ty / tLen;
      const ex = out[i + 1].x - out[i].x;
      const ey = out[i + 1].y - out[i].y;
      const fwd = ex * ux + ey * uy;
      if (fwd < -1e-5) {
        out[i + 1].x -= ux * fwd;
        out[i + 1].y -= uy * fwd;
      }
    }
  }

  if (closed) {
    out[n - 1] = { x: out[0].x, y: out[0].y };
  }
  return out;
}

/**
 * Extrudes a flat ribbon following a polyline (world units) with smooth adjacent-averaged normals,
 * clamped acute inner-corner miter/swallowtail protection, and full 3D terrain & bridge elevation support.
 */
function buildFlatRibbonGeometry(
  pts,
  normals,
  halfWidth,
  yOffset,
  uvRepeatPerUnit = 0.55,
  blueprint = null,
  isBridge = false
) {
  const n = pts.length;
  if (n < 2) return null;
  const closed = n > 3 && Math.hypot(pts[0].x - pts[n - 1].x, pts[0].y - pts[n - 1].y) < 1e-4;

  // Smoothly averaged adjacent segment normals aligned with caller normal orientation
  const smoothNorms = computePolylineNormals(pts);
  for (let i = 0; i < n; i++) {
    const hint = normals?.[i];
    if (hint && smoothNorms[i].x * hint.x + smoothNorms[i].y * hint.y < 0) {
      smoothNorms[i] = { x: -smoothNorms[i].x, y: -smoothNorms[i].y };
    }
  }

  const leftRail = new Array(n);
  const rightRail = new Array(n);
  const accums = new Float64Array(n);
  let accum = 0;

  for (let i = 0; i < n; i++) {
    const p = pts[i];
    if (i > 0) {
      accum += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y);
    }
    accums[i] = accum;

    const nr = smoothNorms[i] || { x: 0, y: 1 };
    // Compute clamped miter scale from adjacent segment normal so gentle bends stay constant width
    // while acute corners never spike outward
    const iSeg = Math.min(n - 2, i);
    const sdx = pts[iSeg + 1].x - pts[iSeg].x;
    const sdy = pts[iSeg + 1].y - pts[iSeg].y;
    const sLen = Math.hypot(sdx, sdy) || 1;
    let snx = -sdy / sLen;
    let sny = sdx / sLen;
    if (nr.x * snx + nr.y * sny < 0) {
      snx = -snx;
      sny = -sny;
    }
    const cosHalf = Math.max(0.76, Math.abs(nr.x * snx + nr.y * sny));
    const miterScale = clamp(1.0 / cosHalf, 0.92, 1.12);

    const baseHw = typeof halfWidth === 'function' ? halfWidth(i, accum) : halfWidth;
    const hw = baseHw * miterScale;
    leftRail[i] = { x: p.x - nr.x * hw, y: p.y - nr.y * hw };
    rightRail[i] = { x: p.x + nr.x * hw, y: p.y + nr.y * hw };
  }

  const cleanLeft = cleanOffsetRailSwallowtails(leftRail, pts, closed);
  const cleanRight = cleanOffsetRailSwallowtails(rightRail, pts, closed);

  const LATERAL_T = [-1.0, -0.5, 0.0, 0.5, 1.0];
  const cols = LATERAL_T.length;
  const positions = new Float32Array(n * cols * 3);
  const uvs = new Float32Array(n * cols * 2);
  const indices = [];
  const terrainElev = (x, y) =>
    typeof HeightField.getTerrainBaseElevation === 'function'
      ? HeightField.getTerrainBaseElevation(x, y, blueprint)
      : 0;

  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const lp = cleanLeft[i];
    const rp = cleanRight[i];
    const yOff = typeof yOffset === 'function' ? yOffset(i, accums[i], p.x, p.y) : yOffset;
    const bridgeBase = isBridge ? Math.max(0.0, HeightField.getGroundElevation(p.x, p.y, blueprint)) : 0;
    const vCoord =
      uvRepeatPerUnit === 'normalized' ? i / Math.max(1, n - 1) : accums[i] * uvRepeatPerUnit;

    for (let k = 0; k < cols; k++) {
      const f = (LATERAL_T[k] + 1.0) * 0.5;
      const vx = lp.x + (rp.x - lp.x) * f;
      const vz = lp.y + (rp.y - lp.y) * f;
      const vy = (isBridge ? bridgeBase : terrainElev(vx, vz)) + yOff;

      const vIdx = (i * cols + k) * 3;
      positions[vIdx + 0] = vx * TILE;
      positions[vIdx + 1] = vy;
      positions[vIdx + 2] = vz * TILE;

      const uIdx = (i * cols + k) * 2;
      uvs[uIdx + 0] = f;
      uvs[uIdx + 1] = vCoord;
    }

    if (i < n - 1) {
      const rowA = i * cols;
      const rowB = (i + 1) * cols;
      for (let k = 0; k < cols - 1; k++) {
        const a = rowA + k;
        const b = rowA + k + 1;
        const c = rowB + k;
        const d = rowB + k + 1;
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Modul 1.1: Eliminate dark diagonal triangle shadow seams on flat roads, bridgehead throats & intersections
  const normAttr = geo.attributes.normal;
  if (normAttr) {
    const jList = blueprint ? _blueprintJunctionsMap.get(blueprint) : null;
    for (let i = 0; i < n; i++) {
      const iPrev = Math.max(0, i - 1);
      const iNext = Math.min(n - 1, i + 1);
      const dsMeters = Math.max(0.05, (accums[iNext] - accums[iPrev]) * TILE);

      const bFirst = (i * cols) * 3;
      const bLast = (i * cols + (cols - 1)) * 3;
      const dwMeters = Math.max(
        0.05,
        Math.hypot(positions[bLast] - positions[bFirst], positions[bLast + 2] - positions[bFirst + 2])
      );
      const slopeLat = Math.abs(positions[bLast + 1] - positions[bFirst + 1]) / dwMeters;

      for (let k = 0; k < cols; k++) {
        const vIdx = i * cols + k;
        const vyPrev = positions[(iPrev * cols + k) * 3 + 1];
        const vyNext = positions[(iNext * cols + k) * 3 + 1];
        const slopeLong = Math.abs(vyNext - vyPrev) / dsMeters;
        const maxSlope = Math.max(slopeLong, slopeLat);

        let upBlend = maxSlope < 0.015 ? 1.0 : 1.0 - smoothstep(0.015, 0.045, maxSlope);
        if (upBlend < 0.999 && jList && jList.length > 0) {
          const wx = positions[vIdx * 3] / TILE;
          const wz = positions[vIdx * 3 + 2] / TILE;
          for (let j = 0; j < jList.length; j++) {
            const jn = jList[j];
            const dJ = Math.hypot(wx - jn.x, wz - jn.y);
            if (dJ <= jn.clearR + 0.35) {
              const jb = 1.0 - smoothstep(jn.clearR * 0.9, jn.clearR + 0.35, dJ);
              if (jb > upBlend) upBlend = jb;
            }
          }
        }

        if (upBlend >= 0.999) {
          normAttr.setXYZ(vIdx, 0, 1, 0);
        } else if (upBlend > 1e-4) {
          const nx0 = normAttr.getX(vIdx) * (1 - upBlend);
          const ny0 = normAttr.getY(vIdx) * (1 - upBlend) + upBlend;
          const nz0 = normAttr.getZ(vIdx) * (1 - upBlend);
          const nLen = Math.hypot(nx0, ny0, nz0) || 1;
          normAttr.setXYZ(vIdx, nx0 / nLen, ny0 / nLen, nz0 / nLen);
        }
      }
    }
    normAttr.needsUpdate = true;
  }

  return geo;
}

const _blueprintJunctionsMap = new WeakMap();

/**
 * Clips a 2D polygon against an axis-aligned half-plane (`insideFn(pt) >= 0`).
 */
function clipPolyHalfPlane(poly, insideFn, intersectFn) {
  const m = poly.length;
  if (m === 0) return [];
  const out = [];
  for (let i = 0; i < m; i++) {
    const cur = poly[i];
    const prev = poly[(i + m - 1) % m];
    const curIn = insideFn(cur) >= -1e-9;
    const prevIn = insideFn(prev) >= -1e-9;
    if (curIn) {
      if (!prevIn) out.push(intersectFn(prev, cur));
      out.push(cur);
    } else if (prevIn) {
      out.push(intersectFn(prev, cur));
    }
  }
  return out;
}

function clipPolygonToCellRect(polyPts, x0, x1, y0, y1) {
  let p = polyPts;
  p = clipPolyHalfPlane(
    p,
    (q) => q.x - x0,
    (a, b) => {
      const t = Math.abs(b.x - a.x) > 1e-12 ? (x0 - a.x) / (b.x - a.x) : 0;
      return { x: x0, y: a.y + t * (b.y - a.y) };
    }
  );
  if (p.length < 3) return [];
  p = clipPolyHalfPlane(
    p,
    (q) => x1 - q.x,
    (a, b) => {
      const t = Math.abs(b.x - a.x) > 1e-12 ? (x1 - a.x) / (b.x - a.x) : 0;
      return { x: x1, y: a.y + t * (b.y - a.y) };
    }
  );
  if (p.length < 3) return [];
  p = clipPolyHalfPlane(
    p,
    (q) => q.y - y0,
    (a, b) => {
      const t = Math.abs(b.y - a.y) > 1e-12 ? (y0 - a.y) / (b.y - a.y) : 0;
      return { x: a.x + t * (b.x - a.x), y: y0 };
    }
  );
  if (p.length < 3) return [];
  p = clipPolyHalfPlane(
    p,
    (q) => y1 - q.y,
    (a, b) => {
      const t = Math.abs(b.y - a.y) > 1e-12 ? (y1 - a.y) / (b.y - a.y) : 0;
      return { x: a.x + t * (b.x - a.x), y: y1 };
    }
  );
  return p;
}

/**
 * 2D Grid-Subdivided 3D Terrain-Hugging Plaza Builder (`gridStep ≈ 0.14u = 1.4 m`).
 * Eliminates flat 2-triangle ShapeGeometry chording beneath curved 228x144 hill crowns (e.g. SCHLOSS_PLAZA)
 * by clipping & triangulating a fine 1.4 m grid across the polygon and displacing every interior & boundary
 * vertex to `terrainElev(wx, wy) + yOffset` (`0.072 > terrain + 0.05` everywhere!).
 */
function buildSubdividedPlazaGeometry(
  rawPts,
  terrainElev,
  yOffset = 0.072,
  uvRepeatM = 2.4,
  gridStep = 0.14
) {
  if (!Array.isArray(rawPts) || rawPts.length < 3) return null;
  const poly = rawPts.map((pt) => ({
    x: Number(pt.x ?? pt[0]),
    y: Number(pt.y ?? pt[1]),
  }));

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < poly.length; i++) {
    const q = poly[i];
    if (q.x < minX) minX = q.x;
    if (q.x > maxX) maxX = q.x;
    if (q.y < minY) minY = q.y;
    if (q.y > maxY) maxY = q.y;
  }
  if (!Number.isFinite(minX) || maxX - minX < 1e-4 || maxY - minY < 1e-4) return null;

  const nx = Math.max(2, Math.ceil((maxX - minX) / gridStep));
  const ny = Math.max(2, Math.ceil((maxY - minY) / gridStep));
  const dx = (maxX - minX) / nx;
  const dy = (maxY - minY) / ny;
  const invRep = 1.0 / (uvRepeatM > 0 ? uvRepeatM : 2.4);

  const posArr = [];
  const uvArr = [];
  const idxArr = [];
  const vertMap = new Map();

  const getVertIndex = (wx, wy) => {
    const kx = Math.round(wx * 100000);
    const ky = Math.round(wy * 100000);
    const key = `${kx}_${ky}`;
    const hit = vertMap.get(key);
    if (hit !== undefined) return hit;
    const idx = posArr.length / 3;
    const vx = wx * TILE;
    const vz = wy * TILE;
    const vy = terrainElev(wx, wy) + yOffset;
    posArr.push(vx, vy, vz);
    uvArr.push(vx * invRep, vz * invRep);
    vertMap.set(key, idx);
    return idx;
  };

  for (let iy = 0; iy < ny; iy++) {
    const cy0 = minY + iy * dy;
    const cy1 = iy === ny - 1 ? maxY : minY + (iy + 1) * dy;
    for (let ix = 0; ix < nx; ix++) {
      const cx0 = minX + ix * dx;
      const cx1 = ix === nx - 1 ? maxX : minX + (ix + 1) * dx;
      const cellPoly = clipPolygonToCellRect(poly, cx0, cx1, cy0, cy1);
      if (cellPoly.length < 3) continue;

      // Deduplicate near-coincident clipped vertices
      const clean = [];
      for (let k = 0; k < cellPoly.length; k++) {
        const cur = cellPoly[k];
        const prev = clean[clean.length - 1];
        if (!prev || Math.hypot(cur.x - prev.x, cur.y - prev.y) > 1e-6) {
          clean.push(cur);
        }
      }
      if (
        clean.length >= 2 &&
        Math.hypot(clean[0].x - clean[clean.length - 1].x, clean[0].y - clean[clean.length - 1].y) <= 1e-6
      ) {
        clean.pop();
      }
      if (clean.length < 3) continue;

      const i0 = getVertIndex(clean[0].x, clean[0].y);
      for (let k = 1; k < clean.length - 1; k++) {
        const pA = clean[0];
        const pB = clean[k];
        const pC = clean[k + 1];
        // Cross product in 3D XZ plane: (B - A) x (C - A) Y-component = (Bz - Az)*(Cx - Ax) - (Bx - Ax)*(Cz - Az)
        const crossY = (pB.y - pA.y) * (pC.x - pA.x) - (pB.x - pA.x) * (pC.y - pA.y);
        if (Math.abs(crossY) <= 1e-11) continue;
        const iB = getVertIndex(pB.x, pB.y);
        const iC = getVertIndex(pC.x, pC.y);
        if (crossY > 0) {
          idxArr.push(i0, iB, iC);
        } else {
          idxArr.push(i0, iC, iB);
        }
      }
    }
  }

  if (idxArr.length < 3) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
  geo.setIndex(idxArr);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Extrudes a watertight 0.36 m-deep (>= 0.35 m) granite perimeter curb skirt around a plaza polygon boundary,
 * subdivided along every edge (`step <= 0.14u`) so hillside plazas (Schlosshügel, Allianz Esplanade) sit solidly in terrain.
 */
function buildPlazaPerimeterCurbSkirtGeometry(
  rawPts,
  terrainElev,
  yTopOffset = 0.072,
  skirtDepthM = 0.36,
  edgeStep = 0.14
) {
  if (!Array.isArray(rawPts) || rawPts.length < 3) return null;
  const basePts = rawPts.map((pt) => ({
    x: Number(pt.x ?? pt[0]),
    y: Number(pt.y ?? pt[1]),
  }));

  // Signed 2D area to determine outward edge normal sign
  let signedArea2 = 0;
  for (let i = 0; i < basePts.length; i++) {
    const a = basePts[i];
    const b = basePts[(i + 1) % basePts.length];
    signedArea2 += a.x * b.y - b.x * a.y;
  }
  const ccwSign = signedArea2 >= 0 ? 1 : -1;

  // Subdivide perimeter edges cleanly to <= edgeStep
  const ring = [];
  for (let i = 0; i < basePts.length; i++) {
    const a = basePts[i];
    const b = basePts[(i + 1) % basePts.length];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(1, Math.ceil(segLen / edgeStep));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      ring.push({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
      });
    }
  }
  if (ring.length < 3) return null;

  const pos = [];
  const uvs = [];
  const idx = [];
  const rimWidthU = 0.009; // subtle 9 cm bevelled granite coping rim around outer plaza edge
  let runM = 0;

  for (let i = 0; i < ring.length; i++) {
    const p0 = ring[i];
    const p1 = ring[(i + 1) % ring.length];
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const segLenU = Math.hypot(dx, dy);
    if (segLenU <= 1e-7) continue;

    // Outward 2D normal in (x, y)
    const outX = (dy / segLenU) * ccwSign;
    const outY = (-dx / segLenU) * ccwSign;
    const segLenM = segLenU * TILE;

    const e0 = terrainElev(p0.x, p0.y);
    const e1 = terrainElev(p1.x, p1.y);
    const y0Top = e0 + yTopOffset;
    const y1Top = e1 + yTopOffset;
    const y0Bot = y0Top - skirtDepthM;
    const y1Bot = y1Top - skirtDepthM;

    const i0x = (p0.x - outX * rimWidthU) * TILE;
    const i0z = (p0.y - outY * rimWidthU) * TILE;
    const o0x = (p0.x + outX * 0.003) * TILE;
    const o0z = (p0.y + outY * 0.003) * TILE;

    const i1x = (p1.x - outX * rimWidthU) * TILE;
    const i1z = (p1.y - outY * rimWidthU) * TILE;
    const o1x = (p1.x + outX * 0.003) * TILE;
    const o1z = (p1.y + outY * 0.003) * TILE;

    const u0 = runM / 2.2;
    const u1 = (runM + segLenM) / 2.2;
    runM += segLenM;

    // Top granite coping strip (+Y)
    pushQuadOutwardUV(
      pos,
      uvs,
      idx,
      [i0x, y0Top + 0.003, i0z],
      [i1x, y1Top + 0.003, i1z],
      [o1x, y1Top + 0.002, o1z],
      [o0x, y0Top + 0.002, o0z],
      [u0, 0],
      [u1, 0],
      [u1, 0.08],
      [u0, 0.08],
      [0, 1, 0]
    );

    // Outward 0.36 m granite curb skirt plunging solidly into the terrain
    pushQuadOutwardUV(
      pos,
      uvs,
      idx,
      [o0x, y0Bot, o0z],
      [o0x, y0Top + 0.002, o0z],
      [o1x, y1Top + 0.002, o1z],
      [o1x, y1Bot, o1z],
      [u0, 0],
      [u0, skirtDepthM / 2.2],
      [u1, skirtDepthM / 2.2],
      [u1, 0],
      [outX, 0, outY]
    );
  }

  if (idx.length < 3) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Slices a precomputed arc-length table cleanly over [s0, s1] (0 <= s0 < s1 <= table.totalLength),
 * preserving intermediate curvature samples and pinning exact interpolated endpoints.
 */
function sliceTableArcRange(table, s0, s1, minSubSamples = 0) {
  if (!table || !table.points?.length || table.totalLength <= 1e-6) return null;
  const a = clamp(s0, 0, table.totalLength);
  const b = clamp(s1, 0, table.totalLength);
  if (b - a < 0.02) return null;

  if (minSubSamples >= 2) {
    const pts = [];
    const norms = [];
    for (let i = 0; i <= minSubSamples; i++) {
      const s = a + ((b - a) * i) / minSubSamples;
      const sm = sampleByArcLength(table, s);
      pts.push({ x: sm.x, y: sm.y });
      norms.push({ x: sm.nx, y: sm.ny });
    }
    return { pts, norms, s0: a, s1: b };
  }

  const pts = [];
  const norms = [];
  const startSm = sampleByArcLength(table, a);
  pts.push({ x: startSm.x, y: startSm.y });
  norms.push({ x: startSm.nx, y: startSm.ny });

  for (let i = 0; i < table.points.length; i++) {
    const len = table.lengths[i];
    if (len > a + 1e-3 && len < b - 1e-3) {
      pts.push({ x: table.points[i].x, y: table.points[i].y });
      norms.push({ x: table.normals[i].x, y: table.normals[i].y });
    }
  }

  const endSm = sampleByArcLength(table, b);
  pts.push({ x: endSm.x, y: endSm.y });
  norms.push({ x: endSm.nx, y: endSm.ny });

  return pts.length >= 2 ? { pts, norms, s0: a, s1: b } : null;
}

/**
 * Appends an arc-length cut `[sCenter - halfSpan, sCenter + halfSpan]` to `cutsList`,
 * wrapping cleanly around `0 / totalLength` when `closed === true`.
 */
function pushWrappedArcCut(cutsList, totalLength, sCenter, halfSpan, closed = false) {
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

/**
 * Computes kept arc-length intervals [sA, sB] along `table` after subtracting every circular
 * junction exclusion zone `|P(s) - (jn.x, jn.y)| < jn.trimR` plus any explicit `extraArcCuts`.
 */
function computeTrimmedArcIntervals(table, exclusionCircles, baseStart = 0, baseEnd = null, extraArcCuts = []) {
  const L = table?.totalLength ?? 0;
  const sMin = clamp(baseStart, 0, L);
  const sMax = clamp(baseEnd ?? L, 0, L);
  if (sMax - sMin < 0.025) return [];
  const hasCircles = Array.isArray(exclusionCircles) && exclusionCircles.length > 0;
  const hasExtra = Array.isArray(extraArcCuts) && extraArcCuts.length > 0;
  if (!hasCircles && !hasExtra) return [[sMin, sMax]];

  const cuts = [];
  if (hasExtra) {
    for (let i = 0; i < extraArcCuts.length; i++) {
      const cA = Math.max(sMin, extraArcCuts[i][0]);
      const cB = Math.min(sMax, extraArcCuts[i][1]);
      if (cB > cA + 1e-5) cuts.push([cA, cB]);
    }
  }

  if (hasCircles) {
    const pts = table.points;
    const lens = table.lengths;
    for (let i = 0; i < pts.length - 1; i++) {
      const s0 = lens[i];
      const s1 = lens[i + 1];
      if (s1 <= sMin || s0 >= sMax) continue;
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const A = dx * dx + dy * dy;
      if (A <= 1e-12) continue;

      for (let j = 0; j < exclusionCircles.length; j++) {
        const c = exclusionCircles[j];
        const r = c.trimR;
        const fx = p0.x - c.x;
        const fy = p0.y - c.y;
        const B = 2 * (fx * dx + fy * dy);
        const C = fx * fx + fy * fy - r * r;
        const disc = B * B - 4 * A * C;
        if (disc <= 0) continue;
        const sq = Math.sqrt(disc);
        const t1 = clamp((-B - sq) / (2 * A), 0, 1);
        const t2 = clamp((-B + sq) / (2 * A), 0, 1);
        if (t2 > t1 + 1e-5) {
          const cA = Math.max(sMin, s0 + t1 * (s1 - s0));
          const cB = Math.min(sMax, s0 + t2 * (s1 - s0));
          if (cB > cA + 1e-5) cuts.push([cA, cB]);
        }
      }
    }
  }

  if (cuts.length === 0) return [[sMin, sMax]];
  cuts.sort((u, v) => u[0] - v[0]);
  const merged = [cuts[0].slice()];
  for (let i = 1; i < cuts.length; i++) {
    const prev = merged[merged.length - 1];
    if (cuts[i][0] <= prev[1] + 1e-3) {
      prev[1] = Math.max(prev[1], cuts[i][1]);
    } else {
      merged.push(cuts[i].slice());
    }
  }

  const kept = [];
  let cursor = sMin;
  for (const [cA, cB] of merged) {
    if (cA - cursor >= 0.03) {
      kept.push([cursor, cA]);
    }
    cursor = Math.max(cursor, cB);
  }
  if (sMax - cursor >= 0.03) {
    kept.push([cursor, sMax]);
  }
  return kept;
}

/**
 * Builds a terrain-conforming disc geometry in world meters at `(cx * TILE, terrainElev + yOffset, cy * TILE)`
 * so hillside junctions (e.g. Schlosshügel, Bayerischer Wald) never float or sink on slopes.
 */
function buildTerrainDiscGeometry(cx, cy, radiusWorld, segments, yOffset, terrainElev, uvScale = 0.085) {
  const positions = new Float32Array((segments + 1) * 3);
  const uvs = new Float32Array((segments + 1) * 2);
  const indices = [];

  const centerY = terrainElev(cx, cy) + yOffset;
  positions[0] = cx * TILE;
  positions[1] = centerY;
  positions[2] = cy * TILE;
  uvs[0] = 0.5;
  uvs[1] = 0.5;

  for (let i = 0; i < segments; i++) {
    const ang = (i / segments) * Math.PI * 2;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const wx = cx + ca * radiusWorld;
    const wy = cy + sa * radiusWorld;
    const vIdx = (i + 1) * 3;
    positions[vIdx + 0] = wx * TILE;
    positions[vIdx + 1] = centerY;
    positions[vIdx + 2] = wy * TILE;

    const uIdx = (i + 1) * 2;
    uvs[uIdx + 0] = 0.5 + ca * radiusWorld * TILE * uvScale;
    uvs[uIdx + 1] = 0.5 + sa * radiusWorld * TILE * uvScale;

    const next = ((i + 1) % segments) + 1;
    indices.push(0, next, i + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  // Modul 1.1: Enforce exact (0, 1, 0) upward normal across junction hub & turning-circle discs
  const normAttr = geo.attributes.normal;
  if (normAttr) {
    for (let i = 0; i < normAttr.count; i++) {
      normAttr.setXYZ(i, 0, 1, 0);
    }
    normAttr.needsUpdate = true;
  }
  return geo;
}

/**
 * Appends a UV-mapped quad (a, b, c, d) with dedicated hard-split vertex normals (`faceNormal`)
 * and triangle winding mathematically guaranteed to face `faceNormal`.
 */
function pushQuadHardNormalUV(positions, normals, uvs, indices, a, b, c, d, uvA, uvB, uvC, uvD, faceNormal) {
  const abx = b[0] - a[0];
  const aby = b[1] - a[1];
  const abz = b[2] - a[2];
  const acx = c[0] - a[0];
  const acy = c[1] - a[1];
  const acz = c[2] - a[2];
  const cx = aby * acz - abz * acy;
  const cy = abz * acx - abx * acz;
  const cz = abx * acy - aby * acx;
  const fnLen = Math.hypot(faceNormal[0], faceNormal[1], faceNormal[2]) || 1;
  const fnx = faceNormal[0] / fnLen;
  const fny = faceNormal[1] / fnLen;
  const fnz = faceNormal[2] / fnLen;
  const dot = cx * fnx + cy * fny + cz * fnz;
  const base = positions.length / 3;
  positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
  normals.push(fnx, fny, fnz, fnx, fny, fnz, fnx, fny, fnz, fnx, fny, fnz);
  uvs.push(uvA[0], uvA[1], uvB[0], uvB[1], uvC[0], uvC[1], uvD[0], uvD[1]);
  if (dot >= 0) {
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  } else {
    indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
}

/**
 * Modul 1.2 & 2.1: Extrudes an organic Soft Dirt/Grass Edge Skirt along one side (`side = -1` or `+1`)
 * of a road, driveway, or park stairway.
 * Maps UV `u` (`RepeatWrapping`) along arc-length (`accumMeters / uvRepeatMeters`) and UV `v` (`ClampToEdgeWrapping`)
 * from `v = 0.0` at the inner road/curb edge (`alpha ≈ 0.88`) to `v = 1.0` at the outer grass edge (`alpha = 0.0`).
 */
function buildOffsetSideSkirtGeometry(
  pts,
  normalsHint,
  side,
  innerOffsetFn,
  outerOffsetFn,
  yInnerFn = 0.04,
  yOuterFn = 0.02,
  uvRepeatMeters = 3.2,
  blueprint = null
) {
  const n = pts.length;
  if (n < 2) return null;
  const closed = n > 3 && Math.hypot(pts[0].x - pts[n - 1].x, pts[0].y - pts[n - 1].y) < 1e-4;
  const sideSign = side >= 0 ? 1 : -1;

  const smoothNorms = computePolylineNormals(pts);
  for (let i = 0; i < n; i++) {
    const hint = normalsHint?.[i];
    if (hint && smoothNorms[i].x * hint.x + smoothNorms[i].y * hint.y < 0) {
      smoothNorms[i] = { x: -smoothNorms[i].x, y: -smoothNorms[i].y };
    }
  }

  const inRaw = new Array(n);
  const outRaw = new Array(n);
  const accums = new Float64Array(n);
  let accum = 0;

  for (let i = 0; i < n; i++) {
    const p = pts[i];
    if (i > 0) accum += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y);
    accums[i] = accum;

    const nr = smoothNorms[i] || { x: 0, y: 1 };
    const iSeg = Math.min(n - 2, i);
    const sdx = pts[iSeg + 1].x - pts[iSeg].x;
    const sdy = pts[iSeg + 1].y - pts[iSeg].y;
    const sLen = Math.hypot(sdx, sdy) || 1;
    let snx = -sdy / sLen;
    let sny = sdx / sLen;
    if (nr.x * snx + nr.y * sny < 0) {
      snx = -snx;
      sny = -sny;
    }
    const cosHalf = Math.max(0.76, Math.abs(nr.x * snx + nr.y * sny));
    const miterScale = clamp(1.0 / cosHalf, 0.92, 1.12);

    const dIn = (typeof innerOffsetFn === 'function' ? innerOffsetFn(i, accum) : innerOffsetFn) * miterScale;
    const dOut = (typeof outerOffsetFn === 'function' ? outerOffsetFn(i, accum) : outerOffsetFn) * miterScale;
    inRaw[i] = { x: p.x + nr.x * sideSign * dIn, y: p.y + nr.y * sideSign * dIn };
    outRaw[i] = { x: p.x + nr.x * sideSign * dOut, y: p.y + nr.y * sideSign * dOut };
  }

  const inRail = cleanOffsetRailSwallowtails(inRaw, pts, closed);
  const outRail = cleanOffsetRailSwallowtails(outRaw, pts, closed);
  const terrainElev = (x, y) =>
    typeof HeightField.getTerrainBaseElevation === 'function'
      ? HeightField.getTerrainBaseElevation(x, y, blueprint)
      : 0;

  const positions = new Float32Array(n * 2 * 3);
  const uvs = new Float32Array(n * 2 * 2);
  const indices = [];
  const invRep = TILE / Math.max(0.4, uvRepeatMeters);

  for (let i = 0; i < n; i++) {
    const ip = inRail[i];
    const op = outRail[i];
    const yInOff = typeof yInnerFn === 'function' ? yInnerFn(i, accums[i], ip.x, ip.y) : yInnerFn;
    const yOutOff = typeof yOuterFn === 'function' ? yOuterFn(i, accums[i], op.x, op.y) : yOuterFn;
    const vyIn = terrainElev(ip.x, ip.y) + yInOff;
    const vyOut = terrainElev(op.x, op.y) + yOutOff;
    const uLong = accums[i] * invRep;

    const v0 = i * 2 * 3;
    positions[v0] = ip.x * TILE;
    positions[v0 + 1] = vyIn;
    positions[v0 + 2] = ip.y * TILE;
    positions[v0 + 3] = op.x * TILE;
    positions[v0 + 4] = vyOut;
    positions[v0 + 5] = op.y * TILE;

    const u0 = i * 2 * 2;
    uvs[u0] = uLong;
    uvs[u0 + 1] = 0.0;
    uvs[u0 + 2] = uLong;
    uvs[u0 + 3] = 1.0;

    if (i < n - 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      if (sideSign > 0) {
        indices.push(a, c, b, b, c, d);
      } else {
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  // Verify +Y winding on first triangle and flip indices if needed
  if (indices.length >= 3) {
    const i0 = indices[0] * 3;
    const i1 = indices[1] * 3;
    const i2 = indices[2] * 3;
    const abx = positions[i1] - positions[i0];
    const abz = positions[i1 + 2] - positions[i0 + 2];
    const acx = positions[i2] - positions[i0];
    const acz = positions[i2 + 2] - positions[i0 + 2];
    const ny = abz * acx - abx * acz;
    if (ny < 0) {
      for (let t = 0; t < indices.length; t += 3) {
        const tmp = indices[t + 1];
        indices[t + 1] = indices[t + 2];
        indices[t + 2] = tmp;
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const normAttr = geo.attributes.normal;
  if (normAttr) {
    for (let i = 0; i < normAttr.count; i++) {
      if (normAttr.getY(i) > 0.96) {
        normAttr.setXYZ(i, 0, 1, 0);
      }
    }
    normAttr.needsUpdate = true;
  }
  return geo;
}

/**
 * Appends a UV-mapped quad (a, b, c, d) whose triangle winding is guaranteed to face `desiredNormal`.
 */
function pushQuadOutwardUV(positions, uvs, indices, a, b, c, d, uvA, uvB, uvC, uvD, desiredNormal) {
  const abx = b[0] - a[0];
  const aby = b[1] - a[1];
  const abz = b[2] - a[2];
  const acx = c[0] - a[0];
  const acy = c[1] - a[1];
  const acz = c[2] - a[2];
  const nx = aby * acz - abz * acy;
  const ny = abz * acx - abx * acz;
  const nz = abx * acy - aby * acx;
  const dot = nx * desiredNormal[0] + ny * desiredNormal[1] + nz * desiredNormal[2];
  const base = positions.length / 3;
  positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
  uvs.push(uvA[0], uvA[1], uvB[0], uvB[1], uvC[0], uvC[1], uvD[0], uvD[1]);
  if (dot >= 0) {
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  } else {
    indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
}

/**
 * Appends a quad (a, b, c, d) with triangle winding mathematically guaranteed
 * to face `desiredNormal` ((b - a) × (c - a) · desiredNormal >= 0).
 */
function pushQuadOutward(positions, indices, a, b, c, d, desiredNormal) {
  const abx = b[0] - a[0];
  const aby = b[1] - a[1];
  const abz = b[2] - a[2];
  const acx = c[0] - a[0];
  const acy = c[1] - a[1];
  const acz = c[2] - a[2];
  const nx = aby * acz - abz * acy;
  const ny = abz * acx - abx * acz;
  const nz = abx * acy - aby * acx;
  const dot = nx * desiredNormal[0] + ny * desiredNormal[1] + nz * desiredNormal[2];
  const base = positions.length / 3;
  positions.push(
    a[0], a[1], a[2],
    b[0], b[1], b[2],
    c[0], c[1], c[2],
    d[0], d[1], d[2]
  );
  if (dot >= 0) {
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  } else {
    indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
}

/**
 * Extrudes a watertight, gap-free stone bridge parapet wall along a polyline offset.
 * All 6 faces (top, bottom, inner, outer, start cap, end cap) use mathematically verified
 * outward-facing CCW winding for BOTH side = -1 and side = +1.
 */
function buildBridgeParapetGeometry(pts, normals, sideOffset, wallHeight, wallThick, blueprint) {
  const n = pts.length;
  if (n < 2) return null;
  const halfThick = wallThick * 0.5;
  const sideSign = sideOffset >= 0 ? 1 : -1;
  const innerOff = sideOffset - sideSign * halfThick;
  const outerOff = sideOffset + sideSign * halfThick;

  const positions = [];
  const indices = [];

  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const n0 = normals[i] || { x: 0, y: 1 };
    const n1 = normals[i + 1] || n0;

    const e0 = Math.max(0, HeightField.getGroundElevation(p0.x, p0.y, blueprint));
    const e1 = Math.max(0, HeightField.getGroundElevation(p1.x, p1.y, blueprint));
    const y0b = Math.min(-0.45, e0 - 0.55);
    const y1b = Math.min(-0.45, e1 - 0.55);
    const y0t = e0 + wallHeight;
    const y1t = e1 + wallHeight;

    const i0x = (p0.x + n0.x * innerOff) * TILE;
    const i0z = (p0.y + n0.y * innerOff) * TILE;
    const o0x = (p0.x + n0.x * outerOff) * TILE;
    const o0z = (p0.y + n0.y * outerOff) * TILE;

    const i1x = (p1.x + n1.x * innerOff) * TILE;
    const i1z = (p1.y + n1.y * innerOff) * TILE;
    const o1x = (p1.x + n1.x * outerOff) * TILE;
    const o1z = (p1.y + n1.y * outerOff) * TILE;

    const i0b = [i0x, y0b, i0z];
    const o0b = [o0x, y0b, o0z];
    const i0t = [i0x, y0t, i0z];
    const o0t = [o0x, y0t, o0z];

    const i1b = [i1x, y1b, i1z];
    const o1b = [o1x, y1b, o1z];
    const i1t = [i1x, y1t, i1z];
    const o1t = [o1x, y1t, o1z];

    const avgNx = (n0.x + n1.x) * 0.5;
    const avgNy = (n0.y + n1.y) * 0.5;
    const outLen = Math.hypot(avgNx, avgNy) || 1;
    const outN = [(avgNx / outLen) * sideSign, 0, (avgNy / outLen) * sideSign];
    const inN = [-outN[0], 0, -outN[2]];

    // 1) Top cap (+Y)
    pushQuadOutward(positions, indices, i0t, i1t, o1t, o0t, [0, 1, 0]);
    // 2) Bottom cap (-Y)
    pushQuadOutward(positions, indices, i0b, o0b, o1b, i1b, [0, -1, 0]);
    // 3) Inner face (toward roadway)
    pushQuadOutward(positions, indices, i0b, i1b, i1t, i0t, inN);
    // 4) Outer face (toward water/air)
    pushQuadOutward(positions, indices, o0b, o0t, o1t, o1b, outN);

    const tx = p1.x - p0.x;
    const tz = p1.y - p0.y;
    const tLen = Math.hypot(tx, tz) || 1;
    // 5) Start cap
    if (i === 0) {
      pushQuadOutward(positions, indices, i0b, i0t, o0t, o0b, [-tx / tLen, 0, -tz / tLen]);
    }
    // 6) End cap
    if (i === n - 2) {
      pushQuadOutward(positions, indices, i1b, o1b, o1t, i1t, [tx / tLen, 0, tz / tLen]);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  ensureArchitecturalUVs(geo, 1.0, 2.2);
  return geo;
}

/**
 * Places a slender oriented beam between two 3D points (used for wooden sand-road guardrails & rail truss members).
 */
function createBeamBetween(pA, pB, thicknessW, thicknessH, material) {
  const dir = new THREE.Vector3().subVectors(pB, pA);
  const len = dir.length();
  if (len < 1e-4) return null;
  const geo = new THREE.BoxGeometry(thicknessW, thicknessH, len);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.addVectors(pA, pB).multiplyScalar(0.5);
  mesh.lookAt(pB);
  return mesh;
}

/**
 * Graceful mini palm placeholder for Algarve roundabouts when no blueprint tree occupies the island.
 */
function createMiniPalmPlaceholder(trunkMat, frondMat) {
  const palm = new THREE.Group();
  const trunkH = 3.2;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.19, trunkH, 7), trunkMat);
  trunk.position.y = trunkH * 0.5;
  trunk.rotation.z = 0.08;
  trunk.castShadow = true;
  palm.add(trunk);

  const crown = new THREE.Group();
  crown.position.set(-0.12, trunkH, 0);
  const frondGeo = new THREE.ConeGeometry(0.32, 1.85, 5);
  frondGeo.translate(0, 0.92, 0);
  frondGeo.scale(1, 1, 0.25);
  for (let i = 0; i < 6; i++) {
    const f = new THREE.Mesh(frondGeo, frondMat);
    f.rotation.y = (i / 6) * Math.PI * 2;
    f.rotation.x = 1.12;
    f.castShadow = true;
    crown.add(f);
  }
  palm.add(crown);
  return palm;
}

/**
 * Resolves Oktoberfest Festplatz Forecourt bounds from `blueprint.oktoberfestPlaza` or sensible fallback
 * connecting `oktoberfest` seamlessly to `west_spine`'s west sidewalk & curb.
 */
function resolveOktoberfestPlazaSpec(blueprint, splineById) {
  const oktBuilding = (blueprint?.specialBuildings || []).find((b) => b && b.id === 'oktoberfest');
  if (!blueprint?.oktoberfestPlaza && !oktBuilding) return null;

  const westSpine = splineById?.get('west_spine');
  const westSpineX = 4.25;
  const westSpineHw = westSpine?.halfWidth ?? 0.36;
  const actualCurbX = westSpineX - westSpineHw;

  const raw = blueprint?.oktoberfestPlaza || {
    minX: 2.15,
    maxX: 3.89,
    minY: 9.25,
    maxY: 11.05,
    archX: 3.62,
    archY: oktBuilding?.wy ?? oktBuilding?.cy ?? 10.15,
    curbX: actualCurbX,
  };

  const curbX = Number.isFinite(raw.curbX) ? Math.max(raw.curbX, actualCurbX) : actualCurbX;
  const minX = Number.isFinite(raw.minX) ? raw.minX : 2.15;
  const maxX = Math.max(Number.isFinite(raw.maxX) ? raw.maxX : 3.89, curbX - 0.01);
  const minY = Number.isFinite(raw.minY) ? raw.minY : 9.25;
  const maxY = Number.isFinite(raw.maxY) ? raw.maxY : 11.05;
  const archX = Number.isFinite(raw.archX) ? raw.archX : 3.62;
  const archY = Number.isFinite(raw.archY) ? raw.archY : (minY + maxY) * 0.5;
  const cx = Number.isFinite(raw.cx) ? raw.cx : (minX + maxX) * 0.5;
  const cy = Number.isFinite(raw.cy) ? raw.cy : (minY + maxY) * 0.5;

  return {
    minX,
    maxX,
    minY,
    maxY,
    cx,
    cy,
    archX,
    archY,
    curbX,
    polygon: raw.polygon || null,
  };
}

/**
 * Phase 1.3 — 3D Oktoberfest Festplatz Forecourt (`buildOktoberfestForecourt3D`):
 * - Bavarian diamond-patterned cobblestone forecourt deck flush at `y = 0.062` up to `west_spine`'s west sidewalk,
 * - Lowered granite curb ramp along the street edge,
 * - 6 decorative cast-iron & granite bollards (`Poller`) with generous pedestrian openings,
 * - Iconic 3D Bavarian Blue-and-White Entrance Archway (`Torbogen`, ~5.4 m span × 4.3 m height) with
 *   `OKTOBERFEST · WIESN` banner and warm glowing festoon bulbs (`Lichterkette`),
 * - 4 3D wooden Biergarten table + twin bench sets with blue/white striped parasols & flower planter boxes!
 */
export function buildOktoberfestForecourt3D(blueprint, splineById, terrainElevFn, surfaceMaps = {}, disposables = []) {
  const spec = resolveOktoberfestPlazaSpec(blueprint, splineById);
  if (!spec) {
    return { group: null, built: false, archBuilt: false, bollardCount: 0, biergartenCount: 0 };
  }

  const terrainElev =
    typeof terrainElevFn === 'function'
      ? terrainElevFn
      : (x, y) =>
          typeof HeightField.getTerrainBaseElevation === 'function'
            ? HeightField.getTerrainBaseElevation(x, y, blueprint)
            : 0;

  const fg = new THREE.Group();
  fg.name = 'OktoberfestFestplatzForecourt3D';

  const forecourtTex = createOktoberfestForecourtTexture();
  const diamondColTex = createBavarianDiamondColumnTexture();
  const bannerTex = createOktoberfestArchBannerTexture();
  const parasolTex = createBavarianParasolTexture();
  disposables.push(forecourtTex, diamondColTex, bannerTex, parasolTex);

  const cobbleMaps = surfaceMaps.cobbleMaps ?? safeGetPalworldSurfaceMaps('cobble_flagstone');
  const woodMaps = surfaceMaps.woodMaps ?? safeGetPalworldSurfaceMaps('wood_planks');
  const ashlarMaps = surfaceMaps.ashlarMaps ?? safeGetPalworldSurfaceMaps('stone_ashlar');
  const metalMaps = surfaceMaps.metalMaps ?? safeGetPalworldSurfaceMaps('brushed_metal');

  const deckMat = new THREE.MeshStandardMaterial({
    map: forecourtTex,
    bumpMap: cobbleMaps?.bumpMap ?? null,
    bumpScale: 0.04,
    roughness: 0.85,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const graniteMat = new THREE.MeshStandardMaterial({
    color: 0xded8cc,
    map: ashlarMaps?.map ?? null,
    bumpMap: ashlarMaps?.bumpMap ?? null,
    bumpScale: 0.04,
    roughness: 0.8,
    metalness: 0.03,
  });
  const castIronMat = new THREE.MeshStandardMaterial({
    color: 0x222c38,
    bumpMap: metalMaps?.bumpMap ?? null,
    bumpScale: 0.015,
    roughness: 0.42,
    metalness: 0.78,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0x78350f,
    emissiveIntensity: 0.18,
    roughness: 0.34,
    metalness: 0.68,
  });
  const diamondColMat = new THREE.MeshStandardMaterial({
    map: diamondColTex,
    bumpMap: woodMaps?.bumpMap ?? null,
    bumpScale: 0.02,
    roughness: 0.62,
    metalness: 0.05,
  });
  const archFrameMat = new THREE.MeshStandardMaterial({
    color: 0x0369a1,
    roughness: 0.52,
    metalness: 0.12,
  });
  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    emissive: 0x1e3a8a,
    emissiveMap: bannerTex,
    emissiveIntensity: 0.28,
    roughness: 0.38,
    metalness: 0.08,
  });
  const festoonBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfbbf24,
    emissiveIntensity: 1.15,
    roughness: 0.18,
  });
  const spruceTableMat = new THREE.MeshStandardMaterial({
    color: 0xd4914a,
    map: woodMaps?.map ?? null,
    bumpMap: woodMaps?.bumpMap ?? null,
    bumpScale: 0.03,
    roughness: 0.72,
    metalness: 0.02,
  });
  const tableLegMat = new THREE.MeshStandardMaterial({
    color: 0x14532d,
    roughness: 0.55,
    metalness: 0.45,
  });
  const parasolMat = new THREE.MeshStandardMaterial({
    map: parasolTex,
    roughness: 0.68,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const planterWoodMat = new THREE.MeshStandardMaterial({
    color: 0x8b5a2b,
    map: woodMaps?.map ?? null,
    bumpMap: woodMaps?.bumpMap ?? null,
    bumpScale: 0.035,
    roughness: 0.84,
  });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x3e2c1e, roughness: 0.96 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3fa34d, roughness: 0.82 });
  const beerAmberMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.1 });
  const beerFoamMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.8 });
  const flowerMats = [
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.65 }),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65 }),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.65 }),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 }),
  ];

  disposables.push(
    deckMat,
    graniteMat,
    castIronMat,
    goldTrimMat,
    diamondColMat,
    archFrameMat,
    bannerMat,
    festoonBulbMat,
    spruceTableMat,
    tableLegMat,
    parasolMat,
    planterWoodMat,
    soilMat,
    leafMat,
    beerAmberMat,
    beerFoamMat,
    ...flowerMats
  );

  // 1) Dense 0.14u grid-subdivided terrain-conforming Bavarian cobblestone & diamond forecourt deck at y = terrainElev + 0.072
  const { minX, maxX, minY, maxY, archX, archY, curbX } = spec;
  const oktMinX = Math.min(minX, 2.15);
  const oktMaxX = Math.max(maxX, curbX - 0.005);
  const oktPolyPts = [
    { x: oktMinX, y: minY },
    { x: oktMaxX, y: minY },
    { x: oktMaxX, y: maxY },
    { x: oktMinX, y: maxY },
  ];
  const deckGeo = buildSubdividedPlazaGeometry(oktPolyPts, terrainElev, 0.072, 3.2, 0.14);
  if (deckGeo) {
    const deckMesh = new THREE.Mesh(deckGeo, deckMat);
    deckMesh.receiveShadow = true;
    fg.add(deckMesh);
    disposables.push(deckGeo);
  }
  const oktSkirtGeo = buildPlazaPerimeterCurbSkirtGeometry(oktPolyPts, terrainElev, 0.072, 0.36, 0.14);
  if (oktSkirtGeo) {
    const oktSkirtMesh = new THREE.Mesh(oktSkirtGeo, graniteMat);
    oktSkirtMesh.receiveShadow = true;
    fg.add(oktSkirtMesh);
    disposables.push(oktSkirtGeo);
  }

  // 2) Lowered Granite Curb Ramp (`Bordsteinabsenkung`) along `west_spine` street edge
  const rampLenM = Math.min(7.2, (maxY - minY) * TILE * 0.44);
  const rampWidthM = 0.68;
  const rampX = (curbX - 0.025) * TILE;
  const rampZ = archY * TILE;
  const rampElev = terrainElev(curbX - 0.025, archY);

  const rampGeo = new THREE.BoxGeometry(rampWidthM, 0.055, rampLenM);
  ensureArchitecturalUVs(rampGeo, 1.0, 2.2);
  const rampMesh = new THREE.Mesh(rampGeo, graniteMat);
  rampMesh.position.set(rampX, rampElev + 0.052, rampZ);
  rampMesh.rotation.z = -0.055; // gently sloped down toward street asphalt
  rampMesh.receiveShadow = true;
  fg.add(rampMesh);
  disposables.push(rampGeo);

  // Flanking raised granite curb shoulders north & south of the lowered pedestrian ramp
  const flankSpanM = Math.max(1.2, ((maxY - minY) * TILE - rampLenM) * 0.46);
  const flankCurbGeo = new THREE.BoxGeometry(0.28, 0.11, flankSpanM);
  ensureArchitecturalUVs(flankCurbGeo, 1.0, 2.2);
  disposables.push(flankCurbGeo);
  for (const dir of [-1, 1]) {
    const fz = rampZ + dir * (rampLenM * 0.5 + flankSpanM * 0.5 + 0.12);
    const fe = terrainElev(curbX - 0.015, fz / TILE);
    const fc = new THREE.Mesh(flankCurbGeo, graniteMat);
    fc.position.set((curbX - 0.015) * TILE, fe + 0.058, fz);
    fc.castShadow = true;
    fc.receiveShadow = true;
    fg.add(fc);
  }

  // 3) 6 Decorative Cast-Iron & Granite Bollards (`Poller`) leaving generous pedestrian entrance opening
  const bollardPlinthGeo = new THREE.CylinderGeometry(0.15, 0.175, 0.18, 8);
  const bollardShaftGeo = new THREE.CylinderGeometry(0.078, 0.098, 0.62, 10);
  const bollardRingGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.045, 10);
  const bollardCapGeo = new THREE.SphereGeometry(0.092, 10, 8);
  disposables.push(bollardPlinthGeo, bollardShaftGeo, bollardRingGeo, bollardCapGeo);

  const bollardX = curbX - 0.15;
  const bollardYs = [
    archY - 0.74,
    archY - 0.53,
    archY - 0.32,
    archY + 0.32,
    archY + 0.53,
    archY + 0.74,
  ];
  let bollardCount = 0;
  const bollardTops = [];
  for (let i = 0; i < bollardYs.length; i++) {
    const by = bollardYs[i];
    const be = terrainElev(bollardX, by) + 0.072;
    const bg = new THREE.Group();
    bg.position.set(bollardX * TILE, be, by * TILE);

    const plinth = new THREE.Mesh(bollardPlinthGeo, graniteMat);
    plinth.position.y = 0.09;
    plinth.castShadow = true;
    plinth.receiveShadow = true;

    const shaft = new THREE.Mesh(bollardShaftGeo, castIronMat);
    shaft.position.y = 0.48;
    shaft.castShadow = true;

    const neck = new THREE.Mesh(bollardRingGeo, goldTrimMat);
    neck.position.y = 0.74;

    const cap = new THREE.Mesh(bollardCapGeo, castIronMat);
    cap.position.y = 0.83;
    cap.castShadow = true;

    bg.add(plinth, shaft, neck, cap);
    fg.add(bg);
    bollardTops.push(new THREE.Vector3(bollardX * TILE, be + 0.72, by * TILE));
    bollardCount++;
  }

  // Ornamental sagging cast-iron chains on north trio (0-1, 1-2) and south trio (3-4, 4-5), leaving wide central opening (2..3)!
  for (const [iA, iB] of [
    [0, 1],
    [1, 2],
    [3, 4],
    [4, 5],
  ]) {
    const pA = bollardTops[iA];
    const pB = bollardTops[iB];
    const mid = pA.clone().add(pB).multiplyScalar(0.5);
    mid.y -= 0.16;
    const chainCurve = new THREE.CatmullRomCurve3([pA, mid, pB]);
    const chainGeo = new THREE.TubeGeometry(chainCurve, 10, 0.018, 5, false);
    const chainMesh = new THREE.Mesh(chainGeo, castIronMat);
    chainMesh.castShadow = true;
    fg.add(chainMesh);
    disposables.push(chainGeo);
  }

  // 4) Iconic 3D Bavarian Blue-and-White Oktoberfest Entrance Archway (`Torbogen`, ~5.4 m span × 4.3 m height)
  const archGroup = new THREE.Group();
  archGroup.name = 'OktoberfestEntranceArchway3D';
  const archBaseY = terrainElev(archX, archY) + 0.072;
  archGroup.position.set(archX * TILE, archBaseY, archY * TILE);
  // Rotate so local X spans North-South (along West Spine) and pedestrians walk East-West through local Z!
  archGroup.rotation.y = Math.PI * 0.5;

  const halfSpan = 2.7; // 5.4 m span between columns
  const colH = 3.45;
  const plinthGeo = new THREE.BoxGeometry(0.74, 0.56, 0.74);
  const plinthCapGeo = new THREE.BoxGeometry(0.82, 0.09, 0.82);
  const colShaftGeo = new THREE.CylinderGeometry(0.22, 0.24, colH, 12);
  const colCapitalGeo = new THREE.BoxGeometry(0.66, 0.22, 0.66);
  const finialPoleGeo = new THREE.CylinderGeometry(0.03, 0.035, 0.82, 6);
  const pennantGeo = new THREE.ConeGeometry(0.2, 0.48, 4);
  pennantGeo.rotateZ(-Math.PI * 0.5);
  ensureArchitecturalUVs(plinthGeo, 1.0, 2.2);
  disposables.push(plinthGeo, plinthCapGeo, colShaftGeo, colCapitalGeo, finialPoleGeo, pennantGeo);

  for (const side of [-1, 1]) {
    const cx = side * halfSpan;

    const ped = new THREE.Mesh(plinthGeo, graniteMat);
    ped.position.set(cx, 0.28, 0);
    ped.castShadow = true;
    ped.receiveShadow = true;

    const pedCap = new THREE.Mesh(plinthCapGeo, goldTrimMat);
    pedCap.position.set(cx, 0.58, 0);
    pedCap.castShadow = true;

    const col = new THREE.Mesh(colShaftGeo, diamondColMat);
    col.position.set(cx, 0.62 + colH * 0.5, 0);
    col.castShadow = true;
    col.receiveShadow = true;

    const capital = new THREE.Mesh(colCapitalGeo, goldTrimMat);
    capital.position.set(cx, 0.62 + colH + 0.09, 0);
    capital.castShadow = true;

    // Festive atop flag mast & Bavarian pennant
    const fPole = new THREE.Mesh(finialPoleGeo, goldTrimMat);
    fPole.position.set(cx, 0.62 + colH + 0.58, 0);
    const flag = new THREE.Mesh(pennantGeo, archFrameMat);
    flag.position.set(cx + side * 0.22, 0.62 + colH + 0.82, 0);

    archGroup.add(ped, pedCap, col, capital, fPole, flag);
  }

  // Arched header portal beam & double-sided `OKTOBERFEST · WIESN` curved banner (~4.35 m peak height)
  const bannerSpan = halfSpan * 2 + 0.72; // 6.12 m outer width
  const bannerH = 0.86;
  const eaveY = 3.44;
  const crownRise = 0.56; // top crest reaches 3.44 + 0.56 + 0.43 = 4.43 m (~4.3-4.4 m height!)
  const archSegs = 20;

  // Build curved 3D arch box beam + front/back curved UV banner faces
  const bFacePosF = [];
  const bFacePosB = [];
  const bFaceUv = [];
  const bFaceIdxF = [];
  const bFaceIdxB = [];
  const halfDepth = 0.21;

  const upperCurvePts = [];
  const lowerCurvePts = [];
  for (let i = 0; i <= archSegs; i++) {
    const u = i / archSegs;
    const x = -bannerSpan * 0.5 + u * bannerSpan;
    const normX = (u - 0.5) * 2; // -1..1
    const archLift = (1 - normX * normX) * crownRise;
    const yBot = eaveY + archLift;
    const yTop = yBot + bannerH;

    upperCurvePts.push(new THREE.Vector3(x, yTop + 0.04, 0));
    lowerCurvePts.push(new THREE.Vector3(x, yBot - 0.03, 0));

    bFacePosF.push(x, yBot, halfDepth + 0.012, x, yTop, halfDepth + 0.012);
    bFacePosB.push(x, yBot, -halfDepth - 0.012, x, yTop, -halfDepth - 0.012);
    bFaceUv.push(u, 0, u, 1);

    if (i < archSegs) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      bFaceIdxF.push(a, c, b, b, c, d);
      bFaceIdxB.push(a, b, c, b, d, c);
    }
  }

  // Solid arched core casing between front & back faces
  const coreCurvePts = [];
  for (let i = 0; i <= archSegs; i++) {
    const u = i / archSegs;
    const x = -bannerSpan * 0.5 + u * bannerSpan;
    const normX = (u - 0.5) * 2;
    const archLift = (1 - normX * normX) * crownRise;
    coreCurvePts.push(new THREE.Vector3(x, eaveY + archLift + bannerH * 0.5, 0));
  }
  const coreTubeGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coreCurvePts), 22, 0.24, 8, false);
  coreTubeGeo.scale(1, (bannerH * 0.5) / 0.24, halfDepth / 0.24);
  const coreMesh = new THREE.Mesh(coreTubeGeo, archFrameMat);
  coreMesh.castShadow = true;
  archGroup.add(coreMesh);

  const upperTrimGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(upperCurvePts), 22, 0.065, 8, false);
  const lowerTrimGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lowerCurvePts), 22, 0.055, 8, false);
  const upperTrim = new THREE.Mesh(upperTrimGeo, goldTrimMat);
  const lowerTrim = new THREE.Mesh(lowerTrimGeo, goldTrimMat);
  upperTrim.castShadow = true;
  archGroup.add(upperTrim, lowerTrim);

  const frontBannerGeo = new THREE.BufferGeometry();
  frontBannerGeo.setAttribute('position', new THREE.Float32BufferAttribute(bFacePosF, 3));
  frontBannerGeo.setAttribute('uv', new THREE.Float32BufferAttribute(bFaceUv, 2));
  frontBannerGeo.setIndex(bFaceIdxF);
  frontBannerGeo.computeVertexNormals();

  // Mirror U on back face so `OKTOBERFEST · WIESN` reads left-to-right from inside the Festplatz too!
  const backUv = [];
  for (let i = 0; i < bFaceUv.length; i += 2) {
    backUv.push(1 - bFaceUv[i], bFaceUv[i + 1]);
  }
  const backBannerGeo = new THREE.BufferGeometry();
  backBannerGeo.setAttribute('position', new THREE.Float32BufferAttribute(bFacePosB, 3));
  backBannerGeo.setAttribute('uv', new THREE.Float32BufferAttribute(backUv, 2));
  backBannerGeo.setIndex(bFaceIdxB);
  backBannerGeo.computeVertexNormals();

  const frontBanner = new THREE.Mesh(frontBannerGeo, bannerMat);
  const backBanner = new THREE.Mesh(backBannerGeo, bannerMat);
  archGroup.add(frontBanner, backBanner);

  // Crown golden Bavarian wreath emblem at apex (y ≈ 4.62 m)
  const crownRingGeo = new THREE.TorusGeometry(0.28, 0.055, 8, 18);
  const crownGemGeo = new THREE.OctahedronGeometry(0.14, 0);
  const crownRing = new THREE.Mesh(crownRingGeo, goldTrimMat);
  crownRing.position.set(0, eaveY + crownRise + bannerH + 0.28, 0);
  const crownGem = new THREE.Mesh(crownGemGeo, archFrameMat);
  crownGem.position.copy(crownRing.position);
  archGroup.add(crownRing, crownGem);

  // Warm glowing festoon bulbs (`Lichterkette`) draped beneath the archway soffit
  const bulbGeo = new THREE.SphereGeometry(0.068, 8, 8);
  const socketGeo = new THREE.CylinderGeometry(0.028, 0.032, 0.06, 6);
  const festoonPts = [];
  const bulbCount = 11;
  for (let i = 0; i < bulbCount; i++) {
    const u = i / (bulbCount - 1);
    const x = -halfSpan * 0.92 + u * (halfSpan * 1.84);
    const normX = (u - 0.5) * 2;
    const archLift = (1 - normX * normX) * crownRise;
    const sag = (1 - normX * normX) * 0.16;
    const by = eaveY + archLift - 0.12 - sag * 0.35;
    festoonPts.push(new THREE.Vector3(x, by + 0.05, 0));

    const sock = new THREE.Mesh(socketGeo, castIronMat);
    sock.position.set(x, by + 0.03, 0);
    const bulb = new THREE.Mesh(bulbGeo, festoonBulbMat);
    bulb.position.set(x, by - 0.03, 0);
    archGroup.add(sock, bulb);
  }
  const festoonWireGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(festoonPts), 20, 0.014, 5, false);
  archGroup.add(new THREE.Mesh(festoonWireGeo, castIronMat));

  disposables.push(
    coreTubeGeo,
    upperTrimGeo,
    lowerTrimGeo,
    frontBannerGeo,
    backBannerGeo,
    crownRingGeo,
    crownGemGeo,
    bulbGeo,
    socketGeo,
    festoonWireGeo
  );
  fg.add(archGroup);

  // 5) 4 3D Wooden Biergarten Table + Twin Bench Sets with Blue/White Striped Parasols & Flower Planter Boxes
  const tableTopGeo = new THREE.BoxGeometry(1.92, 0.06, 0.68);
  const tableLegGeo = new THREE.BoxGeometry(0.06, 0.73, 0.58);
  const benchTopGeo = new THREE.BoxGeometry(1.92, 0.05, 0.28);
  const benchLegGeo = new THREE.BoxGeometry(0.05, 0.43, 0.24);
  const parasolPoleGeo = new THREE.CylinderGeometry(0.035, 0.04, 2.38, 8);
  const parasolCanopyGeo = new THREE.ConeGeometry(1.16, 0.52, 8, 1, true);
  const parasolFinialGeo = new THREE.SphereGeometry(0.06, 8, 6);
  const mugBodyGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.14, 8);
  const mugFoamGeo = new THREE.CylinderGeometry(0.068, 0.066, 0.045, 8);
  ensureArchitecturalUVs(tableTopGeo, 1.0, 2.0);
  ensureArchitecturalUVs(benchTopGeo, 1.0, 2.0);
  disposables.push(
    tableTopGeo,
    tableLegGeo,
    benchTopGeo,
    benchLegGeo,
    parasolPoleGeo,
    parasolCanopyGeo,
    parasolFinialGeo,
    mugBodyGeo,
    mugFoamGeo
  );

  const tableMinX = Math.max(minX, 2.75);
  const westSpan = Math.max(0.55, archX - tableMinX - 0.35);
  const rowX1 = tableMinX + Math.min(0.38, westSpan * 0.36);
  const rowX2 = Math.min(archX - 0.22, rowX1 + 0.34);
  const northTableY = minY + 0.28;
  const southTableY = maxY - 0.28;
  const tableCoords = [
    [rowX1, northTableY, 0.04],
    [rowX2, northTableY, -0.03],
    [rowX1, southTableY, -0.04],
    [rowX2, southTableY, 0.03],
  ];

  let biergartenCount = 0;
  for (let i = 0; i < tableCoords.length; i++) {
    const [tx, ty, yawJitter] = tableCoords[i];
    const te = terrainElev(tx, ty) + 0.072;
    const setG = new THREE.Group();
    setG.position.set(tx * TILE, te, ty * TILE);
    setG.rotation.y = yawJitter;

    // Table top & folding dark-green A-frame legs
    const tTop = new THREE.Mesh(tableTopGeo, spruceTableMat);
    tTop.position.y = 0.75;
    tTop.castShadow = true;
    tTop.receiveShadow = true;
    setG.add(tTop);
    for (const lx of [-0.68, 0.68]) {
      const leg = new THREE.Mesh(tableLegGeo, tableLegMat);
      leg.position.set(lx, 0.365, 0);
      leg.castShadow = true;
      setG.add(leg);
    }

    // Twin wooden benches
    for (const bz of [-0.56, 0.56]) {
      const bTop = new THREE.Mesh(benchTopGeo, spruceTableMat);
      bTop.position.set(0, 0.44, bz);
      bTop.castShadow = true;
      bTop.receiveShadow = true;
      setG.add(bTop);
      for (const lx of [-0.68, 0.68]) {
        const bLeg = new THREE.Mesh(benchLegGeo, tableLegMat);
        bLeg.position.set(lx, 0.215, bz);
        bLeg.castShadow = true;
        setG.add(bLeg);
      }
    }

    // Two foamy Bavarian Maßkrug beer mugs on each table
    for (const [mx, mz] of [
      [-0.42, -0.12],
      [0.46, 0.14],
    ]) {
      const mug = new THREE.Mesh(mugBodyGeo, beerAmberMat);
      mug.position.set(mx, 0.85, mz);
      const foam = new THREE.Mesh(mugFoamGeo, beerFoamMat);
      foam.position.set(mx, 0.935, mz);
      setG.add(mug, foam);
    }

    // Bavarian 8-panel Blue-and-White Striped Parasol
    const pole = new THREE.Mesh(parasolPoleGeo, planterWoodMat);
    pole.position.y = 1.19;
    pole.castShadow = true;
    const canopy = new THREE.Mesh(parasolCanopyGeo, parasolMat);
    canopy.position.y = 2.22;
    canopy.rotation.y = i * 0.4;
    canopy.castShadow = true;
    const finial = new THREE.Mesh(parasolFinialGeo, goldTrimMat);
    finial.position.y = 2.5;
    setG.add(pole, canopy, finial);

    fg.add(setG);
    biergartenCount++;
  }

  // Festive Wooden Flower Planter Boxes (`Blumenkästen`) framing north & south edges of the Festplatz
  const planterBoxGeo = new THREE.BoxGeometry(1.52, 0.44, 0.44);
  const planterSoilGeo = new THREE.BoxGeometry(1.4, 0.08, 0.34);
  const bushClumpGeo = new THREE.DodecahedronGeometry(0.19, 1);
  const blossomGeo = new THREE.SphereGeometry(0.065, 6, 6);
  ensureArchitecturalUVs(planterBoxGeo, 1.0, 2.0);
  disposables.push(planterBoxGeo, planterSoilGeo, bushClumpGeo, blossomGeo);

  const planterCoords = [
    [rowX1, minY + 0.06, 0],
    [rowX2 + 0.12, minY + 0.06, 0],
    [rowX1, maxY - 0.06, 0],
    [rowX2 + 0.12, maxY - 0.06, 0],
  ];
  for (let pIdx = 0; pIdx < planterCoords.length; pIdx++) {
    const [px, py, rotY] = planterCoords[pIdx];
    const pe = terrainElev(px, py) + 0.072;
    const pg = new THREE.Group();
    pg.position.set(px * TILE, pe, py * TILE);
    pg.rotation.y = rotY;

    const box = new THREE.Mesh(planterBoxGeo, planterWoodMat);
    box.position.y = 0.22;
    box.castShadow = true;
    box.receiveShadow = true;
    const soil = new THREE.Mesh(planterSoilGeo, soilMat);
    soil.position.y = 0.42;
    pg.add(box, soil);

    for (let k = -1; k <= 1; k++) {
      const clump = new THREE.Mesh(bushClumpGeo, leafMat);
      clump.position.set(k * 0.42, 0.52, 0);
      clump.scale.set(1.2, 0.82, 0.95);
      clump.castShadow = true;
      pg.add(clump);

      for (const ox of [-0.1, 0.11]) {
        const fl = new THREE.Mesh(blossomGeo, flowerMats[(pIdx + k + 4 + (ox > 0 ? 1 : 0)) % flowerMats.length]);
        fl.position.set(k * 0.42 + ox, 0.65, ox * 0.45);
        pg.add(fl);
      }
    }
    fg.add(pg);
  }

  return {
    group: fg,
    built: true,
    archBuilt: true,
    bollardCount,
    biergartenCount,
  };
}

/**
 * Warm Schwabing sandstone/flagstone terrace for Café Schwabing (`blueprint.cafeSchwabingTerrace`),
 * flush to `ludwig_blvd`'s east sidewalk (`curbX: 16.07`), with charming bistro tables & striped parasols
 * seated safely inside the open terrace well clear of both the curb and the café doorway.
 */
function buildCafeSchwabingTerrace3D(blueprint, terrainElevFn, surfaceMaps = {}, disposables = []) {
  const terrace = blueprint?.cafeSchwabingTerrace;
  if (!terrace) return { group: null, built: false, tableCount: 0 };

  const minX = Number.isFinite(terrace.minX) ? terrace.minX : 16.02;
  const maxX = Number.isFinite(terrace.maxX) ? terrace.maxX : 17.75;
  const minY = Number.isFinite(terrace.minY) ? terrace.minY : 5.12;
  const maxY = Number.isFinite(terrace.maxY) ? terrace.maxY : 6.26;
  const curbX = Number.isFinite(terrace.curbX) ? terrace.curbX : 16.07;

  const terrainElev =
    typeof terrainElevFn === 'function'
      ? terrainElevFn
      : (x, y) =>
          typeof HeightField.getTerrainBaseElevation === 'function'
            ? HeightField.getTerrainBaseElevation(x, y, blueprint)
            : 0;

  const tg = new THREE.Group();
  tg.name = 'CafeSchwabingTerrace3D';

  const cobbleMaps = surfaceMaps.cobbleMaps ?? safeGetPalworldSurfaceMaps('cobble_flagstone');
  const ashlarMaps = surfaceMaps.ashlarMaps ?? safeGetPalworldSurfaceMaps('stone_ashlar');
  const cafeTex = createCafeTerraceTexture();
  disposables.push(cafeTex);

  const terraceMat = attachHoneyWetRoadShader(
    new THREE.MeshStandardMaterial({
      map: cafeTex,
      bumpMap: cobbleMaps?.bumpMap ?? null,
      bumpScale: 0.036,
      roughness: 0.84,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    'plaza'
  );
  const warmCurbMat = new THREE.MeshStandardMaterial({
    color: 0xd8cab2,
    map: ashlarMaps?.map ?? null,
    bumpMap: ashlarMaps?.bumpMap ?? null,
    bumpScale: 0.035,
    roughness: 0.82,
    metalness: 0.02,
  });
  const tableTopMat = new THREE.MeshStandardMaterial({ color: 0xf8f1e5, roughness: 0.52, metalness: 0.05 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x26323f, roughness: 0.44, metalness: 0.72 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.78 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.34, metalness: 0.68 });
  const parasolRedMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.68,
    side: THREE.DoubleSide,
  });
  const parasolCreamMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.68,
    side: THREE.DoubleSide,
  });
  disposables.push(
    terraceMat,
    warmCurbMat,
    tableTopMat,
    ironMat,
    woodMat,
    brassMat,
    parasolRedMat,
    parasolCreamMat
  );

  const polyPts =
    terrace.polygon?.points?.length >= 3
      ? terrace.polygon.points
      : [
          { x: minX, y: minY },
          { x: maxX, y: minY },
          { x: maxX, y: maxY },
          { x: minX, y: maxY },
        ];
  const deckOffsetY = 0.064;
  const deckGeo = buildSubdividedPlazaGeometry(polyPts, terrainElev, deckOffsetY, 2.4, 0.14);
  if (deckGeo) {
    const deck = new THREE.Mesh(deckGeo, terraceMat);
    deck.receiveShadow = true;
    tg.add(deck);
    disposables.push(deckGeo);
  }
  const skirtGeo = buildPlazaPerimeterCurbSkirtGeometry(polyPts, terrainElev, deckOffsetY, 0.32, 0.14);
  if (skirtGeo) {
    const skirt = new THREE.Mesh(skirtGeo, warmCurbMat);
    skirt.receiveShadow = true;
    tg.add(skirt);
    disposables.push(skirtGeo);
  }

  // Place charming Parisian/Schwabing bistro tables + parasols cleanly inside the terrace
  // (well clear of ludwig_blvd east curb / Siegestor notch at `curbX = 16.23` and Ganswoanders doorway)
  const bistroTopGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.045, 16);
  const bistroStemGeo = new THREE.CylinderGeometry(0.035, 0.045, 0.72, 8);
  const bistroFootGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.04, 12);
  const chairSeatGeo = new THREE.CylinderGeometry(0.2, 0.19, 0.035, 10);
  const chairStemGeo = new THREE.CylinderGeometry(0.022, 0.028, 0.44, 6);
  const chairBackGeo = new THREE.BoxGeometry(0.32, 0.26, 0.03);
  const poleGeo = new THREE.CylinderGeometry(0.028, 0.032, 2.18, 8);
  const canopyGeo = new THREE.ConeGeometry(0.84, 0.38, 8, 1, true);
  const finialGeo = new THREE.SphereGeometry(0.048, 8, 6);
  disposables.push(
    bistroTopGeo,
    bistroStemGeo,
    bistroFootGeo,
    chairSeatGeo,
    chairStemGeo,
    chairBackGeo,
    poleGeo,
    canopyGeo,
    finialGeo
  );

  const safeTableX = clamp(curbX + 0.21, 16.40, 16.48);
  const tablePositions = [
    [safeTableX, 5.26, 0],
    [safeTableX, 6.08, 1],
  ];
  let tableCount = 0;
  for (let i = 0; i < tablePositions.length; i++) {
    const [tx, ty, cIdx] = tablePositions[i];
    const te = terrainElev(tx, ty) + deckOffsetY;
    const set = new THREE.Group();
    set.position.set(tx * TILE, te, ty * TILE);

    const foot = new THREE.Mesh(bistroFootGeo, ironMat);
    foot.position.y = 0.02;
    const stem = new THREE.Mesh(bistroStemGeo, ironMat);
    stem.position.y = 0.38;
    stem.castShadow = true;
    const top = new THREE.Mesh(bistroTopGeo, tableTopMat);
    top.position.y = 0.74;
    top.castShadow = true;
    top.receiveShadow = true;
    set.add(foot, stem, top);

    for (const side of [-1, 1]) {
      const chair = new THREE.Group();
      chair.position.set(0, 0, side * 0.62);
      chair.rotation.y = side > 0 ? Math.PI : 0;
      const cStem = new THREE.Mesh(chairStemGeo, ironMat);
      cStem.position.y = 0.22;
      const cSeat = new THREE.Mesh(chairSeatGeo, woodMat);
      cSeat.position.y = 0.44;
      cSeat.castShadow = true;
      const cBack = new THREE.Mesh(chairBackGeo, ironMat);
      cBack.position.set(0, 0.68, -0.17);
      chair.add(cStem, cSeat, cBack);
      set.add(chair);
    }

    const pole = new THREE.Mesh(poleGeo, woodMat);
    pole.position.y = 1.09;
    pole.castShadow = true;
    const canopy = new THREE.Mesh(canopyGeo, cIdx % 2 === 0 ? parasolRedMat : parasolCreamMat);
    canopy.position.y = 2.08;
    canopy.castShadow = true;
    const finial = new THREE.Mesh(finialGeo, brassMat);
    finial.position.y = 2.3;
    set.add(pole, canopy, finial);

    tg.add(set);
    tableCount++;
  }

  return { group: tg, built: true, tableCount };
}

/**
 * Helper to resample a 2D polyline (`[{x, y}, ...]` or `[[x, y], ...]`) uniformly by arc-length to `targetCount` points.
 */
function resamplePolylineUniform2D(rawPts, targetCount = 16) {
  if (!Array.isArray(rawPts) || rawPts.length < 2) return null;
  const pts = [];
  for (let i = 0; i < rawPts.length; i++) {
    const p = rawPts[i];
    const x = Number(Array.isArray(p) ? p[0] : p?.x);
    const y = Number(Array.isArray(p) ? p[1] : p?.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const prev = pts[pts.length - 1];
    if (!prev || Math.hypot(x - prev.x, y - prev.y) > 1e-6) {
      pts.push({ x, y });
    }
  }
  if (pts.length < 2) return null;

  const cum = new Float64Array(pts.length);
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    cum[i] = total;
  }
  if (total <= 1e-6) return null;

  const count = Math.max(2, targetCount);
  const outPts = new Array(count);
  const outS = new Float64Array(count);
  let seg = 0;
  for (let k = 0; k < count; k++) {
    const s = k === count - 1 ? total : (total * k) / (count - 1);
    outS[k] = s;
    while (seg < pts.length - 2 && cum[seg + 1] < s) seg++;
    const s0 = cum[seg];
    const s1 = cum[seg + 1];
    const f = s1 - s0 > 1e-9 ? clamp((s - s0) / (s1 - s0), 0, 1) : 0;
    outPts[k] = {
      x: pts[seg].x + (pts[seg + 1].x - pts[seg].x) * f,
      y: pts[seg].y + (pts[seg + 1].y - pts[seg].y) * f,
    };
  }
  return { pts: outPts, sArr: outS, totalLength: total };
}

/**
 * Modul 2.1 & 2.2: Extrudes a true 3D plastic cross-section for curved spline house driveways/walkways:
 *  - Slightly crowned stone/cobble deck (`center +0.044 m`, inner curb shoulder `+0.038 m`) with clean upward normals,
 *  - Hard-split `0.10 m` wide 3D beveled stone curb chamfer (`3D-Randstein-Fase`) dropping from `+0.042 m` down to `-0.040 m`
 *    into soil with outward-angled normals (`(side * nx * 0.634, 0.773, side * ny * 0.634)`).
 */
function build3DCrownedDrivewayGeometries(walkPts, walkNorms, sArr, totalLen, halfWFn, boostFn, curbMaxIdx, terrainElev) {
  const n = walkPts.length;
  if (n < 2) return { deckGeo: null, curbGeo: null };

  // 1) Crowned Stone/Cobble Deck Geometry
  const LATERAL_T = [-1.0, -0.5, 0.0, 0.5, 1.0];
  const cols = LATERAL_T.length;
  const deckPos = new Float32Array(n * cols * 3);
  const deckUvs = new Float32Array(n * cols * 2);
  const deckIdx = [];

  const leftShoulder = new Array(n);
  const rightShoulder = new Array(n);
  const leftArris = new Array(n);
  const rightArris = new Array(n);
  const leftOuter = new Array(n);
  const rightOuter = new Array(n);

  for (let i = 0; i < n; i++) {
    const p = walkPts[i];
    const nr = walkNorms[i] || { x: 0, y: 1 };
    const hw = halfWFn(i);
    leftShoulder[i] = { x: p.x - nr.x * hw, y: p.y - nr.y * hw };
    rightShoulder[i] = { x: p.x + nr.x * hw, y: p.y + nr.y * hw };
    leftArris[i] = { x: p.x - nr.x * (hw + 0.001), y: p.y - nr.y * (hw + 0.001) };
    rightArris[i] = { x: p.x + nr.x * (hw + 0.001), y: p.y + nr.y * (hw + 0.001) };
    // 0.10 m (0.010 u) wide 3D beveled stone curb chamfer
    leftOuter[i] = { x: p.x - nr.x * (hw + 0.011), y: p.y - nr.y * (hw + 0.011) };
    rightOuter[i] = { x: p.x + nr.x * (hw + 0.011), y: p.y + nr.y * (hw + 0.011) };
  }

  const cLeftShoulder = cleanOffsetRailSwallowtails(leftShoulder, walkPts, false);
  const cRightShoulder = cleanOffsetRailSwallowtails(rightShoulder, walkPts, false);
  const cLeftArris = cleanOffsetRailSwallowtails(leftArris, walkPts, false);
  const cRightArris = cleanOffsetRailSwallowtails(rightArris, walkPts, false);
  const cLeftOuter = cleanOffsetRailSwallowtails(leftOuter, walkPts, false);
  const cRightOuter = cleanOffsetRailSwallowtails(rightOuter, walkPts, false);

  for (let i = 0; i < n; i++) {
    const lp = cLeftShoulder[i];
    const rp = cRightShoulder[i];
    const boost = boostFn(i, sArr[i], walkPts[i].x, walkPts[i].y);
    const vCoord = sArr[i] * 1.45;

    for (let k = 0; k < cols; k++) {
      const lat = LATERAL_T[k];
      const f = (lat + 1.0) * 0.5;
      const vx = lp.x + (rp.x - lp.x) * f;
      const vz = lp.y + (rp.y - lp.y) * f;
      // Crowned profile: +0.044 m at center (lat = 0) -> +0.038 m at inner curb shoulder (lat = ±1)
      const crownY = 0.038 + 0.006 * (1.0 - lat * lat) + boost;
      const vy = terrainElev(vx, vz) + crownY;

      const vIdx = (i * cols + k) * 3;
      deckPos[vIdx] = vx * TILE;
      deckPos[vIdx + 1] = vy;
      deckPos[vIdx + 2] = vz * TILE;

      const uIdx = (i * cols + k) * 2;
      deckUvs[uIdx] = f;
      deckUvs[uIdx + 1] = vCoord;
    }

    if (i < n - 1) {
      const rowA = i * cols;
      const rowB = (i + 1) * cols;
      for (let k = 0; k < cols - 1; k++) {
        const a = rowA + k;
        const b = rowA + k + 1;
        const c = rowB + k;
        const d = rowB + k + 1;
        deckIdx.push(a, b, c, b, d, c);
      }
    }
  }

  // Ensure +Y winding on deck
  if (deckIdx.length >= 3) {
    const i0 = deckIdx[0] * 3;
    const i1 = deckIdx[1] * 3;
    const i2 = deckIdx[2] * 3;
    const ny =
      (deckPos[i1 + 2] - deckPos[i0 + 2]) * (deckPos[i2] - deckPos[i0]) -
      (deckPos[i1] - deckPos[i0]) * (deckPos[i2 + 2] - deckPos[i0 + 2]);
    if (ny < 0) {
      for (let t = 0; t < deckIdx.length; t += 3) {
        const tmp = deckIdx[t + 1];
        deckIdx[t + 1] = deckIdx[t + 2];
        deckIdx[t + 2] = tmp;
      }
    }
  }

  const deckGeo = new THREE.BufferGeometry();
  deckGeo.setAttribute('position', new THREE.BufferAttribute(deckPos, 3));
  deckGeo.setAttribute('uv', new THREE.BufferAttribute(deckUvs, 2));
  deckGeo.setIndex(deckIdx);
  deckGeo.computeVertexNormals();
  const dNorm = deckGeo.attributes.normal;
  if (dNorm) {
    for (let i = 0; i < n; i++) {
      const iPrev = Math.max(0, i - 1);
      const iNext = Math.min(n - 1, i + 1);
      const dsM = Math.max(0.05, (sArr[iNext] - sArr[iPrev]) * TILE);
      const vy0 = deckPos[(iPrev * cols + 2) * 3 + 1];
      const vy1 = deckPos[(iNext * cols + 2) * 3 + 1];
      if (Math.abs(vy1 - vy0) / dsM < 0.025) {
        for (let k = 0; k < cols; k++) {
          dNorm.setXYZ(i * cols + k, 0, 1, 0);
        }
      }
    }
    dNorm.needsUpdate = true;
  }

  // 2) Hard-Split 3D Beveled Stone Curb Chamfers (`3D-Randstein-Fase`, 0.10 m wide dropping +0.042 m -> -0.040 m)
  const cPos = [];
  const cNrm = [];
  const cUvs = [];
  const cIdx = [];
  const maxSegEnd = Math.min(n - 1, Math.max(1, curbMaxIdx));

  for (const side of [-1, 1]) {
    const shRail = side < 0 ? cLeftShoulder : cRightShoulder;
    const arRail = side < 0 ? cLeftArris : cRightArris;
    const ouRail = side < 0 ? cLeftOuter : cRightOuter;

    for (let i = 0; i < maxSegEnd; i++) {
      const sh0 = shRail[i];
      const sh1 = shRail[i + 1];
      const ar0 = arRail[i];
      const ar1 = arRail[i + 1];
      const ou0 = ouRail[i];
      const ou1 = ouRail[i + 1];

      const boost0 = boostFn(i, sArr[i], walkPts[i].x, walkPts[i].y);
      const boost1 = boostFn(i + 1, sArr[i + 1], walkPts[i + 1].x, walkPts[i + 1].y);

      const eSh0 = terrainElev(sh0.x, sh0.y);
      const eSh1 = terrainElev(sh1.x, sh1.y);
      const eOu0 = terrainElev(ou0.x, ou0.y);
      const eOu1 = terrainElev(ou1.x, ou1.y);

      const pSh0 = [sh0.x * TILE, eSh0 + 0.038 + boost0, sh0.y * TILE];
      const pSh1 = [sh1.x * TILE, eSh1 + 0.038 + boost1, sh1.y * TILE];
      const pAr0 = [ar0.x * TILE, eSh0 + 0.042 + boost0, ar0.y * TILE];
      const pAr1 = [ar1.x * TILE, eSh1 + 0.042 + boost1, ar1.y * TILE];
      const pOu0 = [ou0.x * TILE, Math.min(eOu0, eSh0) - 0.04, ou0.y * TILE];
      const pOu1 = [ou1.x * TILE, Math.min(eOu1, eSh1) - 0.04, ou1.y * TILE];

      const avgNx = ((walkNorms[i].x + walkNorms[i + 1].x) * 0.5) * side;
      const avgNy = ((walkNorms[i].y + walkNorms[i + 1].y) * 0.5) * side;
      const nLen = Math.hypot(avgNx, avgNy) || 1;
      const outNx = avgNx / nLen;
      const outNz = avgNy / nLen;

      // 4 cut-stone joints per 256 px tile -> repeat every 1.28 m => ~32 cm dressed curbstones
      const u0 = (sArr[i] * TILE) / 1.28;
      const u1 = (sArr[i + 1] * TILE) / 1.28;

      // Top curb stone crown strip
      pushQuadHardNormalUV(
        cPos,
        cNrm,
        cUvs,
        cIdx,
        pSh0,
        pSh1,
        pAr1,
        pAr0,
        [u0, 0.0],
        [u1, 0.0],
        [u1, 0.06],
        [u0, 0.06],
        [0, 1, 0]
      );

      // 0.10 m wide 3D beveled stone chamfer dropping from +0.042 m down to -0.040 m into soil
      pushQuadHardNormalUV(
        cPos,
        cNrm,
        cUvs,
        cIdx,
        pAr0,
        pAr1,
        pOu1,
        pOu0,
        [u0, 0.06],
        [u1, 0.06],
        [u1, 0.25],
        [u0, 0.25],
        [outNx * 0.634, 0.773, outNz * 0.634]
      );
    }
  }

  let curbGeo = null;
  if (cIdx.length >= 3) {
    curbGeo = new THREE.BufferGeometry();
    curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
    curbGeo.setAttribute('normal', new THREE.Float32BufferAttribute(cNrm, 3));
    curbGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cUvs, 2));
    curbGeo.setIndex(cIdx);
  }

  return { deckGeo, curbGeo };
}

/**
 * Modul 2.1 & 2.2 — 3D Crowned + Beveled Spline House Driveways with `0.42 m` Soft Dirt Skirts (`buildModeled3DEntrances`):
 * - Renders 100% of all 71 `blueprint.buildingAprons` along their curved 9-point `ap.tuckPoints` / `ap.points` resampled to 16 points,
 * - Smoothly flares the street mouth (`ap.mouthFlare = 1.38`),
 * - Extrudes a crowned stone/cobble deck (`+0.044 m` center -> `+0.038 m` shoulder) + hard-split `0.10 m` 3D beveled stone curb chamfer
 *   (`createPath3DCurbMaterial('granite' | 'sandstone')`, `+0.042 m` -> `-0.040 m`) + `0.42 m` Soft Dirt/Grass Edge Skirts,
 * - Places 3D lowered curb cuts at `ap.connectionPoint`, `>= 0.50 m` foundation threshold stoops, and `>= 0.24 u` road-safe front-yard accents!
 */
export function buildModeled3DEntrances(blueprint, splines = [], terrainElevFn, surfaceMaps = {}, disposables = []) {
  const buildingAprons = blueprint?.buildingAprons || [];
  const eg = new THREE.Group();
  eg.name = 'Modeled3DEntrances';
  if (buildingAprons.length === 0) {
    return { group: eg, count: 0, curbCutCount: 0, stoopCount: 0, pillarOrPlanterCount: 0, hedgeCount: 0 };
  }

  const terrainElev =
    typeof terrainElevFn === 'function'
      ? terrainElevFn
      : (x, y) =>
          typeof HeightField.getTerrainBaseElevation === 'function'
            ? HeightField.getTerrainBaseElevation(x, y, blueprint)
            : 0;

  // Index owning building centers (b.wx, b.wy) for exact rear doorway orientation
  const buildingCenterById = new Map();
  for (const b of blueprint?.specialBuildings || []) {
    if (b?.id) buildingCenterById.set(b.id, { wx: b.wx ?? b.cx, wy: b.wy ?? b.cy });
  }
  for (const l of blueprint?.landmarks || []) {
    if (l?.id) buildingCenterById.set(l.id, { wx: l.wx ?? l.cx, wy: l.wy ?? l.cy });
  }
  for (const h of blueprint?.residentialHouses || []) {
    const hid = h?.houseId || h?.id;
    if (hid) buildingCenterById.set(hid, { wx: h.wx ?? h.cx, wy: h.wy ?? h.cy });
  }
  for (const rh of blueprint?.rowHouses || []) {
    const hid = rh?.houseId || rh?.id;
    if (hid) buildingCenterById.set(hid, { wx: rh.wx ?? rh.cx, wy: rh.wy ?? rh.cy });
  }

  const cobbleMaps = surfaceMaps.cobbleMaps ?? safeGetPalworldSurfaceMaps('cobble_flagstone');
  const ashlarMaps = surfaceMaps.ashlarMaps ?? safeGetPalworldSurfaceMaps('stone_ashlar');
  const stuccoMaps = surfaceMaps.stuccoMaps ?? safeGetPalworldSurfaceMaps('stucco_plaster');

  const walkwayTex = createEntranceWalkwayTexture();
  const hdCobbleTex = surfaceMaps.heidelbergCobbleMat ? null : createHeidelbergCobblePlazaTexture();
  disposables.push(walkwayTex);
  if (hdCobbleTex) disposables.push(hdCobbleTex);

  const walkwayMat = new THREE.MeshStandardMaterial({
    map: walkwayTex,
    bumpMap: cobbleMaps?.bumpMap ?? null,
    bumpScale: 0.04,
    roughness: 0.86,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const heidelbergCobbleMat =
    surfaceMaps.heidelbergCobbleMat ||
    new THREE.MeshStandardMaterial({
      map: hdCobbleTex,
      bumpMap: cobbleMaps?.bumpMap ?? null,
      bumpScale: 0.048,
      roughness: 0.87,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
  const granitePathCurbMat = createPath3DCurbMaterial('granite');
  const sandstonePathCurbMat = createPath3DCurbMaterial('sandstone');
  const drivewayDirtSkirtMat = createSoftDirtSkirtMaterial({
    innerHex: '#8d7355',
    outerHex: '#687a48',
  });

  if (!surfaceMaps.heidelbergCobbleMat) disposables.push(heidelbergCobbleMat);
  const warmStoneBevelMat = new THREE.MeshStandardMaterial({
    color: 0xdccbb4,
    map: ashlarMaps?.map ?? null,
    bumpMap: ashlarMaps?.bumpMap ?? null,
    bumpScale: 0.035,
    roughness: 0.78,
    metalness: 0.02,
  });
  const capSphereMat = new THREE.MeshStandardMaterial({
    color: 0xefe3ce,
    bumpMap: stuccoMaps?.bumpMap ?? null,
    bumpScale: 0.02,
    roughness: 0.72,
    metalness: 0.03,
  });
  const terracottaMat = new THREE.MeshStandardMaterial({
    color: 0xc4643f,
    bumpMap: stuccoMaps?.bumpMap ?? null,
    bumpScale: 0.025,
    roughness: 0.82,
    metalness: 0.02,
  });
  const bollardMetalMat = new THREE.MeshStandardMaterial({
    color: 0x374151,
    roughness: 0.45,
    metalness: 0.65,
  });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x3f2d1f, roughness: 0.96 });
  const shrubMat = new THREE.MeshStandardMaterial({ color: 0x3fa34d, roughness: 0.82 });
  const hedgeDarkMat = new THREE.MeshStandardMaterial({ color: 0x2f7d38, roughness: 0.86 });
  const hedgeTopMat = new THREE.MeshStandardMaterial({ color: 0x4db350, roughness: 0.82 });
  const welcomeMatMat = new THREE.MeshStandardMaterial({ color: 0x6b533b, roughness: 0.94 });
  const blossomMats = [
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.65 }),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65 }),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.65 }),
    new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.65 }),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 }),
  ];

  // Shared lightweight 3D prop geometries
  const endStoneGeo = new THREE.CylinderGeometry(0.105, 0.142, 0.095, 4);
  endStoneGeo.rotateY(Math.PI * 0.25);
  const pillarPlinthGeo = new THREE.BoxGeometry(0.42, 0.28, 0.42);
  const pillarShaftGeo = new THREE.BoxGeometry(0.31, 0.60, 0.31);
  const pillarCorniceGeo = new THREE.BoxGeometry(0.40, 0.08, 0.40);
  const pillarSphereGeo = new THREE.SphereGeometry(0.145, 10, 8);
  ensureArchitecturalUVs(pillarPlinthGeo, 1.0, 2.0);
  ensureArchitecturalUVs(pillarShaftGeo, 1.0, 2.0);

  const potBodyGeo = new THREE.CylinderGeometry(0.22, 0.15, 0.42, 10);
  const potRimGeo = new THREE.CylinderGeometry(0.245, 0.235, 0.065, 10);
  const potSoilGeo = new THREE.CylinderGeometry(0.20, 0.20, 0.04, 8);
  const potShrubGeo = new THREE.DodecahedronGeometry(0.21, 1);
  const blossomGeo = new THREE.SphereGeometry(0.056, 6, 6);
  const bollardShaftGeo = new THREE.CylinderGeometry(0.075, 0.088, 0.64, 10);
  const bollardCapGeo = new THREE.SphereGeometry(0.078, 10, 8);

  disposables.push(
    walkwayMat,
    granitePathCurbMat,
    sandstonePathCurbMat,
    drivewayDirtSkirtMat,
    warmStoneBevelMat,
    capSphereMat,
    terracottaMat,
    bollardMetalMat,
    soilMat,
    shrubMat,
    hedgeDarkMat,
    hedgeTopMat,
    welcomeMatMat,
    ...blossomMats,
    endStoneGeo,
    pillarPlinthGeo,
    pillarShaftGeo,
    pillarCorniceGeo,
    pillarSphereGeo,
    potBodyGeo,
    potRimGeo,
    potSoilGeo,
    potShrubGeo,
    blossomGeo,
    bollardShaftGeo,
    bollardCapGeo
  );

  const plazas = blueprint?.plazas || [];
  const oktPoly = blueprint?.oktoberfestPlaza?.polygon || null;
  const railPts = blueprint?.railSpline?._table?.points || [];

  const isInsideAnyPlaza = (wx, wy) => {
    for (let i = 0; i < plazas.length; i++) {
      const pl = plazas[i];
      if ((pl?.surface || pl?.polygon?.surface) === 'subway_bay') continue;
      const poly = pl?.polygon || pl;
      if (poly && pointInPolygon(wx, wy, poly)) return true;
    }
    if (oktPoly && pointInPolygon(wx, wy, oktPoly)) return true;
    return false;
  };

  const isClearOfAllRoadsAndRail = (wx, wy, minRoadClear = 0.24) => {
    for (let i = 0; i < splines.length; i++) {
      const sp = splines[i];
      if (!sp?._table?.points?.length || sp.isStairway) continue;
      const hw = sp.halfWidth ?? 0.34;
      const sw =
        sp.style === 'country'
          ? 0
          : sp.style === 'cobble_street'
            ? Math.max(0.08, sp.sidewalkWidth ?? 0.14)
            : sp.sidewalkWidth ?? 0.16;
      const outerHw = hw + sw;
      const proj = projectPointToPolyline(wx, wy, sp._table.points);
      if (proj.dist <= outerHw + minRoadClear) return false;
    }
    if (railPts.length > 1) {
      const rProj = projectPointToPolyline(wx, wy, railPts);
      if (rProj.dist < 0.38) return false;
    }
    return true;
  };

  let entranceCount = 0;
  let curbCutCount = 0;
  let stoopCount = 0;
  let pillarOrPlanterCount = 0;
  let hedgeCount = 0;

  for (let apIdx = 0; apIdx < buildingAprons.length; apIdx++) {
    const ap = buildingAprons[apIdx];
    if (!ap) continue;

    const rawD = Number(ap.d ?? ap.depth ?? ap.span ?? 0);
    if (rawD > 3.2) continue;

    const fallbackYaw = Number(ap.yaw ?? ap.rotation ?? 0);
    const fUx = Math.sin(fallbackYaw);
    const fUy = Math.cos(fallbackYaw);
    const cx = Number(ap.cx ?? ap.x ?? ap.wx);
    const cy = Number(ap.cy ?? ap.y ?? ap.wy);
    const halfSpanGuess = (rawD > 0 ? rawD : 0.36) * 0.38;

    const doorX = Number.isFinite(Number(ap.doorX))
      ? Number(ap.doorX)
      : Number.isFinite(cx)
        ? cx - fUx * halfSpanGuess
        : NaN;
    const doorY = Number.isFinite(Number(ap.doorY))
      ? Number(ap.doorY)
      : Number.isFinite(cy)
        ? cy - fUy * halfSpanGuess
        : NaN;
    const connArr = Array.isArray(ap.connectionPoint) && ap.connectionPoint.length >= 2 ? ap.connectionPoint : null;
    const roadX = Number.isFinite(Number(connArr?.[0]))
      ? Number(connArr[0])
      : Number.isFinite(Number(ap.roadX ?? ap.frontX))
        ? Number(ap.roadX ?? ap.frontX)
        : Number.isFinite(cx)
          ? cx + fUx * halfSpanGuess
          : NaN;
    const roadY = Number.isFinite(Number(connArr?.[1]))
      ? Number(connArr[1])
      : Number.isFinite(Number(ap.roadY ?? ap.frontY))
        ? Number(ap.roadY ?? ap.frontY)
        : Number.isFinite(cy)
          ? cy + fUy * halfSpanGuess
          : NaN;

    if (!Number.isFinite(doorX) || !Number.isFinite(doorY) || !Number.isFinite(roadX) || !Number.isFinite(roadY)) {
      continue;
    }

    const dx = roadX - doorX;
    const dy = roadY - doorY;
    const rawDoorSpan = Math.hypot(dx, dy);
    if (rawDoorSpan > 3.2) continue;
    if (isInsideAnyPlaza(doorX, doorY)) continue;

    const ux = rawDoorSpan > 1e-4 ? dx / rawDoorSpan : fUx;
    const uy = rawDoorSpan > 1e-4 ? dy / rawDoorSpan : fUy;
    const backX = Number.isFinite(Number(ap.backX))
      ? Number(ap.backX)
      : Number.isFinite(cx) && Number.isFinite(cy) && !ap.tuckPoints
        ? 2 * cx - roadX
        : doorX - ux * 0.22;
    const backY = Number.isFinite(Number(ap.backY))
      ? Number(ap.backY)
      : Number.isFinite(cx) && Number.isFinite(cy) && !ap.tuckPoints
        ? 2 * cy - roadY
        : doorY - uy * 0.22;
    if (isInsideAnyPlaza(backX, backY)) continue;

    const ownerKey = ap.buildingId || String(ap.id || '').replace(/^apron_/, '');
    const ownerCenter = ownerKey ? buildingCenterById.get(ownerKey) : null;

    // Build curved source polyline from ap.tuckPoints (or ap.points extended 0.12u under doorway & 0.05u under street edge)
    let rawPoly = null;
    if (Array.isArray(ap.tuckPoints) && ap.tuckPoints.length >= 2) {
      // Curbless gravel forest road: the stone drive butts flush against the gravel edge (connectionPoint) instead of
      // tucking 0.06u underneath the gravel ribbon, where its flared tip poked through as a white stripe.
      const flushAtGravel = (ap.roadId === 'bav_forest' || ap.surface === 'fine_gravel') && ap.tuckPoints.length >= 3;
      const srcPts = flushAtGravel ? ap.tuckPoints.slice(0, -1) : ap.tuckPoints;
      rawPoly = srcPts.map((pt) => ({
        x: Number(Array.isArray(pt) ? pt[0] : pt.x),
        y: Number(Array.isArray(pt) ? pt[1] : pt.y),
      }));
    } else if (Array.isArray(ap.points) && ap.points.length >= 2) {
      rawPoly = ap.points.map((pt) => ({
        x: Number(Array.isArray(pt) ? pt[0] : pt.x),
        y: Number(Array.isArray(pt) ? pt[1] : pt.y),
      }));
    }

    if (rawPoly && rawPoly.length >= 2) {
      // Ensure index 0 is the house doorway end and index last is the street connection end
      const d0ToRoad = Math.hypot(rawPoly[0].x - roadX, rawPoly[0].y - roadY);
      const dLastToRoad = Math.hypot(rawPoly[rawPoly.length - 1].x - roadX, rawPoly[rawPoly.length - 1].y - roadY);
      if (d0ToRoad < dLastToRoad) {
        rawPoly.reverse();
      }
      // If using untucked ap.points, extend 0.12u back under house doorway and 0.05u under street/sidewalk edge
      if (!Array.isArray(ap.tuckPoints) || ap.tuckPoints.length < 2) {
        const b0 = rawPoly[0];
        const b1 = rawPoly[1];
        const bdx = b0.x - b1.x;
        const bdy = b0.y - b1.y;
        const bLen = Math.hypot(bdx, bdy) || 1;
        rawPoly.unshift({ x: b0.x + (bdx / bLen) * 0.12, y: b0.y + (bdy / bLen) * 0.12 });

        const fLast = rawPoly[rawPoly.length - 1];
        const fPrev = rawPoly[rawPoly.length - 2];
        const fdx = fLast.x - fPrev.x;
        const fdy = fLast.y - fPrev.y;
        const fLen = Math.hypot(fdx, fdy) || 1;
        rawPoly.push({ x: fLast.x + (fdx / fLen) * 0.05, y: fLast.y + (fdy / fLen) * 0.05 });
      }
    } else {
      let rearDirX = -ux;
      let rearDirY = -uy;
      let extraBackDist = 0.12;
      if (ownerCenter && Number.isFinite(ownerCenter.wx) && Number.isFinite(ownerCenter.wy)) {
        const toBx = ownerCenter.wx - backX;
        const toBy = ownerCenter.wy - backY;
        const toBLen = Math.hypot(toBx, toBy);
        if (toBLen > 1e-4 && toBx * -ux + toBy * -uy > 0) {
          rearDirX = toBx / toBLen;
          rearDirY = toBy / toBLen;
          extraBackDist = Math.min(0.14, toBLen * 0.88);
        }
      }
      rawPoly = [
        { x: backX + rearDirX * extraBackDist, y: backY + rearDirY * extraBackDist },
        { x: roadX + ux * 0.06, y: roadY + uy * 0.06 },
      ];
    }

    const resampled = resamplePolylineUniform2D(rawPoly, 16);
    if (!resampled) continue;
    const { pts: walkPts, sArr, totalLength: span } = resampled;
    if (span > 3.2) continue;
    const walkNorms = computePolylineNormals(walkPts);
    const nPts = walkPts.length;

    // Tangents at doorway end (i = 0 -> 1) and street mouth end (i = nPts-2 -> nPts-1)
    const dTx = walkPts[1].x - walkPts[0].x;
    const dTy = walkPts[1].y - walkPts[0].y;
    const dTLen = Math.hypot(dTx, dTy) || 1;
    const doorUx = dTx / dTLen;
    const doorUy = dTy / dTLen;
    const doorYaw = Math.atan2(doorUx, doorUy);

    const sTx = walkPts[nPts - 1].x - walkPts[nPts - 2].x;
    const sTy = walkPts[nPts - 1].y - walkPts[nPts - 2].y;
    const sTLen = Math.hypot(sTx, sTy) || 1;
    const streetUx = sTx / sTLen;
    const streetUy = sTy / sTLen;
    const streetYaw = Math.atan2(streetUx, streetUy);

    const baseHalfW = clamp(Number(ap.w ?? ap.width ?? 0.34) * 0.5, 0.13, 0.28);
    const mouthFlare = clamp(Number.isFinite(Number(ap.mouthFlare)) ? Number(ap.mouthFlare) : 1.38, 1.0, 1.85);
    const halfWFn = (idx) => {
      const distFromStreetRatio = clamp((span - sArr[idx]) / Math.max(1e-5, span), 0, 1);
      return baseHalfW * (1.0 + (mouthFlare - 1.0) * Math.pow(1.0 - smoothstep(0.0, 0.28, distFromStreetRatio), 1.7));
    };

    const kind = String(ap.kind || '').toLowerCase();
    const isResidential = kind === 'residential' || kind === 'rowhouse' || String(ap.id || '').includes('house_');
    const isGrand = kind === 'landmark' || kind === 'special';
    const isBavForestApron = ap.roadId === 'bav_forest' || ap.surface === 'fine_gravel';
    const isHeidelbergCobble =
      ap.surface === 'heidelberg_cobble' ||
      ap.style === 'cobble_court' ||
      ap.region === 'heidelberg' ||
      ownerKey === 'heidelberger_schloss' ||
      ownerKey === 'helmut_huette' ||
      ownerKey === 'christiane';

    const activeWalkMat = isHeidelbergCobble ? heidelbergCobbleMat : walkwayMat;
    const activeCurbMat = isHeidelbergCobble ? sandstonePathCurbMat : granitePathCurbMat;
    const activeBevelMat = isHeidelbergCobble ? sandstonePathCurbMat : warmStoneBevelMat;

    // Gentle hill-chord safety lift on steep convex slopes + seamless mouth blend into bav_forest (+0.0946 m)
    const boostFn = (idx, sVal, px, py) => {
      const distFromStreetRatio = clamp((span - sVal) / Math.max(1e-5, span), 0, 1);
      let boost = 0;
      const localElev = terrainElev(px, py);
      if (localElev > 0.12 && !isHeidelbergCobble) {
        boost += 0.018 * smoothstep(0.05, 0.24, distFromStreetRatio);
      }
      if (isBavForestApron) {
        boost += 0.049 * (1.0 - smoothstep(0.0, 0.22, distFromStreetRatio));
      }
      return boost;
    };

    // Determine last vertex index strictly before street sidewalk/carriageway so proud curb chamfers & dirt skirts
    // stop cleanly right at the street edge!
    let yardEndIdx = nPts - 2;
    for (let i = nPts - 1; i >= 2; i--) {
      if (isClearOfAllRoadsAndRail(walkPts[i].x, walkPts[i].y, -0.005)) {
        yardEndIdx = Math.min(nPts - 1, i + 1);
        break;
      }
    }

    // 1) True 3D Crowned Stone/Cobble Deck + Hard-Split 0.10 m 3D Beveled Stone Curb Chamfer (`3D-Randstein-Fase`)
    const { deckGeo, curbGeo } = build3DCrownedDrivewayGeometries(
      walkPts,
      walkNorms,
      sArr,
      span,
      halfWFn,
      boostFn,
      yardEndIdx,
      terrainElev
    );
    if (deckGeo) {
      const walkMesh = new THREE.Mesh(deckGeo, activeWalkMat);
      walkMesh.receiveShadow = true;
      eg.add(walkMesh);
      disposables.push(deckGeo);
    }
    if (curbGeo) {
      const curbMesh = new THREE.Mesh(curbGeo, activeCurbMat);
      curbMesh.castShadow = true;
      curbMesh.receiveShadow = true;
      eg.add(curbMesh);
      disposables.push(curbGeo);
    }

    // 1b) 0.42 m (0.042 u) Soft Dirt/Grass Edge Skirts along both left & right outer margins (stopping before street!)
    const skirtStopIdx = Math.max(1, Math.min(nPts - 2, yardEndIdx));
    if (skirtStopIdx >= 2) {
      const skirtPts = walkPts.slice(0, skirtStopIdx + 1);
      const skirtNorms = walkNorms.slice(0, skirtStopIdx + 1);
      for (const side of [-1, 1]) {
        const skGeo = buildOffsetSideSkirtGeometry(
          skirtPts,
          skirtNorms,
          side,
          (idx) => halfWFn(idx) + 0.004,
          (idx) => halfWFn(idx) + 0.046,
          0.026,
          0.014,
          2.6,
          blueprint
        );
        if (skGeo) {
          const skMesh = new THREE.Mesh(skGeo, drivewayDirtSkirtMat);
          skMesh.receiveShadow = true;
          eg.add(skMesh);
          disposables.push(skGeo);
        }
      }
    }

    // 2) 3D Lowered Granite/Sandstone Curb Cut (`Bordsteinabsenkung`) at `ap.connectionPoint` (`roadX, roadY`)
    // Curbless gravel forest roads (bav_forest) have no kerb to lower -> the drive simply runs out into the gravel.
    const mouthHalfW = halfWFn(nPts - 1);
    if (!isBavForestApron) {
      const mouthWidthM = mouthHalfW * 2 * TILE;
      const barGeo = new THREE.BoxGeometry(mouthWidthM * 0.88, 0.056, 0.24);
      ensureArchitecturalUVs(barGeo, 1.0, 1.6);
      const barMesh = new THREE.Mesh(barGeo, activeCurbMat);
      const curbCutY = isHeidelbergCobble ? 0.044 : 0.066;
      barMesh.position.set(roadX * TILE, terrainElev(roadX, roadY) + curbCutY, roadY * TILE);
      barMesh.rotation.y = streetYaw;
      barMesh.receiveShadow = true;
      barMesh.castShadow = true;
      eg.add(barMesh);
      disposables.push(barGeo);

      for (const side of [-1, 1]) {
        const ex = roadX + streetUy * side * (mouthHalfW * 0.94 + 0.012);
        const ey = roadY - streetUx * side * (mouthHalfW * 0.94 + 0.012);
        const endStone = new THREE.Mesh(endStoneGeo, activeBevelMat);
        endStone.position.set(ex * TILE, terrainElev(ex, ey) + curbCutY + 0.004, ey * TILE);
        endStone.rotation.y = streetYaw + Math.PI * 0.25;
        endStone.castShadow = true;
        endStone.receiveShadow = true;
        eg.add(endStone);
      }
      curbCutCount++;
    }

    // 3) 3D Modeled Granite/Sandstone Entrance Steps (`Eingangstreppen`) & Solid >= 0.50 m-Deep Stone Foundation Skirt
    // (skipped for house GLBs: they already model a 2-step stoop at the real door, which the driveway now starts under)
    if (!ap.glbDoorStoop) {
      const stoopX = doorX - doorUx * 0.04;
      const stoopY = doorY - doorUy * 0.04;
      const doorTerrainY = terrainElev(stoopX, stoopY);
      const stoopGroup = new THREE.Group();
      stoopGroup.position.set(stoopX * TILE, doorTerrainY, stoopY * TILE);
      stoopGroup.rotation.y = doorYaw;

      const walkWidthM = baseHalfW * 2 * TILE;
      const stoopW = clamp(walkWidthM * 0.94, 1.9, 4.2);

      const halfSwU = (stoopW * 0.5) / TILE;
      const halfSdU = 0.095;
      let minStoopCornerY = doorTerrainY;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const cwx = stoopX + doorUy * sx * halfSwU + doorUx * sz * halfSdU;
          const cwy = stoopY - doorUx * sx * halfSwU + doorUy * sz * halfSdU;
          const ce = terrainElev(cwx, cwy);
          if (ce < minStoopCornerY) minStoopCornerY = ce;
        }
      }
      const foundationDepthM = Math.max(0.54, doorTerrainY - minStoopCornerY + 0.52); // strictly >= 0.50 m deep everywhere!
      const foundationGeo = new THREE.BoxGeometry(stoopW + 0.04, foundationDepthM, 1.62);
      ensureArchitecturalUVs(foundationGeo, 1.0, 2.0);
      const foundationSkirt = new THREE.Mesh(foundationGeo, activeCurbMat);
      foundationSkirt.position.set(0, 0.04 - foundationDepthM * 0.5, -0.14);
      foundationSkirt.castShadow = true;
      foundationSkirt.receiveShadow = true;
      stoopGroup.add(foundationSkirt);
      disposables.push(foundationGeo);

      // Step 1: lower granite/sandstone step resting seamlessly atop the foundation skirt & crowned walkway
      const step1BaseGeo = new THREE.BoxGeometry(stoopW, 0.24, 1.36);
      const step1TreadGeo = new THREE.BoxGeometry(stoopW + 0.08, 0.038, 1.42);
      ensureArchitecturalUVs(step1BaseGeo, 1.0, 2.0);
      const step1Base = new THREE.Mesh(step1BaseGeo, activeCurbMat);
      step1Base.position.set(0, 0.01, -0.02);
      step1Base.castShadow = true;
      step1Base.receiveShadow = true;
      const step1Tread = new THREE.Mesh(step1TreadGeo, activeBevelMat);
      step1Tread.position.set(0, 0.132, -0.02);
      step1Tread.castShadow = true;
      step1Tread.receiveShadow = true;
      stoopGroup.add(step1Base, step1Tread);
      disposables.push(step1BaseGeo, step1TreadGeo);

      // Step 2: upper threshold landing reaching back into doorway wall
      const step2W = stoopW * 0.86;
      const step2BaseGeo = new THREE.BoxGeometry(step2W, 0.22, 1.06);
      const step2TreadGeo = new THREE.BoxGeometry(step2W + 0.07, 0.038, 1.12);
      ensureArchitecturalUVs(step2BaseGeo, 1.0, 2.0);
      const step2Base = new THREE.Mesh(step2BaseGeo, activeCurbMat);
      step2Base.position.set(0, 0.085, -0.18);
      step2Base.castShadow = true;
      step2Base.receiveShadow = true;
      const step2Tread = new THREE.Mesh(step2TreadGeo, activeBevelMat);
      step2Tread.position.set(0, 0.204, -0.18);
      step2Tread.castShadow = true;
      step2Tread.receiveShadow = true;
      stoopGroup.add(step2Base, step2Tread);
      disposables.push(step2BaseGeo, step2TreadGeo);

      let topLandingY = 0.223;
      let matZ = -0.18;
      if (isGrand) {
        const step3W = stoopW * 0.74;
        const step3BaseGeo = new THREE.BoxGeometry(step3W, 0.20, 0.78);
        const step3TreadGeo = new THREE.BoxGeometry(step3W + 0.06, 0.036, 0.84);
        ensureArchitecturalUVs(step3BaseGeo, 1.0, 2.0);
        const step3Base = new THREE.Mesh(step3BaseGeo, activeCurbMat);
        step3Base.position.set(0, 0.165, -0.32);
        step3Base.castShadow = true;
        step3Base.receiveShadow = true;
        const step3Tread = new THREE.Mesh(step3TreadGeo, activeBevelMat);
        step3Tread.position.set(0, 0.272, -0.32);
        step3Tread.castShadow = true;
        step3Tread.receiveShadow = true;
        stoopGroup.add(step3Base, step3Tread);
        disposables.push(step3BaseGeo, step3TreadGeo);
        topLandingY = 0.29;
        matZ = -0.28;
      }

      const matGeo = new THREE.BoxGeometry(Math.min(1.3, stoopW * 0.45), 0.022, 0.38);
      const welcomeMat = new THREE.Mesh(matGeo, welcomeMatMat);
      welcomeMat.position.set(0, topLandingY + 0.011, matZ);
      welcomeMat.receiveShadow = true;
      stoopGroup.add(welcomeMat);
      disposables.push(matGeo);

      eg.add(stoopGroup);
      stoopCount++;
    }

    // 4) Front-Yard Accents (Gate Pillars, Planters, Bollards & Low Boxwood Hedges) strictly >= 0.24u back from ALL roads/sidewalks!
    const minAccentRoadClear = Math.max(0.24, Number(ap.accentOffsetFromRoad) || 0.24);
    const wantPillars = Boolean(ap.hasGatePillars);
    const wantPlanters = Boolean(ap.hasPlanters) || (!wantPillars && !ap.hasBollards && (isResidential || isGrand));
    const wantBollards = Boolean(ap.hasBollards);
    const wantFrontHedge = Boolean(ap.hasFrontHedge) || (isResidential && span >= 0.48);

    if (span >= 0.42 && (wantPillars || wantPlanters || wantBollards || wantFrontHedge)) {
      let chosenIdx = -1;
      for (const candIdx of [4, 3, 5, 2]) {
        if (candIdx >= nPts - 3) continue;
        const cp = walkPts[candIdx];
        const cn = walkNorms[candIdx];
        const fOff = halfWFn(candIdx) + 0.068;
        if (
          isClearOfAllRoadsAndRail(cp.x - cn.x * fOff, cp.y - cn.y * fOff, minAccentRoadClear) &&
          isClearOfAllRoadsAndRail(cp.x + cn.x * fOff, cp.y + cn.y * fOff, minAccentRoadClear)
        ) {
          chosenIdx = candIdx;
          break;
        }
      }

      if (chosenIdx >= 2) {
        const cp = walkPts[chosenIdx];
        const cn = walkNorms[chosenIdx];
        const cNext = walkPts[Math.min(nPts - 1, chosenIdx + 1)];
        const cPrev = walkPts[Math.max(0, chosenIdx - 1)];
        const aTx = cNext.x - cPrev.x;
        const aTy = cNext.y - cPrev.y;
        const aTLen = Math.hypot(aTx, aTy) || 1;
        const accentYaw = Math.atan2(aTx / aTLen, aTy / aTLen);
        const flankOff = halfWFn(chosenIdx) + 0.068;

        for (const side of [-1, 1]) {
          // Local +X along (aTy, -aTx) corresponds to -cn when cn = (-aTy, aTx)
          const fx = cp.x + cn.x * side * flankOff;
          const fy = cp.y + cn.y * side * flankOff;

          if (
            (wantPillars || wantPlanters || wantBollards) &&
            isClearOfAllRoadsAndRail(fx, fy, minAccentRoadClear)
          ) {
            const baseY = terrainElev(fx, fy);
            const propG = new THREE.Group();
            propG.position.set(fx * TILE, baseY, fy * TILE);
            propG.rotation.y = accentYaw;

            if (wantPillars) {
              const pPlinth = new THREE.Mesh(pillarPlinthGeo, activeCurbMat);
              pPlinth.position.y = 0.08;
              pPlinth.castShadow = true;
              pPlinth.receiveShadow = true;

              const pShaft = new THREE.Mesh(pillarShaftGeo, activeCurbMat);
              pShaft.position.y = 0.50;
              pShaft.castShadow = true;
              pShaft.receiveShadow = true;

              const pCornice = new THREE.Mesh(pillarCorniceGeo, activeBevelMat);
              pCornice.position.y = 0.84;
              pCornice.castShadow = true;

              const pSphere = new THREE.Mesh(pillarSphereGeo, capSphereMat);
              pSphere.position.y = 1.01;
              pSphere.castShadow = true;

              propG.add(pPlinth, pShaft, pCornice, pSphere);
            } else if (wantBollards) {
              const bShaft = new THREE.Mesh(bollardShaftGeo, bollardMetalMat);
              bShaft.position.y = 0.28;
              bShaft.castShadow = true;
              bShaft.receiveShadow = true;
              const bCap = new THREE.Mesh(bollardCapGeo, capSphereMat);
              bCap.position.y = 0.61;
              bCap.castShadow = true;
              propG.add(bShaft, bCap);
            } else {
              const pot = new THREE.Mesh(potBodyGeo, terracottaMat);
              pot.position.y = 0.19;
              pot.castShadow = true;
              pot.receiveShadow = true;

              const rim = new THREE.Mesh(potRimGeo, terracottaMat);
              rim.position.y = 0.39;
              rim.castShadow = true;

              const soil = new THREE.Mesh(potSoilGeo, soilMat);
              soil.position.y = 0.41;

              const shrub = new THREE.Mesh(potShrubGeo, shrubMat);
              shrub.position.y = 0.53;
              shrub.scale.set(1.06, 0.86, 1.06);
              shrub.castShadow = true;

              propG.add(pot, rim, soil, shrub);
              for (let b = 0; b < 3; b++) {
                const ang = (b / 3) * Math.PI * 2 + apIdx * 0.7;
                const bl = new THREE.Mesh(
                  blossomGeo,
                  blossomMats[(apIdx + b + (side > 0 ? 1 : 0)) % blossomMats.length]
                );
                bl.position.set(Math.cos(ang) * 0.11, 0.65, Math.sin(ang) * 0.11);
                propG.add(bl);
              }
            }

            eg.add(propG);
            pillarOrPlanterCount++;
          }

          // Low 3D boxwood front-yard hedge strips (`Vorgarten-Hecken`) strictly >= 0.24u clear of ALL roads/sidewalks
          if (wantFrontHedge) {
            const hOff0 = flankOff + 0.052;
            const hOff1 = flankOff + 0.225;
            const hx0 = cp.x + cn.x * side * hOff0;
            const hy0 = cp.y + cn.y * side * hOff0;
            const hx1 = cp.x + cn.x * side * hOff1;
            const hy1 = cp.y + cn.y * side * hOff1;
            const hmx = (hx0 + hx1) * 0.5;
            const hmy = (hy0 + hy1) * 0.5;

            if (
              isClearOfAllRoadsAndRail(hx0, hy0, minAccentRoadClear) &&
              isClearOfAllRoadsAndRail(hmx, hmy, minAccentRoadClear) &&
              isClearOfAllRoadsAndRail(hx1, hy1, minAccentRoadClear)
            ) {
              const e0 = terrainElev(hx0, hy0);
              const e1 = terrainElev(hx1, hy1);
              const hedgeLenM = Math.max(0.8, (hOff1 - hOff0) * TILE);

              const hg = new THREE.Group();
              hg.position.set(hmx * TILE, (e0 + e1) * 0.5, hmy * TILE);
              hg.rotation.y = accentYaw;
              hg.rotation.z = side < 0 ? Math.atan2(e1 - e0, hedgeLenM) : Math.atan2(e0 - e1, hedgeLenM);

              const hBaseGeo = new THREE.BoxGeometry(hedgeLenM, 0.36, 0.30);
              const hCrownGeo = new THREE.BoxGeometry(hedgeLenM * 0.94, 0.10, 0.24);
              const hBase = new THREE.Mesh(hBaseGeo, hedgeDarkMat);
              hBase.position.y = 0.14;
              hBase.castShadow = true;
              hBase.receiveShadow = true;
              const hCrown = new THREE.Mesh(hCrownGeo, hedgeTopMat);
              hCrown.position.y = 0.34;
              hCrown.castShadow = true;
              hg.add(hBase, hCrown);
              eg.add(hg);
              disposables.push(hBaseGeo, hCrownGeo);
              hedgeCount++;
            }
          }
        }
      }
    }

    entranceCount++;
  }

  return {
    group: eg,
    count: entranceCount,
    curbCutCount,
    stoopCount,
    pillarOrPlanterCount,
    hedgeCount,
  };
}

/**
 * Helper to append an oriented 3D hexahedron / prism (8 corners: bottom bl0,br0,fr0,fl0 and top bl1,br1,fr1,fl1)
 * with dedicated hard-split outward face normals and world-scale architectural UVs.
 */
function pushOrientedStonePrismUV(pos, nrm, uvs, idx, bl0, br0, fr0, fl0, bl1, br1, fr1, fl1, fwdVec, rightVec, uvScaleM = 1.8) {
  const inv = 1.0 / Math.max(0.3, uvScaleM);
  const wM = Math.hypot(br1[0] - bl1[0], br1[2] - bl1[2]);
  const dM = Math.hypot(fl1[0] - bl1[0], fl1[2] - bl1[2]);
  const hFrontM = Math.max(0.05, ((fl1[1] + fr1[1]) - (fl0[1] + fr0[1])) * 0.5);
  const hBackM = Math.max(0.05, ((bl1[1] + br1[1]) - (bl0[1] + br0[1])) * 0.5);

  const fx = fwdVec[0];
  const fz = fwdVec[2];
  const rx = rightVec[0];
  const rz = rightVec[2];

  // Top tread (+Y)
  pushQuadHardNormalUV(
    pos,
    nrm,
    uvs,
    idx,
    bl1,
    br1,
    fr1,
    fl1,
    [0, 0],
    [wM * inv, 0],
    [wM * inv, dM * inv],
    [0, dM * inv],
    [0, 1, 0]
  );
  // Front riser (facing downhill = -fwdVec)
  pushQuadHardNormalUV(
    pos,
    nrm,
    uvs,
    idx,
    fl0,
    fr0,
    fr1,
    fl1,
    [0, 0],
    [wM * inv, 0],
    [wM * inv, hFrontM * inv],
    [0, hFrontM * inv],
    [-fx, 0, -fz]
  );
  // Back masonry face (facing uphill = +fwdVec)
  pushQuadHardNormalUV(
    pos,
    nrm,
    uvs,
    idx,
    br0,
    bl0,
    bl1,
    br1,
    [0, 0],
    [wM * inv, 0],
    [wM * inv, hBackM * inv],
    [0, hBackM * inv],
    [fx, 0, fz]
  );
  // Right flank (+rightVec)
  pushQuadHardNormalUV(
    pos,
    nrm,
    uvs,
    idx,
    fr0,
    br0,
    br1,
    fr1,
    [0, 0],
    [dM * inv, 0],
    [dM * inv, hFrontM * inv],
    [0, hFrontM * inv],
    [rx, 0, rz]
  );
  // Left flank (-rightVec)
  pushQuadHardNormalUV(
    pos,
    nrm,
    uvs,
    idx,
    bl0,
    fl0,
    fl1,
    bl1,
    [0, 0],
    [dM * inv, 0],
    [dM * inv, hFrontM * inv],
    [0, hFrontM * inv],
    [-rx, 0, -rz]
  );
}

/**
 * Modul 4.2 — Modeled 3D Stone Staircases (`buildStairways3D` for `blueprint.stairways3D`):
 * - `stair_schloss_heidelberg` & `stair_polarlicht_helmut` (`sandstone_grand`): individual 3D Neckar-sandstone steps
 *   with `0.03 m` nosing overhang, `-0.65 m` hillside masonry foundation, dead-level `Zwischenpodeste` landings (`-0.75 m` skirt),
 *   stepped/sloped `~0.55 m` 3D sandstone cheek balustrades (`Steinbrüstungen`, `-0.80 m` foundation) + dressed sandstone coping
 *   + sculpted stone newel piers & finials at bottom portal, landing corners, and top plaza arrival!
 * - `stair_olympiaberg_pergola` (`granite_park`): individual 3D dressed-granite steps, warm flagstone landing,
 *   `0.14 m` proud 3D granite cheek curb stringers (`-0.55 m` foundation) + `0.42 m` Soft Dirt/Grass Edge Skirts!
 */
export function buildStairways3D(blueprint, terrainElevFn, surfaceMaps = {}, disposables = []) {
  const stairways = blueprint?.stairways3D || [];
  const sg = new THREE.Group();
  sg.name = 'ModeledStairways3D';
  if (stairways.length === 0) {
    return { group: sg, stairwayCount: 0, totalStepCount: 0, landingCount: 0, newelCount: 0 };
  }

  const terrainElev =
    typeof terrainElevFn === 'function'
      ? terrainElevFn
      : (x, y) =>
          typeof HeightField.getTerrainBaseElevation === 'function'
            ? HeightField.getTerrainBaseElevation(x, y, blueprint)
            : 0;

  const sandstoneAshlarMat = createSandstoneBastionMaterial();
  const sandstoneDressedMat = createPath3DCurbMaterial('sandstone');
  const graniteDressedMat = createPath3DCurbMaterial('granite');
  const parkSkirtMat = createSoftDirtSkirtMaterial({
    innerHex: '#8d7355',
    outerHex: '#687a48',
  });

  const cobbleMaps = surfaceMaps.cobbleMaps ?? safeGetPalworldSurfaceMaps('cobble_flagstone');
  const parkLandingMat =
    surfaceMaps.plazaMat ||
    new THREE.MeshStandardMaterial({
      color: 0xe6dccb,
      map: cobbleMaps?.map ?? null,
      bumpMap: cobbleMaps?.bumpMap ?? null,
      bumpScale: 0.04,
      roughness: 0.85,
      metalness: 0.02,
    });
  if (!surfaceMaps.plazaMat) disposables.push(parkLandingMat);

  const newelPlinthGeo = new THREE.BoxGeometry(0.56, 1.45, 0.56);
  const newelShaftGeo = new THREE.BoxGeometry(0.46, 0.72, 0.46);
  const newelCapGeo = new THREE.BoxGeometry(0.56, 0.10, 0.56);
  const newelFinialGeo = new THREE.SphereGeometry(0.155, 10, 8);
  ensureArchitecturalUVs(newelPlinthGeo, 1.0, 1.8);
  ensureArchitecturalUVs(newelShaftGeo, 1.0, 1.6);
  ensureArchitecturalUVs(newelCapGeo, 1.0, 1.6);

  disposables.push(
    sandstoneAshlarMat,
    sandstoneDressedMat,
    graniteDressedMat,
    parkSkirtMat,
    newelPlinthGeo,
    newelShaftGeo,
    newelCapGeo,
    newelFinialGeo
  );

  let stairwayCount = 0;
  let totalStepCount = 0;
  let landingCount = 0;
  let newelCount = 0;

  for (const st of stairways) {
    if (!st) continue;
    const ctrl =
      Array.isArray(st.controlPoints) && st.controlPoints.length >= 2
        ? st.controlPoints
        : Array.isArray(st.points) && st.points.length >= 2
          ? st.points.map((p) => [p.x ?? p[0], p.y ?? p[1]])
          : null;
    if (!ctrl) continue;

    const stTable = buildArcLengthTable(ctrl, { closed: false, samplesPerSeg: 18 });
    const L = stTable.totalLength;
    if (L <= 0.08) continue;

    const isSandstoneGrand = st.style === 'sandstone_grand' || st.region === 'heidelberg' || Boolean(st.hasBalustrade);
    const stepBodyMat = isSandstoneGrand ? sandstoneAshlarMat : graniteDressedMat;
    const stepTreadMat = isSandstoneGrand ? sandstoneDressedMat : graniteDressedMat;
    const landingTopMat = isSandstoneGrand ? sandstoneDressedMat : parkLandingMat;
    const cheekWallMat = isSandstoneGrand ? sandstoneAshlarMat : graniteDressedMat;
    const cheekCapMat = isSandstoneGrand ? sandstoneDressedMat : graniteDressedMat;

    const fullW = Number(st.width) || 0.36;
    const halfW = fullW * 0.5;
    const cheekW = Number(st.cheekWidth) || (st.hasBalustrade ? 0.044 : 0.032);
    const innerHalfW = Math.max(0.06, halfW - cheekW);

    // Keep olympia_path lakeside walkway (t in [0, 0.10]) unobstructed with a flush threshold apron before step 1
    const isParkPathBranch = Boolean(st.pathId === 'olympia_path' || (!st.hasBalustrade && st.style === 'granite_park'));
    const tFlightMin = isParkPathBranch ? 0.10 : 0.0;

    const sampleAtT = (t) => {
      const sm = sampleByArcLength(stTable, clamp(t, 0, 1) * L);
      const cElev = terrainElev(sm.x, sm.y);
      const lInElev = terrainElev(sm.x - sm.nx * innerHalfW * 0.82, sm.y - sm.ny * innerHalfW * 0.82);
      const rInElev = terrainElev(sm.x + sm.nx * innerHalfW * 0.82, sm.y + sm.ny * innerHalfW * 0.82);
      const lOutElev = terrainElev(sm.x - sm.nx * halfW, sm.y - sm.ny * halfW);
      const rOutElev = terrainElev(sm.x + sm.nx * halfW, sm.y + sm.ny * halfW);
      return {
        ...sm,
        cElev,
        treadTerrMax: Math.max(cElev, (cElev + lInElev) * 0.5, rInElev),
        flankLeftTerr: Math.max(lInElev, lOutElev),
        flankRightTerr: Math.max(rInElev, rOutElev),
        minTerr: Math.min(cElev, lOutElev, rOutElev),
      };
    };

    const startSm = sampleAtT(tFlightMin);
    const endSm = sampleAtT(1.0);
    const bottomY = startSm.cElev + (isSandstoneGrand ? 0.068 : 0.056);
    // Land top step cleanly flush onto SCHLOSS_PLAZA (+3.202 m), HELMUT_PLAZA (+1.902 m), or Pergola plateau (+2.075 m)
    const topY = endSm.cElev + (isSandstoneGrand ? 0.058 : 0.058);

    const rawLandings = Array.isArray(st.landings)
      ? st.landings
          .map((ld) => ({
            tStart: clamp(Number(ld.tStart), tFlightMin + 0.08, 0.90),
            tEnd: clamp(Number(ld.tEnd), tFlightMin + 0.12, 0.94),
          }))
          .filter((ld) => ld.tEnd - ld.tStart >= 0.03)
          .sort((a, b) => a.tStart - b.tStart)
      : [];

    // Compute monotonic intermediate landing elevations sitting proudly above hillside terrain
    const landings = [];
    let prevElev = bottomY;
    for (let m = 0; m < rawLandings.length; m++) {
      const ld = rawLandings[m];
      let ldMaxTerr = 0;
      for (let q = 0; q <= 5; q++) {
        const tq = ld.tStart + ((ld.tEnd - ld.tStart) * q) / 5;
        ldMaxTerr = Math.max(ldMaxTerr, sampleAtT(tq).treadTerrMax);
      }
      const frac = ((ld.tStart + ld.tEnd) * 0.5 - tFlightMin) / Math.max(0.05, 1.0 - tFlightMin);
      const linTarget = bottomY + (topY - bottomY) * frac;
      const maxAllowed = topY - (rawLandings.length - m) * 0.24;
      const chosenElev = clamp(Math.max(prevElev + 0.22, linTarget, ldMaxTerr + 0.068), prevElev + 0.18, Math.max(prevElev + 0.18, maxAllowed));
      landings.push({ ...ld, elev: chosenElev });
      prevElev = chosenElev;
    }

    // Build contiguous flight & landing segments partitioning [tFlightMin, 1.0]
    const segments = [];
    let cursorT = tFlightMin;
    let cursorY = bottomY;
    for (let m = 0; m < landings.length; m++) {
      const ld = landings[m];
      if (ld.tStart - cursorT > 0.02) {
        segments.push({ kind: 'flight', t0: cursorT, t1: ld.tStart, y0: cursorY, y1: ld.elev });
      }
      segments.push({ kind: 'landing', t0: ld.tStart, t1: ld.tEnd, y0: ld.elev, y1: ld.elev });
      cursorT = ld.tEnd;
      cursorY = ld.elev;
    }
    if (1.0 - cursorT > 0.02) {
      segments.push({ kind: 'flight', t0: cursorT, t1: 1.0, y0: cursorY, y1: topY });
    }

    const bodyPos = [];
    const bodyNrm = [];
    const bodyUvs = [];
    const bodyIdx = [];

    const treadPos = [];
    const treadNrm = [];
    const treadUvs = [];
    const treadIdx = [];

    const landPos = [];
    const landNrm = [];
    const landUvs = [];
    const landIdx = [];

    // Optional flush threshold pad for park path connection [0.02 .. tFlightMin]
    if (isParkPathBranch && tFlightMin > 0.03) {
      const sA = sampleAtT(0.025);
      const sB = sampleAtT(tFlightMin + 0.006);
      const botPadY = Math.min(sA.minTerr, sB.minTerr, bottomY) - 0.55;
      const thw = innerHalfW + 0.004;
      const bl1 = [(sB.x - sB.nx * thw) * TILE, bottomY, (sB.y - sB.ny * thw) * TILE];
      const br1 = [(sB.x + sB.nx * thw) * TILE, bottomY, (sB.y + sB.ny * thw) * TILE];
      const fr1 = [(sA.x + sA.nx * thw) * TILE, bottomY, (sA.y + sA.ny * thw) * TILE];
      const fl1 = [(sA.x - sA.nx * thw) * TILE, bottomY, (sA.y - sA.ny * thw) * TILE];
      const bl0 = [bl1[0], botPadY, bl1[2]];
      const br0 = [br1[0], botPadY, br1[2]];
      const fr0 = [fr1[0], botPadY, fr1[2]];
      const fl0 = [fl1[0], botPadY, fl1[2]];
      pushOrientedStonePrismUV(landPos, landNrm, landUvs, landIdx, bl0, br0, fr0, fl0, bl1, br1, fr1, fl1, [sA.tx, 0, sA.ty], [sA.nx, 0, sA.ny], 1.8);
    }

    // Track continuous tread-line elevation samples (t, y) for smooth cheek balustrades & curbs
    const profileSamples = [];
    const newelAnchors = [{ t: tFlightMin, elev: bottomY }];

    for (const seg of segments) {
      if (seg.kind === 'landing') {
        landingCount++;
        const subSteps = Math.max(3, Math.ceil(((seg.t1 - seg.t0) * L) / 0.06));
        for (let s = 0; s < subSteps; s++) {
          const ta = seg.t0 + ((seg.t1 - seg.t0) * s) / subSteps;
          const tb = seg.t0 + ((seg.t1 - seg.t0) * (s + 1)) / subSteps;
          const smA = sampleAtT(ta);
          const smB = sampleAtT(tb + 0.004); // slight 4 cm tuck under next flight riser
          const yTop = seg.y0;
          const yBot = Math.min(yTop, smA.minTerr, smB.minTerr) - 0.76; // -0.75 m deep masonry foundation skirt!
          const lhw = innerHalfW + 0.005;

          const bl1 = [(smB.x - smB.nx * lhw) * TILE, yTop, (smB.y - smB.ny * lhw) * TILE];
          const br1 = [(smB.x + smB.nx * lhw) * TILE, yTop, (smB.y + smB.ny * lhw) * TILE];
          const fr1 = [(smA.x + smA.nx * lhw) * TILE, yTop, (smA.y + smA.ny * lhw) * TILE];
          const fl1 = [(smA.x - smA.nx * lhw) * TILE, yTop, (smA.y - smA.ny * lhw) * TILE];

          const bl0 = [bl1[0], yBot, bl1[2]];
          const br0 = [br1[0], yBot, br1[2]];
          const fr0 = [fr1[0], yBot, fr1[2]];
          const fl0 = [fl1[0], yBot, fl1[2]];

          // Masonry foundation body
          pushOrientedStonePrismUV(
            bodyPos,
            bodyNrm,
            bodyUvs,
            bodyIdx,
            bl0,
            br0,
            fr0,
            fl0,
            [bl1[0], yTop - 0.045, bl1[2]],
            [br1[0], yTop - 0.045, br1[2]],
            [fr1[0], yTop - 0.045, fr1[2]],
            [fl1[0], yTop - 0.045, fl1[2]],
            [smA.tx, 0, smA.ty],
            [smA.nx, 0, smA.ny],
            2.0
          );
          // Dressed stone landing top slab with slight front nosing
          const nosU = s === 0 ? 0.003 : 0;
          const nFr1 = [(smA.x - smA.tx * nosU + smA.nx * lhw) * TILE, yTop, (smA.y - smA.ty * nosU + smA.ny * lhw) * TILE];
          const nFl1 = [(smA.x - smA.tx * nosU - smA.nx * lhw) * TILE, yTop, (smA.y - smA.ty * nosU - smA.ny * lhw) * TILE];
          pushOrientedStonePrismUV(
            landPos,
            landNrm,
            landUvs,
            landIdx,
            [bl1[0], yTop - 0.046, bl1[2]],
            [br1[0], yTop - 0.046, br1[2]],
            [nFr1[0], yTop - 0.046, nFr1[2]],
            [nFl1[0], yTop - 0.046, nFl1[2]],
            bl1,
            br1,
            nFr1,
            nFl1,
            [smA.tx, 0, smA.ty],
            [smA.nx, 0, smA.ny],
            1.8
          );
          profileSamples.push({ t: ta, y: yTop });
        }
        profileSamples.push({ t: seg.t1, y: seg.y1 });
        newelAnchors.push({ t: seg.t0, elev: seg.y0 }, { t: seg.t1, elev: seg.y1 });
      } else {
        // Stepped flight: individual 3D stone step blocks (riser ~0.14–0.17 m)
        const rise = Math.max(0.14, seg.y1 - seg.y0);
        const runM = (seg.t1 - seg.t0) * L * TILE;
        const maxStepsByTread = Math.max(2, Math.floor(runM / 0.28));
        const nSteps = clamp(Math.round(rise / 0.155), 2, maxStepsByTread);

        // Precompute monotonic step tread elevations proud above hillside terrain
        const stepElevs = new Float64Array(nSteps);
        for (let k = 0; k < nSteps; k++) {
          const u = (k + 1) / nSteps;
          const tMid = seg.t0 + (seg.t1 - seg.t0) * ((k + 0.5) / nSteps);
          const smMid = sampleAtT(tMid);
          const linY = seg.y0 + (seg.y1 - seg.y0) * u;
          stepElevs[k] = Math.min(seg.y1, Math.max(linY, Math.min(seg.y1 - (nSteps - 1 - k) * 0.035, smMid.treadTerrMax + 0.062)));
        }
        for (let k = 1; k < nSteps; k++) {
          if (stepElevs[k] < stepElevs[k - 1] + 0.025) {
            stepElevs[k] = Math.min(seg.y1, stepElevs[k - 1] + 0.025);
          }
        }
        stepElevs[nSteps - 1] = seg.y1;

        for (let k = 0; k < nSteps; k++) {
          const ta = seg.t0 + ((seg.t1 - seg.t0) * k) / nSteps;
          const tb = seg.t0 + ((seg.t1 - seg.t0) * (k + 1)) / nSteps;
          // Overlap back of step 3.5 cm under next riser so zero seam ever shows
          const tbOverlap = Math.min(1.0, tb + 0.0035);
          const smA = sampleAtT(ta);
          const smB = sampleAtT(tbOverlap);

          const stepTopY = stepElevs[k];
          const treadThickM = 0.044;
          const nosingU = 0.003; // 0.03 m dressed stone nosing overhang!
          // Solid masonry under-carriage plunging -0.65 m into hillside below both tread and terrain!
          const stepBotY = Math.min(stepTopY, smA.minTerr, smB.minTerr) - 0.68;
          const shw = innerHalfW + 0.004;

          // 1) Riser & deep stone masonry under-carriage block
          const bBl1 = [(smB.x - smB.nx * shw) * TILE, stepTopY - treadThickM, (smB.y - smB.ny * shw) * TILE];
          const bBr1 = [(smB.x + smB.nx * shw) * TILE, stepTopY - treadThickM, (smB.y + smB.ny * shw) * TILE];
          const bFr1 = [(smA.x + smA.nx * shw) * TILE, stepTopY - treadThickM, (smA.y + smA.ny * shw) * TILE];
          const bFl1 = [(smA.x - smA.nx * shw) * TILE, stepTopY - treadThickM, (smA.y - smA.ny * shw) * TILE];
          const bBl0 = [bBl1[0], stepBotY, bBl1[2]];
          const bBr0 = [bBr1[0], stepBotY, bBr1[2]];
          const bFr0 = [bFr1[0], stepBotY, bFr1[2]];
          const bFl0 = [bFl1[0], stepBotY, bFl1[2]];

          pushOrientedStonePrismUV(
            bodyPos,
            bodyNrm,
            bodyUvs,
            bodyIdx,
            bBl0,
            bBr0,
            bFr0,
            bFl0,
            bBl1,
            bBr1,
            bFr1,
            bFl1,
            [smA.tx, 0, smA.ty],
            [smA.nx, 0, smA.ny],
            1.8
          );

          // 2) Dressed stone step tread slab with +0.03 m nosing overhang
          const nAx = smA.x - smA.tx * nosingU;
          const nAy = smA.y - smA.ty * nosingU;
          const tBl1 = [(smB.x - smB.nx * shw) * TILE, stepTopY, (smB.y - smB.ny * shw) * TILE];
          const tBr1 = [(smB.x + smB.nx * shw) * TILE, stepTopY, (smB.y + smB.ny * shw) * TILE];
          const tFr1 = [(nAx + smA.nx * shw) * TILE, stepTopY, (nAy + smA.ny * shw) * TILE];
          const tFl1 = [(nAx - smA.nx * shw) * TILE, stepTopY, (nAy - smA.ny * shw) * TILE];
          const tBl0 = [tBl1[0], stepTopY - treadThickM - 0.002, tBl1[2]];
          const tBr0 = [tBr1[0], stepTopY - treadThickM - 0.002, tBr1[2]];
          const tFr0 = [tFr1[0], stepTopY - treadThickM - 0.002, tFr1[2]];
          const tFl0 = [tFl1[0], stepTopY - treadThickM - 0.002, tFl1[2]];

          pushOrientedStonePrismUV(
            treadPos,
            treadNrm,
            treadUvs,
            treadIdx,
            tBl0,
            tBr0,
            tFr0,
            tFl0,
            tBl1,
            tBr1,
            tFr1,
            tFl1,
            [smA.tx, 0, smA.ty],
            [smA.nx, 0, smA.ny],
            1.5
          );

          profileSamples.push({ t: ta, y: k === 0 ? seg.y0 : stepElevs[k - 1] });
          totalStepCount++;
        }
        profileSamples.push({ t: seg.t1, y: seg.y1 });
      }
    }
    newelAnchors.push({ t: 1.0, elev: topY });

    const addBuiltGeo = (pArr, nArr, uArr, iArr, mat) => {
      if (iArr.length < 3) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pArr, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nArr, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uArr, 2));
      g.setIndex(iArr);
      const m = new THREE.Mesh(g, mat);
      m.castShadow = true;
      m.receiveShadow = true;
      sg.add(m);
      disposables.push(g);
    };

    addBuiltGeo(bodyPos, bodyNrm, bodyUvs, bodyIdx, stepBodyMat);
    addBuiltGeo(treadPos, treadNrm, treadUvs, treadIdx, stepTreadMat);
    addBuiltGeo(landPos, landNrm, landUvs, landIdx, landingTopMat);

    // Helper to evaluate piecewise tread-line elevation at any t in [tFlightMin, 1.0]
    profileSamples.sort((a, b) => a.t - b.t);
    const evalTreadY = (t) => {
      if (profileSamples.length === 0) return bottomY;
      if (t <= profileSamples[0].t) return profileSamples[0].y;
      const last = profileSamples[profileSamples.length - 1];
      if (t >= last.t) return last.y;
      for (let i = 0; i < profileSamples.length - 1; i++) {
        const a = profileSamples[i];
        const b = profileSamples[i + 1];
        if (t >= a.t && t <= b.t) {
          const f = b.t - a.t > 1e-6 ? (t - a.t) / (b.t - a.t) : 0;
          return a.y + (b.y - a.y) * f;
        }
      }
      return last.y;
    };

    // 3) Side Cheek Balustrades (`Steinbrüstungen`, Heidelberg) OR Low Granite Cheek Curb Stringers + Soft Dirt Skirts (Olympiaberg)
    const cheekSteps = Math.max(16, Math.ceil(((1.0 - tFlightMin) * L) / 0.04));
    const wallPos = [];
    const wallNrm = [];
    const wallUvs = [];
    const wallIdx = [];
    const capPos = [];
    const capNrm = [];
    const capUvs = [];
    const capIdx = [];

    const balHeightM = st.hasBalustrade ? Number(st.balustradeHeight) || 0.56 : 0.14;
    const foundDepthM = st.hasBalustrade ? 0.82 : 0.58; // -0.80 m balustrade foundation / -0.55 m granite stringer foundation!
    const cheekCenterOff = halfW - cheekW * 0.5;
    const halfCheek = cheekW * 0.5;

    for (const side of [-1, 1]) {
      for (let s = 0; s < cheekSteps; s++) {
        const t0 = tFlightMin + ((1.0 - tFlightMin) * s) / cheekSteps;
        const t1 = tFlightMin + ((1.0 - tFlightMin) * (s + 1)) / cheekSteps;
        const sm0 = sampleAtT(t0);
        const sm1 = sampleAtT(t1);

        const flankTerr0 = side < 0 ? sm0.flankLeftTerr : sm0.flankRightTerr;
        const flankTerr1 = side < 0 ? sm1.flankLeftTerr : sm1.flankRightTerr;
        const baseTread0 = Math.max(evalTreadY(t0), st.hasBalustrade ? flankTerr0 - balHeightM + 0.18 : evalTreadY(t0));
        const baseTread1 = Math.max(evalTreadY(t1), st.hasBalustrade ? flankTerr1 - balHeightM + 0.18 : evalTreadY(t1));

        // On transverse hill slopes (e.g. south flank of stair_polarlicht_helmut), widen inner retaining base slightly if flankTerr > treadY
        const retainExtra0 = st.hasBalustrade && flankTerr0 > evalTreadY(t0) - 0.02 ? 0.045 : 0;
        const retainExtra1 = st.hasBalustrade && flankTerr1 > evalTreadY(t1) - 0.02 ? 0.045 : 0;

        const inOff0 = side * (cheekCenterOff - halfCheek - retainExtra0);
        const inOff1 = side * (cheekCenterOff - halfCheek - retainExtra1);
        const outOff = side * (cheekCenterOff + halfCheek);

        const yTop0 = baseTread0 + balHeightM;
        const yTop1 = baseTread1 + balHeightM;
        const yBot0 = Math.min(baseTread0, sm0.minTerr) - foundDepthM;
        const yBot1 = Math.min(baseTread1, sm1.minTerr) - foundDepthM;
        const capH = st.hasBalustrade ? 0.075 : 0.036;

        const i0x = (sm0.x + sm0.nx * inOff0) * TILE;
        const i0z = (sm0.y + sm0.ny * inOff0) * TILE;
        const o0x = (sm0.x + sm0.nx * outOff) * TILE;
        const o0z = (sm0.y + sm0.ny * outOff) * TILE;
        const i1x = (sm1.x + sm1.nx * inOff1) * TILE;
        const i1z = (sm1.y + sm1.ny * inOff1) * TILE;
        const o1x = (sm1.x + sm1.nx * outOff) * TILE;
        const o1z = (sm1.y + sm1.ny * outOff) * TILE;

        const bl1 = side < 0 ? [o1x, yTop1 - capH, o1z] : [i1x, yTop1 - capH, i1z];
        const br1 = side < 0 ? [i1x, yTop1 - capH, i1z] : [o1x, yTop1 - capH, o1z];
        const fr1 = side < 0 ? [i0x, yTop0 - capH, i0z] : [o0x, yTop0 - capH, o0z];
        const fl1 = side < 0 ? [o0x, yTop0 - capH, o0z] : [i0x, yTop0 - capH, i0z];
        const bl0 = [bl1[0], yBot1, bl1[2]];
        const br0 = [br1[0], yBot1, br1[2]];
        const fr0 = [fr1[0], yBot0, fr1[2]];
        const fl0 = [fl1[0], yBot0, fl1[2]];

        pushOrientedStonePrismUV(
          wallPos,
          wallNrm,
          wallUvs,
          wallIdx,
          bl0,
          br0,
          fr0,
          fl0,
          bl1,
          br1,
          fr1,
          fl1,
          [sm0.tx, 0, sm0.ty],
          [sm0.nx, 0, sm0.ny],
          1.8
        );

        // Overhanging dressed sandstone / granite coping cap along top of cheek wall
        const cOver = st.hasBalustrade ? 0.006 : 0.003;
        const cIn0 = side * (cheekCenterOff - halfCheek - retainExtra0 - cOver);
        const cIn1 = side * (cheekCenterOff - halfCheek - retainExtra1 - cOver);
        const cOut = side * (cheekCenterOff + halfCheek + cOver);
        const ci0x = (sm0.x + sm0.nx * cIn0) * TILE;
        const ci0z = (sm0.y + sm0.ny * cIn0) * TILE;
        const co0x = (sm0.x + sm0.nx * cOut) * TILE;
        const co0z = (sm0.y + sm0.ny * cOut) * TILE;
        const ci1x = (sm1.x + sm1.nx * cIn1) * TILE;
        const ci1z = (sm1.y + sm1.ny * cIn1) * TILE;
        const co1x = (sm1.x + sm1.nx * cOut) * TILE;
        const co1z = (sm1.y + sm1.ny * cOut) * TILE;

        const cBl1 = side < 0 ? [co1x, yTop1, co1z] : [ci1x, yTop1, ci1z];
        const cBr1 = side < 0 ? [ci1x, yTop1, ci1z] : [co1x, yTop1, co1z];
        const cFr1 = side < 0 ? [ci0x, yTop0, ci0z] : [co0x, yTop0, co0z];
        const cFl1 = side < 0 ? [co0x, yTop0, co0z] : [ci0x, yTop0, ci0z];
        const cBl0 = [cBl1[0], yTop1 - capH - 0.004, cBl1[2]];
        const cBr0 = [cBr1[0], yTop1 - capH - 0.004, cBr1[2]];
        const cFr0 = [cFr1[0], yTop0 - capH - 0.004, cFr1[2]];
        const cFl0 = [cFl1[0], yTop0 - capH - 0.004, cFl1[2]];

        pushOrientedStonePrismUV(
          capPos,
          capNrm,
          capUvs,
          capIdx,
          cBl0,
          cBr0,
          cFr0,
          cFl0,
          cBl1,
          cBr1,
          cFr1,
          cFl1,
          [sm0.tx, 0, sm0.ty],
          [sm0.nx, 0, sm0.ny],
          1.4
        );
      }
    }

    addBuiltGeo(wallPos, wallNrm, wallUvs, wallIdx, cheekWallMat);
    addBuiltGeo(capPos, capNrm, capUvs, capIdx, cheekCapMat);

    if (st.hasBalustrade) {
      // Sculpted stone newel piers & finials at bottom portal, each landing corner, and top plaza arrival!
      for (const anchor of newelAnchors) {
        const sm = sampleAtT(anchor.t);
        const yaw = Math.atan2(sm.tx, sm.ty);
        for (const side of [-1, 1]) {
          const px = sm.x + sm.nx * side * cheekCenterOff;
          const py = sm.y + sm.ny * side * cheekCenterOff;
          const flankTerr = terrainElev(px, py);
          const baseY = Math.max(anchor.elev, flankTerr - balHeightM + 0.14);

          const pierG = new THREE.Group();
          pierG.position.set(px * TILE, baseY, py * TILE);
          pierG.rotation.y = yaw;

          const plinth = new THREE.Mesh(newelPlinthGeo, sandstoneAshlarMat);
          plinth.position.y = -0.52; // plunges down to -1.24 m into hillside!
          plinth.castShadow = true;
          plinth.receiveShadow = true;

          const shaft = new THREE.Mesh(newelShaftGeo, sandstoneAshlarMat);
          shaft.position.y = 0.34;
          shaft.castShadow = true;
          shaft.receiveShadow = true;

          const cap = new THREE.Mesh(newelCapGeo, sandstoneDressedMat);
          cap.position.y = 0.72;
          cap.castShadow = true;

          const finial = new THREE.Mesh(newelFinialGeo, sandstoneDressedMat);
          finial.position.y = 0.89;
          finial.castShadow = true;

          pierG.add(plinth, shaft, cap, finial);
          sg.add(pierG);
          newelCount++;
        }
      }
    } else if (st.hasCheekCurbs) {
      // 0.42 m (0.042 u) Soft Dirt/Grass Edge Skirts along both outer flanks of park granite stairway!
      const skPts = [];
      const skNorms = [];
      for (let s = 0; s <= cheekSteps; s++) {
        const t = tFlightMin + ((1.0 - tFlightMin) * s) / cheekSteps;
        const sm = sampleByArcLength(stTable, t * L);
        skPts.push({ x: sm.x, y: sm.y });
        skNorms.push({ x: sm.nx, y: sm.ny });
      }
      for (const side of [-1, 1]) {
        const skGeo = buildOffsetSideSkirtGeometry(
          skPts,
          skNorms,
          side,
          halfW - 0.004,
          halfW + 0.042,
          0.032,
          0.016,
          2.6,
          blueprint
        );
        if (skGeo) {
          const skMesh = new THREE.Mesh(skGeo, parkSkirtMat);
          skMesh.receiveShadow = true;
          sg.add(skMesh);
          disposables.push(skGeo);
        }
      }
    }

    stairwayCount++;
  }

  return { group: sg, stairwayCount, totalStepCount, landingCount, newelCount };
}

/**
 * Modul 4.1 — 3D Heidelberg Natural-Stone Retaining Bastion Walls (`buildHeidelbergBastionWalls3D`):
 * Extrudes the 3 curved/segmented Neckar-sandstone coursed-ashlar bastion walls (`blueprint.heidelbergBastionWalls`)
 * along the east flank of `Schlosshügel` & `Polarlicht-Anhöhe`:
 *  - Battered outer downhill face (`~8°`, `tan(8°) ≈ 0.1405`), plunging `-0.65 m` below lower toe terrain,
 *  - Top rising cleanly (`~1.0–1.65 m` above lower toe) with a `2.2 m` (`0.22 u`) horizontal stone backfill terrace shelf
 *    locking directly into the upper hillside contour so ZERO gap ever appears behind or beneath the wall,
 *  - Proud beveled dressed-sandstone coping cornice + periodic battered stone buttress pilasters (`Strebepfeiler`)
 *    + sculpted terminal stone bastion piers framing both grand staircase portals!
 */
export function buildHeidelbergBastionWalls3D(blueprint, terrainElevFn, disposables = []) {
  const walls = blueprint?.heidelbergBastionWalls || [];
  const bg = new THREE.Group();
  bg.name = 'HeidelbergBastionWalls3D';
  if (walls.length === 0) {
    return { group: bg, wallCount: 0, buttressCount: 0, terminalPierCount: 0 };
  }

  const terrainElev =
    typeof terrainElevFn === 'function'
      ? terrainElevFn
      : (x, y) =>
          typeof HeightField.getTerrainBaseElevation === 'function'
            ? HeightField.getTerrainBaseElevation(x, y, blueprint)
            : 0;

  const bastionMat = createSandstoneBastionMaterial();
  const copingMat = createPath3DCurbMaterial('sandstone');
  disposables.push(bastionMat, copingMat);

  const tanBatter = Math.tan((8 * Math.PI) / 180); // ~8° authentic castle bastion batter (0.1405)
  let wallCount = 0;
  let buttressCount = 0;
  let terminalPierCount = 0;

  for (const bw of walls) {
    if (!bw) continue;
    const ctrl =
      Array.isArray(bw.controlPoints) && bw.controlPoints.length >= 2
        ? bw.controlPoints
        : Array.isArray(bw.points) && bw.points.length >= 2
          ? bw.points.map((p) => [p.x ?? p[0], p.y ?? p[1]])
          : null;
    if (!ctrl) continue;

    const table = buildArcLengthTable(ctrl, { closed: false, samplesPerSeg: 14 });
    const L = table.totalLength;
    if (L <= 0.06) continue;

    // Auto-detect which side of table.normals points uphill into Schlosshügel vs downhill toward Ladenburger Str.
    const midSm = sampleByArcLength(table, L * 0.5);
    const ePlus = terrainElev(midSm.x + midSm.nx * 0.25, midSm.y + midSm.ny * 0.25);
    const eMinus = terrainElev(midSm.x - midSm.nx * 0.25, midSm.y - midSm.ny * 0.25);
    const uphillSign = ePlus >= eMinus ? 1 : -1;
    const outSign = -uphillSign;

    const minH = Number(bw.minWallHeight) || 0.85;
    const maxH = Number(bw.maxWallHeight) || 1.65;
    const segSteps = Math.max(16, Math.ceil(L / 0.035));

    const samples = [];
    for (let i = 0; i <= segSteps; i++) {
      const s = (L * i) / segSteps;
      const sm = sampleByArcLength(table, s);
      const outNx = sm.nx * outSign;
      const outNy = sm.ny * outSign;
      const upNx = -outNx;
      const upNy = -outNy;

      const eCenter = terrainElev(sm.x, sm.y);
      const eToe = Math.min(eCenter, terrainElev(sm.x + outNx * 0.14, sm.y + outNy * 0.14));
      const eHillNear = terrainElev(sm.x + upNx * 0.14, sm.y + upNy * 0.14);
      const eHillBack = terrainElev(sm.x + upNx * 0.22, sm.y + upNy * 0.22);
      const retainedTarget = clamp(Math.max(eCenter + 0.24, eHillNear * 0.62) - eToe, minH, maxH);
      const rawTopY = Math.max(eCenter + 0.22, eToe + retainedTarget);
      const botY = Math.min(eToe, eHillBack) - 0.68; // plunges -0.65 m below lower toe terrain!

      samples.push({
        s,
        x: sm.x,
        y: sm.y,
        tx: sm.tx,
        ty: sm.ty,
        outNx,
        outNy,
        upNx,
        upNy,
        eToe,
        rawTopY,
        topY: rawTopY,
        botY,
      });
    }

    // Smooth crest elevation profile with a 5-tap filter so sandstone coping flows gracefully along the hill contour
    for (let pass = 0; pass < 2; pass++) {
      const nextTop = samples.map((q) => q.topY);
      for (let i = 1; i < samples.length - 1; i++) {
        const smoothed = 0.22 * samples[i - 1].topY + 0.56 * samples[i].topY + 0.22 * samples[i + 1].topY;
        nextTop[i] = Math.max(samples[i].rawTopY - 0.04, smoothed);
      }
      for (let i = 0; i < samples.length; i++) samples[i].topY = nextTop[i];
    }

    const wPos = [];
    const wNrm = [];
    const wUvs = [];
    const wIdx = [];

    const cPos = [];
    const cNrm = [];
    const cUvs = [];
    const cIdx = [];

    const frontTopOffU = 0.018; // outer crest arris
    const backAnchorOffU = 0.22; // 2.2 m deep backfill terrace shelf locking watertight into Schlosshügel!
    const copingHeightM = 0.105;
    const uvScaleM = 2.2;

    for (let i = 0; i < samples.length - 1; i++) {
      const q0 = samples[i];
      const q1 = samples[i + 1];

      const h0 = Math.max(0.5, q0.topY - q0.botY);
      const h1 = Math.max(0.5, q1.topY - q1.botY);
      const frontBotOff0 = frontTopOffU + (h0 * tanBatter) / TILE;
      const frontBotOff1 = frontTopOffU + (h1 * tanBatter) / TILE;

      const fTop0 = [(q0.x + q0.outNx * frontTopOffU) * TILE, q0.topY - copingHeightM, (q0.y + q0.outNy * frontTopOffU) * TILE];
      const fTop1 = [(q1.x + q1.outNx * frontTopOffU) * TILE, q1.topY - copingHeightM, (q1.y + q1.outNy * frontTopOffU) * TILE];
      const fBot0 = [(q0.x + q0.outNx * frontBotOff0) * TILE, q0.botY, (q0.y + q0.outNy * frontBotOff0) * TILE];
      const fBot1 = [(q1.x + q1.outNx * frontBotOff1) * TILE, q1.botY, (q1.y + q1.outNy * frontBotOff1) * TILE];

      const bTop0 = [(q0.x + q0.upNx * backAnchorOffU) * TILE, q0.topY - 0.02, (q0.y + q0.upNy * backAnchorOffU) * TILE];
      const bTop1 = [(q1.x + q1.upNx * backAnchorOffU) * TILE, q1.topY - 0.02, (q1.y + q1.upNy * backAnchorOffU) * TILE];
      const bBot0 = [bTop0[0], q0.botY, bTop0[2]];
      const bBot1 = [bTop1[0], q1.botY, bTop1[2]];

      const avgOutX = (q0.outNx + q1.outNx) * 0.5;
      const avgOutZ = (q0.outNy + q1.outNy) * 0.5;
      const oLen = Math.hypot(avgOutX, avgOutZ) || 1;
      const onx = avgOutX / oLen;
      const onz = avgOutZ / oLen;
      // ~8° battered outward normal: cos(8°)=0.9903 horizontal, sin(8°)=0.1392 upward!
      const batteredNorm = [onx * 0.9903, 0.1392, onz * 0.9903];

      const u0 = (q0.s * TILE) / uvScaleM;
      const u1 = (q1.s * TILE) / uvScaleM;
      const vTop0 = (q0.topY - copingHeightM) / uvScaleM;
      const vTop1 = (q1.topY - copingHeightM) / uvScaleM;
      const vBot0 = q0.botY / uvScaleM;
      const vBot1 = q1.botY / uvScaleM;

      // 1) Battered coursed-ashlar outer sandstone face
      pushQuadHardNormalUV(
        wPos,
        wNrm,
        wUvs,
        wIdx,
        fBot0,
        fTop0,
        fTop1,
        fBot1,
        [u0, vBot0],
        [u0, vTop0],
        [u1, vTop1],
        [u1, vBot1],
        batteredNorm
      );

      // 2) Watertight backfill stone terrace shelf extending 2.2 m into the upper hill contour
      pushQuadHardNormalUV(
        wPos,
        wNrm,
        wUvs,
        wIdx,
        fTop0,
        bTop0,
        bTop1,
        fTop1,
        [u0, 0],
        [u0, 1.0],
        [u1, 1.0],
        [u1, 0],
        [0, 1, 0]
      );

      // 3) Inner uphill back wall (closes prism when terrace crest exceeds hill contour)
      pushQuadHardNormalUV(
        wPos,
        wNrm,
        wUvs,
        wIdx,
        bBot0,
        bBot1,
        bTop1,
        bTop0,
        [u0, vBot0],
        [u1, vBot1],
        [u1, vTop1],
        [u0, vTop0],
        [-onx, 0, -onz]
      );

      if (i === 0) {
        pushQuadHardNormalUV(wPos, wNrm, wUvs, wIdx, bBot0, bTop0, fTop0, fBot0, [0, 0], [0, 1], [1, 1], [1, 0], [
          -q0.tx,
          0,
          -q0.ty,
        ]);
      }
      if (i === samples.length - 2) {
        pushQuadHardNormalUV(wPos, wNrm, wUvs, wIdx, fBot1, fTop1, bTop1, bBot1, [0, 0], [0, 1], [1, 1], [1, 0], [
          q1.tx,
          0,
          q1.ty,
        ]);
      }

      // 4) Proud Beveled Sandstone Coping Cornice (`Abdeckgesims`) overhanging the battered wall face by 11 cm
      const cOutU = frontTopOffU + 0.011;
      const cBevU = frontTopOffU + 0.006;
      const cInU = -0.022;

      const cFrontBot0 = [(q0.x + q0.outNx * cOutU) * TILE, q0.topY - copingHeightM - 0.004, (q0.y + q0.outNy * cOutU) * TILE];
      const cFrontBot1 = [(q1.x + q1.outNx * cOutU) * TILE, q1.topY - copingHeightM - 0.004, (q1.y + q1.outNy * cOutU) * TILE];
      const cFrontMid0 = [(q0.x + q0.outNx * cOutU) * TILE, q0.topY - 0.028, (q0.y + q0.outNy * cOutU) * TILE];
      const cFrontMid1 = [(q1.x + q1.outNx * cOutU) * TILE, q1.topY - 0.028, (q1.y + q1.outNy * cOutU) * TILE];
      const cFrontTop0 = [(q0.x + q0.outNx * cBevU) * TILE, q0.topY, (q0.y + q0.outNy * cBevU) * TILE];
      const cFrontTop1 = [(q1.x + q1.outNx * cBevU) * TILE, q1.topY, (q1.y + q1.outNy * cBevU) * TILE];
      const cBackTop0 = [(q0.x + q0.outNx * cInU) * TILE, q0.topY, (q0.y + q0.outNy * cInU) * TILE];
      const cBackTop1 = [(q1.x + q1.outNx * cInU) * TILE, q1.topY, (q1.y + q1.outNy * cInU) * TILE];
      const cBackBot0 = [cBackTop0[0], q0.topY - copingHeightM - 0.004, cBackTop0[2]];
      const cBackBot1 = [cBackTop1[0], q1.topY - copingHeightM - 0.004, cBackTop1[2]];

      const cu0 = (q0.s * TILE) / 1.4;
      const cu1 = (q1.s * TILE) / 1.4;

      // Coping vertical fascia
      pushQuadHardNormalUV(cPos, cNrm, cUvs, cIdx, cFrontBot0, cFrontMid0, cFrontMid1, cFrontBot1, [cu0, 0], [cu0, 0.12], [cu1, 0.12], [cu1, 0], [onx, 0, onz]);
      // Coping sunlit bevel chamfer
      pushQuadHardNormalUV(cPos, cNrm, cUvs, cIdx, cFrontMid0, cFrontTop0, cFrontTop1, cFrontMid1, [cu0, 0.12], [cu0, 0.2], [cu1, 0.2], [cu1, 0.12], [onx * 0.65, 0.76, onz * 0.65]);
      // Coping top table
      pushQuadHardNormalUV(cPos, cNrm, cUvs, cIdx, cFrontTop0, cBackTop0, cBackTop1, cFrontTop1, [cu0, 0.2], [cu0, 0.45], [cu1, 0.45], [cu1, 0.2], [0, 1, 0]);
      // Coping inner lip
      pushQuadHardNormalUV(cPos, cNrm, cUvs, cIdx, cBackBot0, cBackBot1, cBackTop1, cBackTop0, [cu0, 0], [cu1, 0], [cu1, 0.15], [cu0, 0.15], [-onx, 0, -onz]);
    }

    if (wIdx.length >= 3) {
      const wGeo = new THREE.BufferGeometry();
      wGeo.setAttribute('position', new THREE.Float32BufferAttribute(wPos, 3));
      wGeo.setAttribute('normal', new THREE.Float32BufferAttribute(wNrm, 3));
      wGeo.setAttribute('uv', new THREE.Float32BufferAttribute(wUvs, 2));
      wGeo.setIndex(wIdx);
      const wMesh = new THREE.Mesh(wGeo, bastionMat);
      wMesh.castShadow = true;
      wMesh.receiveShadow = true;
      bg.add(wMesh);
      disposables.push(wGeo);
    }
    if (cIdx.length >= 3) {
      const cGeo = new THREE.BufferGeometry();
      cGeo.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
      cGeo.setAttribute('normal', new THREE.Float32BufferAttribute(cNrm, 3));
      cGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cUvs, 2));
      cGeo.setIndex(cIdx);
      const cMesh = new THREE.Mesh(cGeo, copingMat);
      cMesh.castShadow = true;
      cMesh.receiveShadow = true;
      bg.add(cMesh);
      disposables.push(cGeo);
    }

    // 5) Periodic Battered Stone Buttress Pilasters (`Strebepfeiler`) along the outer face
    if (bw.hasButtresses !== false && L >= 0.34) {
      const nButt = Math.max(1, Math.floor((L - 0.16) / 0.18));
      for (let b = 1; b <= nButt; b++) {
        const frac = b / (nButt + 1);
        const sIdx = clamp(Math.round(frac * segSteps), 1, samples.length - 2);
        const q = samples[sIdx];
        const visH = Math.max(0.75, q.topY - copingHeightM - q.eToe);
        const totalH = visH + 0.68;
        const yaw = Math.atan2(q.outNx, q.outNy);

        const pilG = new THREE.Group();
        const outBaseU = frontTopOffU + ((visH * 0.5) * tanBatter) / TILE + 0.011;
        pilG.position.set((q.x + q.outNx * outBaseU) * TILE, q.eToe - 0.68 + totalH * 0.5, (q.y + q.outNy * outBaseU) * TILE);
        pilG.rotation.y = yaw;

        const shaftGeo = new THREE.BoxGeometry(0.42, totalH, 0.28);
        ensureArchitecturalUVs(shaftGeo, 1.0, 2.0);
        const shaft = new THREE.Mesh(shaftGeo, bastionMat);
        shaft.rotation.x = -(7.5 * Math.PI) / 180;
        shaft.castShadow = true;
        shaft.receiveShadow = true;

        const capGeo = new THREE.BoxGeometry(0.48, 0.09, 0.34);
        ensureArchitecturalUVs(capGeo, 1.0, 1.4);
        const cap = new THREE.Mesh(capGeo, copingMat);
        cap.position.set(0, totalH * 0.5 - 0.02, -0.04);
        cap.rotation.x = 0.24; // sloped sandstone weather-cap
        cap.castShadow = true;

        pilG.add(shaft, cap);
        bg.add(pilG);
        disposables.push(shaftGeo, capGeo);
        buttressCount++;
      }
    }

    // 6) Sculpted Terminal Stone Bastion Piers framing the grand staircase portals!
    for (const endIdx of [0, samples.length - 1]) {
      const q = samples[endIdx];
      const pierTopY = q.topY + 0.16;
      const pierBotY = q.botY;
      const pierH = Math.max(1.2, pierTopY - pierBotY);
      const yaw = Math.atan2(q.outNx, q.outNy);

      const pierG = new THREE.Group();
      const centerOffU = frontTopOffU - 0.008;
      pierG.position.set((q.x + q.outNx * centerOffU) * TILE, pierBotY + pierH * 0.5, (q.y + q.outNy * centerOffU) * TILE);
      pierG.rotation.y = yaw;

      const bodyGeo = new THREE.BoxGeometry(0.72, pierH, 0.76);
      ensureArchitecturalUVs(bodyGeo, 1.0, 2.0);
      const body = new THREE.Mesh(bodyGeo, bastionMat);
      body.castShadow = true;
      body.receiveShadow = true;

      const corniceGeo = new THREE.BoxGeometry(0.84, 0.11, 0.88);
      ensureArchitecturalUVs(corniceGeo, 1.0, 1.5);
      const cornice = new THREE.Mesh(corniceGeo, copingMat);
      cornice.position.y = pierH * 0.5 + 0.04;
      cornice.castShadow = true;

      const pyrGeo = new THREE.CylinderGeometry(0.18, 0.54, 0.14, 4);
      pyrGeo.rotateY(Math.PI * 0.25);
      const pyr = new THREE.Mesh(pyrGeo, copingMat);
      pyr.position.y = pierH * 0.5 + 0.16;
      pyr.castShadow = true;

      pierG.add(body, cornice, pyr);
      bg.add(pierG);
      disposables.push(bodyGeo, corniceGeo, pyrGeo);
      terminalPierCount++;
    }

    wallCount++;
  }

  return { group: bg, wallCount, buttressCount, terminalPierCount };
}

/**
 * Modul 3.2 — 3D Paved `Haltestellen-Bucht` Subway Bays (`buildSubwayBays3D` for `blueprint.subwayBays`):
 * Renders a `+0.068 m` raised dressed-granite/paver bay platform (`w = bay.width * TILE`, `d = bay.depth * TILE`,
 * rotated by `bay.yaw` so local `+Z` tucks flush into the adjacent street's outer sidewalk!) with:
 *  - `-0.45 m` deep stone foundation skirt,
 *  - Beveled 3D dressed-granite outer curb frame on the 3 landward sides (`-X, -Z, +X`),
 *  - Tactile transit threshold inlay strip (`Leitstreifen`),
 *  - `0.40 m` Soft Dirt/Grass Outer Skirt on the 3 landward sides!
 */
export function buildSubwayBays3D(blueprint, terrainElevFn, surfaceMaps = {}, disposables = []) {
  const bays = blueprint?.subwayBays || [];
  const sbg = new THREE.Group();
  sbg.name = 'SubwayBays3D';
  if (bays.length === 0) {
    return { group: sbg, bayCount: 0 };
  }

  const terrainElev =
    typeof terrainElevFn === 'function'
      ? terrainElevFn
      : (x, y) =>
          typeof HeightField.getTerrainBaseElevation === 'function'
            ? HeightField.getTerrainBaseElevation(x, y, blueprint)
            : 0;

  const graniteCurbMat = createPath3DCurbMaterial('granite');
  const dirtSkirtMat = createSoftDirtSkirtMaterial({
    innerHex: '#8d7355',
    outerHex: '#687a48',
  });
  const paverMat =
    surfaceMaps.sidewalkMat ||
    new THREE.MeshStandardMaterial({
      color: 0xe5ded0,
      roughness: 0.86,
      metalness: 0.02,
    });
  const tactileMat = new THREE.MeshStandardMaterial({
    color: 0xf4efe4,
    roughness: 0.78,
    metalness: 0.02,
  });
  if (!surfaceMaps.sidewalkMat) disposables.push(paverMat);
  disposables.push(graniteCurbMat, dirtSkirtMat, tactileMat);

  let bayCount = 0;
  for (const bay of bays) {
    if (!bay) continue;
    const cx = Number(bay.cx ?? bay.x);
    const cy = Number(bay.cy ?? bay.y);
    if (!Number.isFinite(cx) || !Number.isFinite(cy)) continue;

    const wM = (Number(bay.width ?? bay.w) || 0.68) * TILE;
    const dM = (Number(bay.depth ?? bay.fullDepth ?? bay.d) || 0.565) * TILE;
    const yaw = Number.isFinite(Number(bay.yaw)) ? Number(bay.yaw) : 0;
    const baseY = terrainElev(cx, cy);

    const bg = new THREE.Group();
    bg.position.set(cx * TILE, baseY, cy * TILE);
    bg.rotation.y = yaw;

    // 1) -0.45 m deep stone foundation block + +0.0675 m raised dressed-paver bay platform
    //    (0.5 mm below +0.068 m street sidewalk deck on the 20 cm +Z overlap so zero Z-fighting!)
    const foundH = 0.514; // spans -0.450 m .. +0.064 m
    const foundGeo = new THREE.BoxGeometry(wM - 0.04, foundH, dM - 0.02);
    ensureArchitecturalUVs(foundGeo, 1.0, 1.8);
    const foundMesh = new THREE.Mesh(foundGeo, graniteCurbMat);
    foundMesh.position.set(0, 0.064 - foundH * 0.5, 0);
    foundMesh.castShadow = true;
    foundMesh.receiveShadow = true;
    bg.add(foundMesh);

    const deckThick = 0.036;
    const deckGeo = new THREE.BoxGeometry(wM - 0.22, deckThick, dM - 0.12);
    ensureArchitecturalUVs(deckGeo, 1.0, 2.0);
    const deckMesh = new THREE.Mesh(deckGeo, paverMat);
    deckMesh.position.set(0, 0.0675 - deckThick * 0.5, 0.05);
    deckMesh.receiveShadow = true;
    bg.add(deckMesh);

    // Tactile pale-granite transit boarding strip near the sidewalk threshold (+Z side)
    const tacGeo = new THREE.BoxGeometry(wM * 0.72, 0.008, 0.26);
    const tacMesh = new THREE.Mesh(tacGeo, tactileMat);
    tacMesh.position.set(0, 0.066, dM * 0.5 - 0.44);
    tacMesh.receiveShadow = true;
    bg.add(tacMesh);
    disposables.push(foundGeo, deckGeo, tacGeo);

    // 2) Beveled 3D granite outer curb frame on the 3 landward sides (-X left, -Z back, +X right)
    const curbW = 0.14;
    const curbH = 0.52; // -0.45 m .. +0.070 m
    const sideLen = dM - 0.22; // stops cleanly 22 cm before +dM/2 sidewalk overlap!
    const sideCurbGeo = new THREE.BoxGeometry(curbW, curbH, sideLen);
    const sideCapGeo = new THREE.BoxGeometry(curbW - 0.03, 0.016, sideLen - 0.02);
    const backCurbGeo = new THREE.BoxGeometry(wM, curbH, curbW);
    const backCapGeo = new THREE.BoxGeometry(wM - 0.03, 0.016, curbW - 0.03);
    ensureArchitecturalUVs(sideCurbGeo, 1.0, 1.5);
    ensureArchitecturalUVs(backCurbGeo, 1.0, 1.5);

    for (const sx of [-1, 1]) {
      const sc = new THREE.Mesh(sideCurbGeo, graniteCurbMat);
      sc.position.set(sx * (wM * 0.5 - curbW * 0.5), 0.070 - curbH * 0.5, -0.11);
      sc.castShadow = true;
      sc.receiveShadow = true;
      const scap = new THREE.Mesh(sideCapGeo, graniteCurbMat);
      scap.position.set(sx * (wM * 0.5 - curbW * 0.5), 0.074, -0.11);
      bg.add(sc, scap);
    }
    const bc = new THREE.Mesh(backCurbGeo, graniteCurbMat);
    bc.position.set(0, 0.070 - curbH * 0.5, -(dM * 0.5 - curbW * 0.5));
    bc.castShadow = true;
    bc.receiveShadow = true;
    const bcap = new THREE.Mesh(backCapGeo, graniteCurbMat);
    bcap.position.set(0, 0.074, -(dM * 0.5 - curbW * 0.5));
    bg.add(bc, bcap);
    disposables.push(sideCurbGeo, sideCapGeo, backCurbGeo, backCapGeo);

    // 3) 0.40 m Soft Dirt/Grass Outer Skirt wrapping cleanly around the 3 landward sides (-X, -Z, +X)
    const skW = 0.40;
    const hw = wM * 0.5 - 0.02;
    const hdBack = dM * 0.5 - 0.02;
    const hdFront = dM * 0.5 - 0.28; // stops 28 cm clear before street sidewalk!
    const skPos = [];
    const skNrm = [];
    const skUvs = [];
    const skIdx = [];
    const yIn = 0.032;
    const yOut = 0.014;

    // Continuous mitered 4-point landward perimeter polyline: (+X, front) -> (+X, -back) -> (-X, -back) -> (-X, front)
    const inRing = [
      [hw, yIn, hdFront],
      [hw, yIn, -hdBack],
      [-hw, yIn, -hdBack],
      [-hw, yIn, hdFront],
    ];
    const outRing = [
      [hw + skW, yOut, hdFront],
      [hw + skW, yOut, -hdBack - skW],
      [-hw - skW, yOut, -hdBack - skW],
      [-hw - skW, yOut, hdFront],
    ];
    let runM = 0;
    for (let i = 0; i < 3; i++) {
      const segM = Math.hypot(inRing[i + 1][0] - inRing[i][0], inRing[i + 1][2] - inRing[i][2]);
      const u0 = runM / 2.6;
      const u1 = (runM + segM) / 2.6;
      runM += segM;
      pushQuadHardNormalUV(
        skPos,
        skNrm,
        skUvs,
        skIdx,
        inRing[i],
        inRing[i + 1],
        outRing[i + 1],
        outRing[i],
        [u0, 0.0],
        [u1, 0.0],
        [u1, 1.0],
        [u0, 1.0],
        [0, 1, 0]
      );
    }
    const skGeo = new THREE.BufferGeometry();
    skGeo.setAttribute('position', new THREE.Float32BufferAttribute(skPos, 3));
    skGeo.setAttribute('normal', new THREE.Float32BufferAttribute(skNrm, 3));
    skGeo.setAttribute('uv', new THREE.Float32BufferAttribute(skUvs, 2));
    skGeo.setIndex(skIdx);
    const skMesh = new THREE.Mesh(skGeo, dirtSkirtMat);
    skMesh.receiveShadow = true;
    bg.add(skMesh);
    disposables.push(skGeo);

    sbg.add(bg);
    bayCount++;
  }

  return { group: sbg, bayCount };
}

export function buildSplineRoadsAndRail3D(blueprint, roadGraph, gltfLoader) {
  const group = new THREE.Group();
  group.name = 'Stage2SplineRoadsAndRail3D';
  const disposables = [];

  const terrainElev = (x, y) =>
    typeof HeightField.getTerrainBaseElevation === 'function'
      ? HeightField.getTerrainBaseElevation(x, y, blueprint)
      : 0;

  const roadTex = createAsphaltRibbonTexture(false);
  const hwyTex = createAsphaltRibbonTexture(true);
  const cobbleStreetTex = createCobbleStreetRibbonTexture();
  const heidelbergCobblePlazaTex = createHeidelbergCobblePlazaTexture();
  const flaredBellmouthTex = createFlaredBellmouthTexture();
  const junctionAsphaltTex = createUnmarkedJunctionAsphaltTexture();
  const edgeCollarTex = createEdgeOnlyCollarAsphaltTexture();
  const crosswalkTex = createCrosswalkMarkingTexture();
  const countryTransitionTex = createTransitionApronTexture('country');
  const sandTransitionTex = createTransitionApronTexture('sand_road');
  const sidewalkTex = createSidewalkRibbonTexture();
  const gpsTex = createGpsRibbonTexture();
  const barrierStripeTex = createBarrierStripeTexture();
  const sbahnSignTex = createSBahnCubeSignTexture();
  const stationNameTex = createStationNameSignTexture('Viehhof');
  const mvvScreenTex = createMvvTicketScreenTexture();
  const crossingPadTex = createCrossingPadTexture();
  disposables.push(
    roadTex,
    hwyTex,
    cobbleStreetTex,
    heidelbergCobblePlazaTex,
    flaredBellmouthTex,
    junctionAsphaltTex,
    edgeCollarTex,
    crosswalkTex,
    countryTransitionTex,
    sandTransitionTex,
    sidewalkTex,
    gpsTex,
    barrierStripeTex,
    sbahnSignTex,
    stationNameTex,
    mvvScreenTex,
    crossingPadTex
  );

  // Shared cached Palworld Stylized-PBR surface maps (do NOT push into local disposables!)
  const cobbleMaps = safeGetPalworldSurfaceMaps('cobble_flagstone');
  const ashlarMaps = safeGetPalworldSurfaceMaps('stone_ashlar');
  const stuccoMaps = safeGetPalworldSurfaceMaps('stucco_plaster');
  const woodMaps = safeGetPalworldSurfaceMaps('wood_planks');
  const metalMaps = safeGetPalworldSurfaceMaps('brushed_metal');
  const cobbleRepeatM = cobbleMaps?.repeatMeters ?? 2.4;

  const asphaltMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    bumpMap: stuccoMaps?.bumpMap ?? null,
    bumpScale: 0.012,
    roughness: 0.86,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const hwyMat = new THREE.MeshStandardMaterial({
    map: hwyTex,
    bumpMap: stuccoMaps?.bumpMap ?? null,
    bumpScale: 0.012,
    roughness: 0.86,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  // Phase 3.1: Warm Heidelberg sandstone-cobble carriageway material (NO highway center dashes)
  const cobbleStreetMat = new THREE.MeshStandardMaterial({
    map: cobbleStreetTex,
    bumpMap: cobbleMaps?.bumpMap ?? null,
    bumpScale: 0.048,
    roughness: 0.87,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  // Unified warm Heidelberg cobblestone material for plazas & cobble_court aprons (exact cobble_street palette!)
  const heidelbergCobblePlazaMat = new THREE.MeshStandardMaterial({
    map: heidelbergCobblePlazaTex,
    bumpMap: cobbleMaps?.bumpMap ?? null,
    bumpScale: 0.048,
    roughness: 0.87,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const heidelbergCobbleCurbMat = new THREE.MeshStandardMaterial({
    color: 0x9b8f80,
    map: ashlarMaps?.map ?? null,
    bumpMap: ashlarMaps?.bumpMap ?? null,
    bumpScale: 0.045,
    roughness: 0.85,
    metalness: 0.02,
  });
  const flaredBellmouthMat = new THREE.MeshStandardMaterial({
    map: flaredBellmouthTex,
    bumpMap: cobbleMaps?.bumpMap ?? null,
    bumpScale: 0.025,
    transparent: true,
    depthWrite: false,
    roughness: 0.92,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  // Phase 3.1: Warm sandstone-grey sidewalk/curb material matching historic cobble streets (zero glaring white strips)
  const paleGraniteSidewalkMat = new THREE.MeshStandardMaterial({
    color: 0xc0b4a2,
    map: sidewalkTex,
    bumpMap: cobbleMaps?.bumpMap ?? null,
    bumpScale: 0.04,
    roughness: 0.85,
    metalness: 0.02,
  });
  // Phase 1.4: Dedicated solid #566275 unmarked junction asphalt material (ZERO white/yellow stripes)
  const junctionAsphaltMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: junctionAsphaltTex,
    bumpMap: stuccoMaps?.bumpMap ?? null,
    bumpScale: 0.012,
    roughness: 0.86,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -2,
  });
  // Outer-edge-only collar asphalt under crosswalks & stop bars (continuous curb lines, ZERO center dashes)
  const edgeCollarMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: edgeCollarTex,
    bumpMap: stuccoMaps?.bumpMap ?? null,
    bumpScale: 0.012,
    roughness: 0.86,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  disposables.push(
    edgeCollarMat,
    cobbleStreetMat,
    heidelbergCobblePlazaMat,
    heidelbergCobbleCurbMat,
    flaredBellmouthMat,
    paleGraniteSidewalkMat
  );
  const crosswalkMat = new THREE.MeshStandardMaterial({
    map: crosswalkTex,
    transparent: true,
    alphaTest: 0.06,
    depthWrite: false,
    roughness: 0.78,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const countryTransitionMat = new THREE.MeshStandardMaterial({
    map: countryTransitionTex,
    bumpMap: cobbleMaps?.bumpMap ?? null,
    bumpScale: 0.025,
    transparent: true,
    depthWrite: false,
    roughness: 0.9,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const sandTransitionMat = new THREE.MeshStandardMaterial({
    map: sandTransitionTex,
    bumpMap: cobbleMaps?.bumpMap ?? null,
    bumpScale: 0.02,
    transparent: true,
    depthWrite: false,
    roughness: 0.92,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  // Modul 1.2: Natural Bavarian-Forest fine gravel (no painted lines, no polka dots)
  const countryMat = createNaturalForestRoadMaterial({ repeatX: 1, repeatY: 1 });
  const forestDirtSkirtMat = createSoftDirtSkirtMaterial({ innerHex: '#8a7656', outerHex: '#5f7442' });
  disposables.push(countryMat, forestDirtSkirtMat);
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: sidewalkTex,
    bumpMap: cobbleMaps?.bumpMap ?? null,
    bumpScale: 0.035,
    roughness: 0.88,
    metalness: 0.0,
  });
  const shoulderMat = new THREE.MeshStandardMaterial({
    color: 0xb9aa84,
    roughness: 0.95,
    metalness: 0.0,
  });
  const sandShoulderMat = new THREE.MeshStandardMaterial({
    color: 0xe8d59c,
    roughness: 0.95,
    metalness: 0.0,
  });
  const woodRailMat = new THREE.MeshStandardMaterial({
    color: 0xa47148,
    roughness: 0.88,
    metalness: 0.02,
  });
  // Sunlit warm limestone stone-ashlar masonry for bridges
  const parapetMat = new THREE.MeshStandardMaterial({
    color: 0xf2eadb,
    map: ashlarMaps?.map ?? null,
    bumpMap: ashlarMaps?.bumpMap ?? null,
    bumpScale: 0.08,
    roughness: 0.82,
    metalness: 0.02,
  });
  const abutmentMat = new THREE.MeshStandardMaterial({
    color: 0xe3d8c5,
    map: ashlarMaps?.map ?? null,
    bumpMap: ashlarMaps?.bumpMap ?? null,
    bumpScale: 0.08,
    roughness: 0.85,
    metalness: 0.02,
  });
  const underDeckMat = new THREE.MeshStandardMaterial({
    color: 0xb5aa98,
    map: ashlarMaps?.map ?? null,
    bumpMap: ashlarMaps?.bumpMap ?? null,
    bumpScale: 0.08,
    roughness: 0.9,
    metalness: 0.02,
  });
  const plazaMat = new THREE.MeshStandardMaterial({
    map: cobbleMaps?.map ?? sidewalkTex,
    bumpMap: cobbleMaps?.bumpMap ?? null,
    bumpScale: 0.045,
    color: 0xf6efe2,
    roughness: 0.86,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const curbStoneMat = new THREE.MeshStandardMaterial({
    color: 0xe2ddd2,
    map: ashlarMaps?.map ?? null,
    bumpMap: ashlarMaps?.bumpMap ?? null,
    bumpScale: 0.04,
    roughness: 0.82,
    metalness: 0.02,
  });
  const islandGrassMat = new THREE.MeshStandardMaterial({
    color: 0x5eb848,
    roughness: 0.9,
    metalness: 0.0,
  });
  const palmTrunkMat = new THREE.MeshStandardMaterial({
    color: 0x9c6e44,
    roughness: 0.9,
  });
  const palmFrondMat = new THREE.MeshStandardMaterial({
    color: 0x3ea84b,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  attachHoneyWetRoadShader(asphaltMat, 'asphalt');
  attachHoneyWetRoadShader(hwyMat, 'asphalt');
  attachHoneyWetRoadShader(junctionAsphaltMat, 'junction');
  attachHoneyWetRoadShader(edgeCollarMat, 'asphalt');
  attachHoneyWetRoadShader(cobbleStreetMat, 'cobble');
  attachHoneyWetRoadShader(heidelbergCobblePlazaMat, 'cobble');
  attachHoneyWetRoadShader(plazaMat, 'plaza');
  attachHoneyWetRoadShader(paleGraniteSidewalkMat, 'sidewalk');
  attachHoneyWetRoadShader(sidewalkMat, 'sidewalk');

  disposables.push(
    asphaltMat,
    hwyMat,
    junctionAsphaltMat,
    crosswalkMat,
    countryTransitionMat,
    sandTransitionMat,
    countryMat,
    sidewalkMat,
    shoulderMat,
    sandShoulderMat,
    woodRailMat,
    parapetMat,
    abutmentMat,
    underDeckMat,
    plazaMat,
    curbStoneMat,
    islandGrassMat,
    palmTrunkMat,
    palmFrondMat
  );

  // Pre-index Road Splines & Oktoberfest Forecourt spec early so section 1 plazas avoid double-stacking
  const splines = blueprint?.roadSplines || [];
  const splineById = new Map();
  for (const sp of splines) {
    if (sp?.id) splineById.set(sp.id, sp);
  }
  const oktSpec = resolveOktoberfestPlazaSpec(blueprint, splineById);
  const skipSpurOktoberfest = Boolean(oktSpec);

  // 1) 2D Grid-Subdivided 3D Terrain-Hugging Civic Plazas + Heidelberg Cobble Plazas + Café Schwabing Terrace
  //    Eliminates 2-triangle ShapeGeometry hill-chording and unifies warm Heidelberg cobblestones at +0.04m
  //    with ZERO pale-grey concrete slabs underneath cobble paths!
  const plazas = blueprint?.plazas || [];
  const renderedCobbleCenters = [];
  const renderedCobbleIds = new Set();
  let heidelbergCobblePlazaCount = 0;

  const renderSinglePlazaPoly = (rawPts, surface, pId, pCx, pCy) => {
    const isCobble = surface === 'heidelberg_cobble';
    let effectivePts = rawPts;
    let pMinX = Infinity;
    let pMaxX = -Infinity;
    let pMinY = Infinity;
    let pMaxY = -Infinity;
    for (let i = 0; i < rawPts.length; i++) {
      const px = Number(rawPts[i].x ?? rawPts[i][0]);
      const py = Number(rawPts[i].y ?? rawPts[i][1]);
      if (px < pMinX) pMinX = px;
      if (px > pMaxX) pMaxX = px;
      if (py < pMinY) pMinY = py;
      if (py > pMaxY) pMaxY = py;
    }

    // Tuck SCHLOSS_PLAZA westward under Schloss Heidelberg's eastern gatehouse wall (x = 2.16) & eastward under schloss_auffahrt (x = 3.42)
    if (pId === 'schloss_plaza' || (Math.abs(pCx - 2.78) < 0.3 && Math.abs(pCy - 3.35) < 0.25)) {
      const sMinX = Math.min(pMinX, 2.16);
      const sMaxX = Math.max(pMaxX, 3.42);
      effectivePts = [
        { x: sMinX, y: pMinY },
        { x: sMaxX, y: pMinY },
        { x: sMaxX, y: pMaxY },
        { x: sMinX, y: pMaxY },
      ];
    } else if (Math.abs(pCx - 26.65) < 0.3 && Math.abs(pCy - 11.75) < 0.25) {
      // Tuck ALLIANZ_ESPLANADE westward under the curved oval stadium base (x = 25.92) & eastward onto ost_allee west sidewalk (27.10)
      const aMinX = Math.min(pMinX, 25.92);
      const aMaxX = Math.max(pMaxX, 27.10);
      effectivePts = [
        { x: aMinX, y: pMinY },
        { x: aMaxX, y: pMinY },
        { x: aMaxX, y: pMaxY },
        { x: aMinX, y: pMaxY },
      ];
    }

    const deckElevOffset = isCobble ? 0.052 : 0.072;
    const deckMat = isCobble ? heidelbergCobblePlazaMat : plazaMat;
    const skirtMat = isCobble ? heidelbergCobbleCurbMat : curbStoneMat;
    const uvScaleM = isCobble ? 2.4 : cobbleRepeatM;

    const geo = buildSubdividedPlazaGeometry(effectivePts, terrainElev, deckElevOffset, uvScaleM, 0.14);
    if (geo) {
      const mesh = new THREE.Mesh(geo, deckMat);
      mesh.receiveShadow = true;
      group.add(mesh);
      disposables.push(geo);
    }

    const skirtGeo = buildPlazaPerimeterCurbSkirtGeometry(effectivePts, terrainElev, deckElevOffset, 0.36, 0.14);
    if (skirtGeo) {
      const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
      skirtMesh.receiveShadow = true;
      group.add(skirtMesh);
      disposables.push(skirtGeo);
    }

    if (isCobble) {
      heidelbergCobblePlazaCount++;
      renderedCobbleCenters.push({ x: pCx, y: pCy });
      if (pId) renderedCobbleIds.add(pId);
    }
  };

  for (const pl of plazas) {
    const rawPts = pl.polygon?.points || pl.points || [];
    if (rawPts.length < 3) continue;

    let pMinX = Infinity;
    let pMaxX = -Infinity;
    let pMinY = Infinity;
    let pMaxY = -Infinity;
    for (let i = 0; i < rawPts.length; i++) {
      const px = Number(rawPts[i].x ?? rawPts[i][0]);
      const py = Number(rawPts[i].y ?? rawPts[i][1]);
      if (px < pMinX) pMinX = px;
      if (px > pMaxX) pMaxX = px;
      if (py < pMinY) pMinY = py;
      if (py > pMaxY) pMaxY = py;
    }
    const pCx = (pMinX + pMaxX) * 0.5;
    const pCy = (pMinY + pMaxY) * 0.5;
    const surface = pl.surface || pl.polygon?.surface || null;

    // Skip duplicate plain plaza deck for Oktoberfest when buildOktoberfestForecourt3D builds its diamond deck
    if (
      skipSpurOktoberfest &&
      (pl.id === 'oktoberfest_plaza' ||
        (Math.abs(pCx - oktSpec.cx) < 0.45 && Math.abs(pCy - oktSpec.cy) < 0.35))
    ) {
      continue;
    }

    // Skip generic pale plaza deck for Café Schwabing terrace (rendered dedicatedly with warm flagstone & parasols!)
    if (surface === 'cafe_terrace' || pl.id === 'cafe_schwabing_terrace') {
      continue;
    }

    renderSinglePlazaPoly(rawPts, surface, pl.id || null, pCx, pCy);
  }

  // Ensure every entry in blueprint.heidelbergCobblePlazas is rendered with unified warm Heidelberg cobble (no duplicates)
  const hdCobblePlazas = blueprint?.heidelbergCobblePlazas || [];
  for (const hcp of hdCobblePlazas) {
    const rawPts = hcp.polygon?.points || hcp.points || [];
    if (rawPts.length < 3) continue;
    const hCx = Number.isFinite(hcp.cx) ? hcp.cx : (hcp.minX + hcp.maxX) * 0.5;
    const hCy = Number.isFinite(hcp.cy) ? hcp.cy : (hcp.minY + hcp.maxY) * 0.5;
    const alreadyRendered =
      (hcp.id && renderedCobbleIds.has(hcp.id)) ||
      renderedCobbleCenters.some((c) => Math.hypot(c.x - hCx, c.y - hCy) < 0.25);
    if (alreadyRendered) {
      continue;
    }
    renderSinglePlazaPoly(rawPts, 'heidelberg_cobble', hcp.id || null, hCx, hCy);
  }

  // 1a) Warm Schwabing sandstone/flagstone terrace for Café Schwabing flush to ludwig_blvd east sidewalk
  const cafeTerrace = buildCafeSchwabingTerrace3D(
    blueprint,
    terrainElev,
    { cobbleMaps, ashlarMaps },
    disposables
  );
  if (cafeTerrace.group) {
    group.add(cafeTerrace.group);
  }

  // 1b) Modeled Terrain-Conforming 3D Entrances (ZERO horizontal BoxGeometry slabs!)
  const modeledEntrances = buildModeled3DEntrances(
    blueprint,
    splines,
    terrainElev,
    {
      cobbleMaps,
      ashlarMaps,
      stuccoMaps,
      heidelbergCobbleMat: heidelbergCobblePlazaMat,
      heidelbergSandstoneMat: heidelbergCobbleCurbMat,
    },
    disposables
  );
  if (modeledEntrances.group) {
    group.add(modeledEntrances.group);
  }
  const apronMeshCount = modeledEntrances.count;

  const isTrafficRingSpline = (sp) =>
    Boolean(sp && (sp.isRoundabout || sp.isTrafficRing || sp.id === 'marien_ring'));

  const roundabouts = blueprint?.roundabouts || [];
  const roundaboutSkipNodes = new Set();
  for (const rb of roundabouts) {
    if (Array.isArray(rb?.nodeIds)) {
      for (const id of rb.nodeIds) roundaboutSkipNodes.add(id);
    }
  }

  const isPointOnRoundaboutRing = (nx, ny, nid = null) => {
    if (nid && roundaboutSkipNodes.has(nid)) return true;
    for (const rb of roundabouts) {
      const rx = rb.x ?? rb.cx ?? rb.wx;
      const ry = rb.y ?? rb.cy ?? rb.wy;
      const islandR = rb.islandRadius ?? rb.innerRadius ?? 0.55;
      const ringOuter = rb.outerRadius ?? rb.radius ?? islandR + 0.95;
      const d = Math.hypot(nx - rx, ny - ry);
      if (d >= islandR * 0.72 && d <= ringOuter + 0.42) return true;
    }
    return false;
  };

  // Normalize road nodes from either roadGraph.nodes or blueprint.roadNodes (object or array)
  const rawNodesList = [];
  if (Array.isArray(roadGraph?.nodes) && roadGraph.nodes.length > 0) {
    for (const nd of roadGraph.nodes) {
      const nx = nd.x ?? nd[0];
      const ny = nd.y ?? nd[1];
      if (Number.isFinite(nx) && Number.isFinite(ny)) {
        rawNodesList.push({ id: nd.id, x: nx, y: ny });
      }
    }
  } else if (blueprint?.roadNodes) {
    if (Array.isArray(blueprint.roadNodes)) {
      blueprint.roadNodes.forEach((nd, idx) => {
        const nx = nd.x ?? nd[0];
        const ny = nd.y ?? nd[1];
        if (Number.isFinite(nx) && Number.isFinite(ny)) {
          rawNodesList.push({ id: nd.id || `node_${idx}`, x: nx, y: ny });
        }
      });
    } else if (typeof blueprint.roadNodes === 'object') {
      for (const [id, coord] of Object.entries(blueprint.roadNodes)) {
        const nx = coord?.x ?? coord?.[0];
        const ny = coord?.y ?? coord?.[1];
        if (Number.isFinite(nx) && Number.isFinite(ny)) {
          rawNodesList.push({ id, x: nx, y: ny });
        }
      }
    }
  }

  const pavedSplines = splines.filter((sp) => {
    if (!sp?._table?.points?.length) return false;
    if (skipSpurOktoberfest && sp.id === 'spur_oktoberfest') return false;
    return sp.style !== 'country' && sp.style !== 'sand_road';
  });
  const trafficRingSplines = pavedSplines.filter(isTrafficRingSpline);

  // Per-spline arc-length stripe cuts [s0, s1] for precise ring mouth dash openings & radial stop-bar trims
  const perSplineArcCuts = new Map();
  const addSplineArcCut = (spId, s0, s1) => {
    if (!spId || s1 - s0 <= 1e-5) return;
    let list = perSplineArcCuts.get(spId);
    if (!list) {
      list = [];
      perSplineArcCuts.set(spId, list);
    }
    list.push([s0, s1]);
  };
  const addArmOutboundCut = (arm, distTo) => {
    const L = arm.sp._table.totalLength;
    if (distTo <= 1e-5 || L <= 1e-5) return;
    if (arm.sp.closed) {
      let list = perSplineArcCuts.get(arm.sp.id);
      if (!list) {
        list = [];
        perSplineArcCuts.set(arm.sp.id, list);
      }
      pushWrappedArcCut(list, L, arm.sNode + arm.dir * distTo * 0.5, distTo * 0.5, true);
    } else if (arm.dir > 0) {
      addSplineArcCut(arm.sp.id, Math.max(0, arm.sNode), Math.min(L, arm.sNode + distTo));
    } else {
      addSplineArcCut(arm.sp.id, Math.max(0, arm.sNode - distTo), Math.min(L, arm.sNode));
    }
  };

  // Build junction node map (`degree >= 2`, excluding traffic-ring / roundabout nodes)
  const junctionNodes = new Map();
  const trafficRingNodes = []; // ring merge nodes on marien_ring, west_roundabout, east_roundabout, swm_culdesac

  for (const nd of rawNodesList) {
    const { id, x: nx, y: ny } = nd;
    const incidentSplines = [];
    for (const sp of splines) {
      if (!sp?._table?.points?.length) continue;
      if (skipSpurOktoberfest && sp.id === 'spur_oktoberfest') continue;
      const table = sp._table;
      const attachedById = Array.isArray(sp.nodes) && sp.nodes.includes(id);
      const proj = projectPointToPolyline(nx, ny, table.points);
      if (!attachedById && proj.dist > 0.24) continue;
      const l0 = table.lengths[proj.segIndex] ?? 0;
      const l1 = table.lengths[proj.segIndex + 1] ?? table.totalLength;
      const sAt = l0 + proj.t * (l1 - l0);
      incidentSplines.push({ sp, sAt, totalLength: table.totalLength });
    }

    const arms = [];
    const pavedRoadIds = new Set();
    let hasTrafficRing = false;
    for (const inc of incidentSplines) {
      const { sp, sAt, totalLength } = inc;
      const isRing = isTrafficRingSpline(sp);
      if (isRing) hasTrafficRing = true;
      const isUnpaved = sp.style === 'country' || sp.style === 'sand_road';
      if (!isUnpaved) pavedRoadIds.add(sp.id);

      const hw = sp.halfWidth ?? 0.34;
      const sw =
        sp.style === 'cobble_street'
          ? Math.max(0.08, sp.sidewalkWidth ?? 0.14)
          : sp.sidewalkWidth ?? 0.16;
      const eps = 0.22;
      if (sp.closed) {
        arms.push({ sp, sNode: sAt, dir: 1, hw, sw, isUnpaved, isRing });
        arms.push({ sp, sNode: sAt, dir: -1, hw, sw, isUnpaved, isRing });
      } else {
        if (sAt <= totalLength - eps) {
          arms.push({ sp, sNode: sAt, dir: 1, hw, sw, isUnpaved, isRing });
        }
        if (sAt >= eps) {
          arms.push({ sp, sNode: sAt, dir: -1, hw, sw, isUnpaved, isRing });
        }
      }
    }

    const deg = arms.length;
    if (deg < 2) continue;

    if (hasTrafficRing || isPointOnRoundaboutRing(nx, ny, id)) {
      let ringHw = 0.25;
      let isCuldesacRing = false;
      const ringSplinesAtNode = [];
      for (const inc of incidentSplines) {
        if (isTrafficRingSpline(inc.sp)) {
          ringHw = Math.max(ringHw, inc.sp.halfWidth ?? 0.25);
          if (inc.sp.isSwmCuldesac) isCuldesacRing = true;
          ringSplinesAtNode.push(inc);
        }
      }
      if (ringSplinesAtNode.length === 0) {
        for (const rSp of trafficRingSplines) {
          const p = projectPointToPolyline(nx, ny, rSp._table.points);
          if (p.dist <= (rSp.halfWidth ?? 0.32) + 0.28) {
            const l0 = rSp._table.lengths[p.segIndex] ?? 0;
            const l1 = rSp._table.lengths[p.segIndex + 1] ?? rSp._table.totalLength;
            ringHw = Math.max(ringHw, rSp.halfWidth ?? 0.32);
            if (rSp.isSwmCuldesac) isCuldesacRing = true;
            ringSplinesAtNode.push({ sp: rSp, sAt: l0 + p.t * (l1 - l0), totalLength: rSp._table.totalLength });
          }
        }
      }
      trafficRingNodes.push({
        id,
        x: nx,
        y: ny,
        ringHw,
        isCuldesacRing,
        ringSplinesAtNode,
        arms,
      });
      continue;
    }

    const isOktEntranceNode =
      Boolean(oktSpec) && Math.hypot(nx - 4.25, ny - oktSpec.archY) < 0.45 && pavedRoadIds.size >= 1;

    // Skip mid-road routing waypoints on a single unbroken spline (e.g. N_SIEGESTOR, N_OLYMPIA_S, N_TUM)
    if (pavedRoadIds.size < 2 && !isOktEntranceNode) continue;

    const pavedArms = arms.filter((a) => !a.isUnpaved);
    if (pavedArms.length === 0) continue;

    // Skip straight 2-arm bridge/road continuations (e.g. N_ISAR_MW into Ludwigsbrücke) so road stripes flow continuously!
    if (arms.length === 2 && pavedArms.length === 2 && !isOktEntranceNode) {
      const a0 = pavedArms[0];
      const a1 = pavedArms[1];
      const p0 = sampleByArcLength(a0.sp._table, clamp(a0.sNode + a0.dir * 0.25, 0, a0.sp._table.totalLength));
      const p1 = sampleByArcLength(a1.sp._table, clamp(a1.sNode + a1.dir * 0.25, 0, a1.sp._table.totalLength));
      const v0x = p0.x - nx;
      const v0y = p0.y - ny;
      const v1x = p1.x - nx;
      const v1y = p1.y - ny;
      const len0 = Math.hypot(v0x, v0y) || 1;
      const len1 = Math.hypot(v1x, v1y) || 1;
      const dot = (v0x * v1x + v0y * v1y) / (len0 * len1);
      if (dot < -0.84) continue;
    }

    let maxPavedHalfW = 0;
    let minPavedHalfW = Infinity;
    let maxPavedOuterW = 0;
    let minPavedOuterW = Infinity;
    let allCobble = true;
    for (const a of pavedArms) {
      if (a.hw > maxPavedHalfW) maxPavedHalfW = a.hw;
      if (a.hw < minPavedHalfW) minPavedHalfW = a.hw;
      if (a.hw + a.sw > maxPavedOuterW) maxPavedOuterW = a.hw + a.sw;
      if (a.hw + a.sw < minPavedOuterW) minPavedOuterW = a.hw + a.sw;
      if (a.sp.style !== 'cobble_street') allCobble = false;
    }

    const isCobbleSideBranchOnly =
      !allCobble &&
      !isOktEntranceNode &&
      pavedArms.filter((a) => a.sp.style !== 'cobble_street').every((a) => a.sp.id === 'ladenburger_str');
    const clearR = maxPavedHalfW + 0.10;
    const outerR = maxPavedOuterW + 0.06;
    const SUPPRESSED_CROSSWALK_NODES = new Set(['N_WEST_605', 'N_SCHWAB_N']);
    const qualifiesForCrosswalk =
      !allCobble &&
      !isCobbleSideBranchOnly &&
      !SUPPRESSED_CROSSWALK_NODES.has(id) &&
      (pavedArms.length >= 3 || isOktEntranceNode);
    junctionNodes.set(id, {
      id,
      x: nx,
      y: ny,
      degree: deg,
      pavedArms,
      allCobble,
      isCobbleSideBranchOnly,
      isOktEntranceNode,
      qualifiesForCrosswalk,
      maxPavedHalfW,
      minPavedHalfW,
      maxPavedOuterW,
      minPavedOuterW,
      clearR,
      outerR,
      trimR: clearR * 0.96,
      armPlans: [],
    });
  }

  // Global Crosswalk Spacing (`>= 1.32` world units = 13.2 m), Strict Curvature Filter (`<= 0.065 rad`),
  // Rail-Crossing Clearance (`>= 0.85u`) & Min Edge-Length (`>= 1.50`) Planner
  const placedCrosswalkCenters = [];
  const CW_HALF_DEPTH = 0.13;
  const MIN_CROSSWALK_SPLINE_LEN = 1.50;
  const MIN_CROSSWALK_SPACING = 1.32;
  const MAX_CROSSWALK_HEADING_DELTA = 0.065;
  const MIN_CROSSWALK_RAIL_CLEARANCE = 0.85;
  const railCrossingsForCw = blueprint?.railCrossings || [];

  const measureArmCrosswalkCurvature = (arm, cwDist) => {
    const table = arm.sp?._table;
    if (!table || table.totalLength <= 1e-5) return Infinity;
    const sThroat = arm.sNode + arm.dir * 0.10;
    const sMidApproach = arm.sNode + arm.dir * (cwDist * 0.55);
    const sCenter = arm.sNode + arm.dir * cwDist;
    const probeSpan = CW_HALF_DEPTH * 1.25;
    const samples = [
      sampleByArcLength(table, sThroat),
      sampleByArcLength(table, sMidApproach),
      sampleByArcLength(table, sCenter - probeSpan),
      sampleByArcLength(table, sCenter),
      sampleByArcLength(table, sCenter + probeSpan),
    ];
    let maxDelta = 0;
    for (let i = 0; i < samples.length; i++) {
      for (let j = i + 1; j < samples.length; j++) {
        const dAng = Math.abs(normalizeAngle(samples[j].angle - samples[i].angle));
        if (dAng > maxDelta) maxDelta = dAng;
      }
    }
    return maxDelta;
  };

  const canPlaceCrosswalkAt = (arm, cwDist) => {
    const sp = arm.sp;
    if (!sp || isTrafficRingSpline(sp) || sp.isBridge) return null;
    if (sp.style === 'cobble_street' || sp.style === 'highway' || sp.style === 'autobahn') return null;
    const table = sp._table;
    if (!table || table.totalLength < MIN_CROSSWALK_SPLINE_LEN) return null;

    const availLen = sp.closed ? table.totalLength * 0.5 : arm.dir > 0 ? table.totalLength - arm.sNode : arm.sNode;
    if (availLen < cwDist + CW_HALF_DEPTH + 0.22) return null;

    // Strict straight-only filter: reject any road slice curving > 0.065 rad (~3.7°)
    const headingDelta = measureArmCrosswalkCurvature(arm, cwDist);
    if (headingDelta > MAX_CROSSWALK_HEADING_DELTA) return null;

    const sm = sampleByArcLength(table, arm.sNode + arm.dir * cwDist);
    for (let i = 0; i < placedCrosswalkCenters.length; i++) {
      const prev = placedCrosswalkCenters[i];
      if (Math.hypot(sm.x - prev.x, sm.y - prev.y) < MIN_CROSSWALK_SPACING) {
        return null;
      }
    }

    // Suppress any crosswalk within 0.85u of a railway level crossing!
    for (let i = 0; i < railCrossingsForCw.length; i++) {
      const rc = railCrossingsForCw[i];
      const rx = rc.x ?? rc.wx;
      const ry = rc.y ?? rc.wy;
      if (Number.isFinite(rx) && Number.isFinite(ry) && Math.hypot(sm.x - rx, sm.y - ry) < MIN_CROSSWALK_RAIL_CLEARANCE) {
        return null;
      }
    }

    // 4-corner ring clearance check: NEVER let any corner of a crosswalk overlap a traffic ring carriageway!
    const cwHalfW = arm.hw * 0.96;
    const tx = sm.tx * arm.dir;
    const ty = sm.ty * arm.dir;
    const nx = sm.nx;
    const ny = sm.ny;
    for (const rSp of trafficRingSplines) {
      const rHw = rSp.halfWidth ?? 0.34;
      for (const sgnT of [-1, 1]) {
        for (const sgnN of [-1, 1]) {
          const cx = sm.x + tx * sgnT * CW_HALF_DEPTH + nx * sgnN * cwHalfW;
          const cy = sm.y + ty * sgnT * CW_HALF_DEPTH + ny * sgnN * cwHalfW;
          if (projectPointToPolyline(cx, cy, rSp._table.points).dist < rHw + 0.06) {
            return null;
          }
        }
      }
    }

    return { x: sm.x, y: sm.y, cwDist, headingDelta };
  };

  // Helper to scan along a radial arm away from a ring node until perpendicular distance to the ring >= targetRingDist
  const scanRadialClearDist = (arm, ringIncList, targetRingDist) => {
    const table = arm.sp._table;
    const L = table.totalLength;
    const avail = arm.sp.closed ? L * 0.5 : arm.dir > 0 ? L - arm.sNode : arm.sNode;
    const maxScan = Math.min(avail * 0.88, Math.max(targetRingDist * 3.0, 1.48));
    if (maxScan <= 0.04 || ringIncList.length === 0) return Math.min(avail, targetRingDist);
    const steps = 28;
    let lastInside = 0;
    for (let k = 0; k <= steps; k++) {
      const d = (maxScan * k) / steps;
      const sm = sampleByArcLength(table, arm.sNode + arm.dir * d);
      let minRingD = Infinity;
      for (let r = 0; r < ringIncList.length; r++) {
        const rd = projectPointToPolyline(sm.x, sm.y, ringIncList[r].sp._table.points).dist;
        if (rd < minRingD) minRingD = rd;
      }
      if (minRingD < targetRingDist) {
        lastInside = d;
      }
    }
    return Math.min(maxScan, Math.max(targetRingDist, lastInside + maxScan / steps));
  };

  // 2-pre-A) Plan ALL Traffic Ring (`marien_ring`, `west_roundabout`, `east_roundabout`, `swm_culdesac`) radial merges
  const plannedRingRadialArms = [];
  for (const rn of trafficRingNodes) {
    const isMarienRingNode = rn.ringSplinesAtNode.some((inc) => inc.sp?.id === 'marien_ring');
    const radialArms = rn.arms
      .filter((a) => !a.isUnpaved && !a.isRing)
      .sort((a, b) => b.hw - a.hw);
    if (radialArms.length === 0) continue;

    let maxRadialHw = 0;
    for (const ra of radialArms) {
      if (ra.hw > maxRadialHw) maxRadialHw = ra.hw;
    }

    // Defect 1B Rule 2: Suppress the ring's own center dash right across radial merge mouths (`within dist < radialHalfWidth * 0.85`)
    for (const rInc of rn.ringSplinesAtNode) {
      const rTable = rInc.sp._table;
      let list = perSplineArcCuts.get(rInc.sp.id);
      if (!list) {
        list = [];
        perSplineArcCuts.set(rInc.sp.id, list);
      }
      pushWrappedArcCut(list, rTable.totalLength, rInc.sAt, maxRadialHw * 0.85, Boolean(rInc.sp.closed));
    }

    // Defect 1B Rule 1 & 3: Plan radial street crosswalk (outside ring, suppressed on marien_ring oval throats!) + unmarked merge collar + dash trim
    for (const arm of radialArms) {
      let chosenCw = null;
      if (!rn.isCuldesacRing && !isMarienRingNode && arm.sp.style !== 'cobble_street') {
        const dOuter = scanRadialClearDist(arm, rn.ringSplinesAtNode, rn.ringHw + 0.08);
        // Probe straight candidate crosswalk positions cleanly outside the ring outer curb
        for (const extra of [0.24, 0.34, 0.44]) {
          const hit = canPlaceCrosswalkAt(arm, dOuter + extra);
          if (hit) {
            chosenCw = hit;
            break;
          }
        }
      }

      if (chosenCw) {
        placedCrosswalkCenters.push({ x: chosenCw.x, y: chosenCw.y, id: `${rn.id}_${arm.sp.id}` });
        const minStopTrim = scanRadialClearDist(arm, rn.ringSplinesAtNode, rn.ringHw + 0.30);
        const trimDist = Math.max(minStopTrim, chosenCw.cwDist + CW_HALF_DEPTH + 0.05);
        addArmOutboundCut(arm, trimDist);
        plannedRingRadialArms.push({
          ringNode: rn,
          arm,
          hasCrosswalk: true,
          cwCenter: chosenCw.cwDist,
          collarStart: Math.min(0.10, rn.ringHw * 0.30),
          collarEnd: Math.max(rn.ringHw + 0.04, chosenCw.cwDist - CW_HALF_DEPTH + 0.02),
          edgeCollarStart: Math.max(rn.ringHw, chosenCw.cwDist - CW_HALF_DEPTH - 0.04),
          edgeCollarEnd: trimDist + 0.03,
        });
      } else {
        const trimDist = scanRadialClearDist(arm, rn.ringSplinesAtNode, rn.ringHw + 0.10);
        addArmOutboundCut(arm, trimDist);
        plannedRingRadialArms.push({
          ringNode: rn,
          arm,
          hasCrosswalk: false,
          cwCenter: 0,
          collarStart: Math.min(0.10, rn.ringHw * 0.30),
          collarEnd: trimDist,
          edgeCollarStart: 0,
          edgeCollarEnd: 0,
        });
      }
    }
  }

  // 2-pre-B) Plan ALL non-ring urban junction crosswalks (evaluating straightest arms first so straight segments win!)
  for (const jn of junctionNodes.values()) {
    const cwProbeDist = jn.clearR + 0.22;
    const orderedArms = jn.pavedArms
      .map((arm, aIdx) => ({
        arm,
        aIdx,
        curv: measureArmCrosswalkCurvature(arm, cwProbeDist),
      }))
      .sort((u, v) => u.curv - v.curv || u.aIdx - v.aIdx);

    for (let k = 0; k < orderedArms.length; k++) {
      const { arm, aIdx } = orderedArms[k];
      let chosenCw = null;
      if (jn.qualifiesForCrosswalk) {
        chosenCw = canPlaceCrosswalkAt(arm, cwProbeDist);
      }
      if (chosenCw) {
        placedCrosswalkCenters.push({ x: chosenCw.x, y: chosenCw.y, id: `${jn.id}_${arm.sp.id}` });
        const armTrim = chosenCw.cwDist + CW_HALF_DEPTH + 0.05;
        addArmOutboundCut(arm, armTrim);
        jn.armPlans.push({ arm, aIdx, hasCrosswalk: true, cwCenter: chosenCw.cwDist, armTrim });
      } else {
        if (!jn.isCobbleSideBranchOnly) {
          addArmOutboundCut(arm, jn.clearR * 0.96);
        }
        jn.armPlans.push({ arm, aIdx, hasCrosswalk: false, cwCenter: 0, armTrim: jn.clearR * 0.96 });
      }
    }
    jn.armPlans.sort((u, v) => u.aIdx - v.aIdx);
  }

  // Non-ring junction hub circles for base stripe trimming (skip cobble-side-branch-only nodes so ladenburger_str centerline stays unbroken!)
  const nonRingStripeExclusionCircles = Array.from(junctionNodes.values())
    .filter((jn) => !jn.isCobbleSideBranchOnly)
    .map((jn) => ({
      x: jn.x,
      y: jn.y,
      trimR: jn.trimR,
    }));

  // Helper to detect paved-road contact at start (`s = 0`) or end (`s = totalLength`) of `country` / `sand_road` splines
  function detectUnpavedEndpointTrim(table, isStart) {
    const L = table.totalLength;
    const ep = isStart ? table.points[0] : table.points[table.points.length - 1];
    let bestPaved = null;
    let bestDist = Infinity;

    const inwardProbeS = isStart ? Math.min(L * 0.45, 0.12) : Math.max(L * 0.55, L - 0.12);
    const inwardPt = sampleByArcLength(table, inwardProbeS);

    for (const psp of pavedSplines) {
      const pHw = psp.halfWidth ?? 0.34;
      const pSw =
        psp.style === 'cobble_street'
          ? Math.max(0.08, psp.sidewalkWidth ?? 0.14)
          : psp.sidewalkWidth ?? 0.16;
      const proj = projectPointToPolyline(ep.x, ep.y, psp._table.points);
      if (proj.dist > pHw + pSw) continue;
      const dInward = projectPointToPolyline(inwardPt.x, inwardPt.y, psp._table.points).dist;
      if (dInward <= proj.dist + 1e-4) continue;
      if (proj.dist < bestDist) {
        bestDist = proj.dist;
        bestPaved = { sp: psp, curbHw: pHw, outerHw: pHw + pSw };
      }
    }
    if (!bestPaved) return null;

    // Trim gravel/sand ribbon cleanly right at the outer sidewalk edge (`outerHw - 0.015`), never overlapping asphalt!
    const targetOuterDist = Math.max(0.18, bestPaved.outerHw - 0.015);
    const targetCurbDist = Math.max(0.12, bestPaved.curbHw + 0.015);
    let trimS = targetOuterDist;
    let curbS = targetCurbDist;

    const maxScan = Math.min(L * 0.55, targetOuterDist * 1.55);
    const steps = 22;
    for (let k = 0; k <= steps; k++) {
      const sOff = (maxScan * k) / steps;
      const sQuery = isStart ? sOff : L - sOff;
      const sm = sampleByArcLength(table, sQuery);
      const d = projectPointToPolyline(sm.x, sm.y, bestPaved.sp._table.points).dist;
      if (d < targetCurbDist) curbS = Math.max(curbS, sOff);
      if (d < targetOuterDist) trimS = Math.max(trimS, sOff);
    }

    const clampedTrimS = Math.min(Math.max(targetOuterDist, trimS), L * 0.44);
    const clampedCurbS = Math.min(curbS, clampedTrimS * 0.86);
    return {
      pavedSpline: bestPaved.sp,
      curbHw: bestPaved.curbHw,
      outerHw: bestPaved.outerHw,
      curbS: clampedCurbS,
      trimS: clampedTrimS,
    };
  }

  // 2a) Extrude Continuous 3D Road Splines (with Traffic Ring dash openings, Cobble Streets & Unpaved Transition Aprons)
  const pierGeoShared = new THREE.CylinderGeometry(0.95, 1.25, 2.2, 8);
  const abutmentGeoShared = new THREE.BoxGeometry(0.85, 1.15, 0.85);
  ensureArchitecturalUVs(pierGeoShared, 1.0, 2.2);
  ensureArchitecturalUVs(abutmentGeoShared, 1.0, 2.2);
  const woodPostGeoShared = new THREE.CylinderGeometry(0.11, 0.13, 0.72, 6);
  disposables.push(pierGeoShared, abutmentGeoShared, woodPostGeoShared);

  let roadMeshCount = 0;
  let bridgeCount = 0;
  let transitionApronCount = 0;
  let trimmedUnpavedMouthCount = 0;

  for (const sp of splines) {
    if (skipSpurOktoberfest && sp.id === 'spur_oktoberfest') continue;
    const table = sp._table;
    if (!table || !table.points?.length) continue;
    const pts = table.points;
    const norms = table.normals;
    const isSandRoad = sp.style === 'sand_road';
    const isCountry = sp.style === 'country';
    const isCobbleStreet = sp.style === 'cobble_street';
    const isUnpaved = isSandRoad || isCountry;
    const isBridge = Boolean(sp.isBridge) && !isSandRoad;
    const isHwy = sp.style === 'highway' || sp.style === 'boulevard';
    const isRing = isTrafficRingSpline(sp);
    const hw = sp.halfWidth ?? 0.34;
    const sw = isCobbleStreet ? 0.035 : sp.sidewalkWidth ?? 0.16;

    // Modul 4.2: Stairway splines — the steep middle section is modeled as real 3D steps by
    // `buildStairways3D`; only the flat approach/plateau remainders stay as cobble ribbons.
    if (sp.isStairway) {
      const stairsForRoad = (blueprint?.stairways3D || []).filter(
        (st) => st.roadId === sp.id && Array.isArray(st.points) && st.points.length > 1
      );
      const L_st = table.totalLength;
      const N_st = 200;
      const kept = [];
      let runStart = null;
      let prevS = 0;
      for (let k = 0; k <= N_st; k++) {
        const s = (L_st * k) / N_st;
        const sm = sampleByArcLength(table, s);
        const covered = stairsForRoad.some((st) => projectPointToPolyline(sm.x, sm.y, st.points).dist < 0.02);
        if (!covered && runStart === null) runStart = k === 0 ? 0 : prevS;
        if (runStart !== null && (covered || k === N_st)) {
          if (s - runStart > 0.03) kept.push([runStart, s]);
          runStart = null;
        }
        prevS = s;
      }
      for (const [a, b] of kept) {
        const seg = sliceTableArcRange(table, a, b, 8);
        if (!seg) continue;
        const curbGeo = buildFlatRibbonGeometry(seg.pts, seg.norms, hw + sw, 0.042, 0.7, blueprint, false);
        if (curbGeo) {
          const curb = new THREE.Mesh(curbGeo, heidelbergCobbleCurbMat);
          curb.receiveShadow = true;
          group.add(curb);
          disposables.push(curbGeo);
        }
        const cobGeo = buildFlatRibbonGeometry(seg.pts, seg.norms, hw, 0.055, TILE / 2.4, blueprint, false);
        if (cobGeo) {
          const uvAttr = cobGeo.attributes?.uv;
          if (uvAttr) {
            const uScale = (hw * 2 * TILE) / 2.4;
            for (let ui = 0; ui < uvAttr.count; ui++) uvAttr.setX(ui, uvAttr.getX(ui) * uScale);
            uvAttr.needsUpdate = true;
          }
          const cob = new THREE.Mesh(cobGeo, heidelbergCobblePlazaMat);
          cob.receiveShadow = true;
          group.add(cob);
          disposables.push(cobGeo);
          roadMeshCount++;
        }
      }
      continue;
    }

    if (isUnpaved) {
      // Phase 1.5: Trim country & sand_road at paved-road contacts.
      const startTrim = !sp.closed ? detectUnpavedEndpointTrim(table, true) : null;
      const endTrim = !sp.closed ? detectUnpavedEndpointTrim(table, false) : null;
      if (startTrim) trimmedUnpavedMouthCount++;
      if (endTrim) trimmedUnpavedMouthCount++;

      if (isCountry) {
        // Modul 1.2 & v3.10: `bav_forest` extends deep under the paved asphalt hub (0.18 u) so its
        // flared gravel mouth (y = 0.0935 m > 0.060 m white sidewalk, < 0.095 m asphalt) cleanly opens
        // the white sidewalk at BOTH N_OST_510 (90° curve) & N_OST_855 with ZERO grass gap.
        const L_c = table.totalLength;
        const gStart = startTrim ? Math.min(0.18, startTrim.curbS * 0.5) : 0;
        const gEnd = endTrim ? Math.max(L_c - 0.18, L_c - endTrim.curbS * 0.5) : L_c;
        const shStart = startTrim ? Math.min(0.22, startTrim.trimS * 0.42) : 0;
        const shEnd = endTrim ? Math.max(L_c - 0.22, L_c - endTrim.trimS * 0.42) : L_c;
        const flareLenU = 0.90;
        const flareAt = (sAbs) => {
          let f = 0;
          if (startTrim) f = Math.max(f, 1 - smoothstep(0, flareLenU, sAbs - gStart));
          if (endTrim) f = Math.max(f, 1 - smoothstep(0, flareLenU, gEnd - sAbs));
          return f;
        };
        const gravelSlice = gEnd - gStart > 0.08 ? sliceTableArcRange(table, gStart, gEnd, 48) : null;
        if (gravelSlice) {
          const gravelHw = (i, accum) => hw * (1 + 0.44 * flareAt(gStart + accum));
          const roadGeo = buildFlatRibbonGeometry(gravelSlice.pts, gravelSlice.norms, gravelHw, 0.0935, 0.85, blueprint, false);
          if (roadGeo) {
            const mesh = new THREE.Mesh(roadGeo, countryMat);
            mesh.receiveShadow = true;
            group.add(mesh);
            disposables.push(roadGeo);
            roadMeshCount++;
          }
        }
        const shoulderSlice = shEnd - shStart > 0.08 ? sliceTableArcRange(table, shStart, shEnd, 48) : null;
        if (shoulderSlice) {
          const shHw = (i, accum) => hw * (1 + 0.44 * flareAt(shStart + accum)) + sw;
          const outerGeo = buildFlatRibbonGeometry(shoulderSlice.pts, shoulderSlice.norms, shHw, 0.0625, 0.7, blueprint, false);
          if (outerGeo) {
            const outer = new THREE.Mesh(outerGeo, shoulderMat);
            outer.receiveShadow = true;
            group.add(outer);
            disposables.push(outerGeo);
          }
          for (const side of [-1, 1]) {
            const skGeo = buildOffsetSideSkirtGeometry(
              shoulderSlice.pts,
              shoulderSlice.norms,
              side,
              (i, accum) => shHw(i, accum ?? 0) - 0.004,
              (i, accum) => shHw(i, accum ?? 0) + 0.055,
              0.060,
              0.018,
              3.2,
              blueprint
            );
            if (skGeo) {
              const sk = new THREE.Mesh(skGeo, forestDirtSkirtMat);
              sk.receiveShadow = true;
              group.add(sk);
              disposables.push(skGeo);
            }
          }
        }
        // Rounded granite curb-return end-stones framing the opened sidewalk corners (visual only, zero collider)
        const curbReturnGeo = new THREE.CylinderGeometry(0.18, 0.20, 0.075, 12);
        disposables.push(curbReturnGeo);
        for (const isStartMouth of [true, false]) {
          const tr = isStartMouth ? startTrim : endTrim;
          if (!tr) continue;
          const sOff = Math.min(L_c * 0.35, Math.max(0.54, tr.outerHw ?? 0.55));
          const sRet = isStartMouth ? sOff : L_c - sOff;
          const sm = sampleByArcLength(table, sRet);
          const latOff = hw * (1 + 0.44 * flareAt(sRet)) + 0.045;
          for (const side of [-1, 1]) {
            const rx = sm.x + sm.nx * side * latOff;
            const ry = sm.y + sm.ny * side * latOff;
            const stone = new THREE.Mesh(curbReturnGeo, curbStoneMat);
            stone.position.set(rx * TILE, terrainElev(rx, ry) + 0.038, ry * TILE);
            stone.receiveShadow = true;
            group.add(stone);
          }
        }
        continue;
      }

      const rawStartS = startTrim ? startTrim.trimS : 0;
      const rawEndS = endTrim ? table.totalLength - endTrim.trimS : table.totalLength;
      const sStart = Math.min(rawStartS, Math.max(0, table.totalLength - 0.06));
      const sEnd = Math.max(sStart + 0.05, rawEndS);

      const sliced = sliceTableArcRange(table, sStart, sEnd);
      if (sliced) {
        const outerGeo = buildFlatRibbonGeometry(sliced.pts, sliced.norms, hw + sw, 0.055, 0.7, blueprint, false);
        if (outerGeo) {
          const outer = new THREE.Mesh(outerGeo, sandShoulderMat);
          outer.receiveShadow = true;
          group.add(outer);
          disposables.push(outerGeo);
        }
        const roadGeo = buildFlatRibbonGeometry(sliced.pts, sliced.norms, hw, 0.095, 0.85, blueprint, false);
        if (roadGeo) {
          const mesh = new THREE.Mesh(roadGeo, sandShoulderMat);
          mesh.receiveShadow = true;
          group.add(mesh);
          disposables.push(roadGeo);
          roadMeshCount++;
        }
      }

      // Rounded 3D curb-crossover apron for the Algarve sand road (sidewalk curb -> sand)
      const buildMouthTransitionApron = (trimInfo, atStart) => {
        if (!trimInfo) return;
        const sCurb = atStart ? trimInfo.curbS : table.totalLength - trimInfo.curbS;
        const sMouth = atStart ? Math.min(table.totalLength, sStart + 0.14) : Math.max(0, sEnd - 0.14);
        const lo = Math.min(sCurb, sMouth);
        const hi = Math.max(sCurb, sMouth);
        const sub = sliceTableArcRange(table, lo, hi, 10);
        if (!sub) return;
        let aPts = sub.pts;
        let aNorms = sub.norms;
        if (!atStart) {
          aPts = aPts.slice().reverse();
          aNorms = aNorms.map((n) => ({ x: -n.x, y: -n.y })).reverse();
        }
        const totalN = aPts.length;
        const curbFlareHw = hw + sw + 0.06;
        const mouthTargetHw = hw + sw * 0.94;
        const apronGeo = buildFlatRibbonGeometry(
          aPts,
          aNorms,
          (idx) => {
            const u = idx / Math.max(1, totalN - 1);
            const bell = 1 - smoothstep(0.0, 0.82, u);
            return mouthTargetHw + (curbFlareHw - mouthTargetHw) * bell;
          },
          0.0955,
          'normalized',
          blueprint,
          false
        );
        if (apronGeo) {
          const apronMesh = new THREE.Mesh(apronGeo, sandTransitionMat);
          apronMesh.receiveShadow = true;
          group.add(apronMesh);
          disposables.push(apronGeo);
          transitionApronCount++;
        }
      };
      buildMouthTransitionApron(startTrim, true);
      buildMouthTransitionApron(endTrim, false);

      // Phase 1.5 & 2.2: Trim wooden sand_road guardrail posts & beams strictly behind sidewalks + apply terrainElev!
      if (isSandRoad) {
        const railStartS = startTrim ? Math.max(0.78, startTrim.trimS + 0.18) : 0.06;
        const railEndS = endTrim
          ? Math.max(0, table.totalLength - Math.max(0.78, endTrim.trimS + 0.18))
          : table.totalLength - 0.06;

        if (railEndS - railStartS >= 0.35) {
          const spanLen = railEndS - railStartS;
          const postCount = Math.max(2, Math.round(spanLen / 0.86));
          const railSamples = [];
          for (let i = 0; i <= postCount; i++) {
            railSamples.push(sampleByArcLength(table, railStartS + (spanLen * i) / postCount));
          }
          const railOff = hw + sw * 0.86;
          for (const side of [-1, 1]) {
            let prevTop = null;
            let prevMid = null;
            for (let k = 0; k < railSamples.length; k++) {
              const sm = railSamples[k];
              const wx = sm.x + sm.nx * side * railOff;
              const wy = sm.y + sm.ny * side * railOff;
              const px = wx * TILE;
              const pz = wy * TILE;
              const baseY = terrainElev(wx, wy) + 0.055;

              const post = new THREE.Mesh(woodPostGeoShared, woodRailMat);
              post.position.set(px, baseY + 0.34, pz);
              post.castShadow = true;
              post.receiveShadow = true;
              group.add(post);

              const curTop = new THREE.Vector3(px, baseY + 0.56, pz);
              const curMid = new THREE.Vector3(px, baseY + 0.31, pz);
              if (prevTop && prevMid) {
                const topBeam = createBeamBetween(prevTop, curTop, 0.14, 0.12, woodRailMat);
                const midBeam = createBeamBetween(prevMid, curMid, 0.12, 0.1, woodRailMat);
                if (topBeam) {
                  topBeam.castShadow = true;
                  group.add(topBeam);
                  disposables.push(topBeam.geometry);
                }
                if (midBeam) {
                  midBeam.castShadow = true;
                  group.add(midBeam);
                  disposables.push(midBeam.geometry);
                }
              }
              prevTop = curTop;
              prevMid = curMid;
            }
          }
        }
      }
      continue;
    }

    // Continuous raised sidewalk / sandstone edging ribbon underneath paved or cobble road
    const outerGeo = buildFlatRibbonGeometry(pts, norms, hw + sw, isCobbleStreet ? 0.042 : 0.06, 0.7, blueprint, isBridge);
    if (outerGeo) {
      const outer = new THREE.Mesh(outerGeo, isCobbleStreet ? heidelbergCobbleCurbMat : sidewalkMat);
      outer.receiveShadow = true;
      group.add(outer);
      disposables.push(outerGeo);
    }

    if (isCobbleStreet) {
      // Unified warm Heidelberg cobblestone carriageway matching SCHLOSS_PLAZA & aprons (2.4 m world-meter tile repeat!)
      const cobbleGeo = buildFlatRibbonGeometry(pts, norms, hw, 0.055, TILE / 2.4, blueprint, isBridge);
      if (cobbleGeo) {
        const uvAttr = cobbleGeo.attributes?.uv;
        if (uvAttr) {
          const uScale = (hw * 2 * TILE) / 2.4;
          for (let ui = 0; ui < uvAttr.count; ui++) {
            uvAttr.setX(ui, uvAttr.getX(ui) * uScale);
          }
          uvAttr.needsUpdate = true;
        }
        const mesh = new THREE.Mesh(cobbleGeo, heidelbergCobblePlazaMat);
        mesh.receiveShadow = true;
        group.add(mesh);
        disposables.push(cobbleGeo);
        roadMeshCount++;
      }
      continue;
    }

    const mat = isHwy ? hwyMat : asphaltMat;
    const extraCuts = perSplineArcCuts.get(sp.id) || [];

    if (isRing) {
      // Watertight continuous ring base (`edgeCollarMat`: #566275 asphalt + curb lines, zero center dashes across radial mouths)
      const baseRingGeo = buildFlatRibbonGeometry(pts, norms, hw, 0.0948, 0.85, blueprint, isBridge);
      if (baseRingGeo) {
        const baseMesh = new THREE.Mesh(baseRingGeo, edgeCollarMat);
        baseMesh.receiveShadow = true;
        group.add(baseMesh);
        disposables.push(baseRingGeo);
        roadMeshCount++;
      }
      // Dashed ring centerline intervals with natural openings across radial merge mouths (`dist < radialHalfWidth * 0.85`)
      const ringIntervals = computeTrimmedArcIntervals(table, null, 0, table.totalLength, extraCuts);
      for (const [sA, sB] of ringIntervals) {
        const seg = sliceTableArcRange(table, sA, sB);
        if (!seg) continue;
        const roadGeo = buildFlatRibbonGeometry(seg.pts, seg.norms, hw, 0.0952, 0.85, blueprint, isBridge);
        if (roadGeo) {
          const mesh = new THREE.Mesh(roadGeo, mat);
          mesh.receiveShadow = true;
          group.add(mesh);
          disposables.push(roadGeo);
          roadMeshCount++;
        }
      }
    } else {
      const keptIntervals = computeTrimmedArcIntervals(
        table,
        nonRingStripeExclusionCircles,
        0,
        table.totalLength,
        extraCuts
      );
      for (const [sA, sB] of keptIntervals) {
        const seg = sliceTableArcRange(table, sA, sB);
        if (!seg) continue;
        const roadGeo = buildFlatRibbonGeometry(seg.pts, seg.norms, hw, 0.095, 0.85, blueprint, isBridge);
        if (roadGeo) {
          const mesh = new THREE.Mesh(roadGeo, mat);
          mesh.receiveShadow = true;
          group.add(mesh);
          disposables.push(roadGeo);
          roadMeshCount++;
        }
      }
    }

    // Watertight arched bridge side parapets, abutment pillars, under-deck & stone piers
    if (isBridge) {
      bridgeCount++;
      // Modul 3.1: Bridgehead clearance — parapets, Brückenköpfe & under-deck stop BEFORE the
      // carriageway + sidewalk corridor (hw + sw + 0.035) of every other road meeting the bridge.
      const otherRoads = splines.filter(
        (o) => o !== sp && o._table?.points?.length > 1 && o.style !== 'country' && o.style !== 'sand_road' && !o.isStairway
      );
      const isClearOfOtherRoads = (x, y) => {
        for (const o of otherRoads) {
          const lim = (o.halfWidth ?? 0.34) + (o.sidewalkWidth ?? 0.16) + 0.035 + 0.025;
          if (projectPointToPolyline(x, y, o._table.points).dist < lim) return false;
        }
        return true;
      };
      const L_br = table.totalLength;
      const findClearS = (sideOff, fromStart) => {
        const steps = 120;
        for (let k = 0; k <= steps; k++) {
          const sOff = (L_br * 0.45 * k) / steps;
          const sQ = fromStart ? sOff : L_br - sOff;
          const sm = sampleByArcLength(table, sQ);
          if (isClearOfOtherRoads(sm.x + sm.nx * sideOff, sm.y + sm.ny * sideOff)) return sQ;
        }
        return fromStart ? L_br * 0.45 : L_br * 0.55;
      };
      const sideSpans = {};
      for (const side of [-1, 1]) {
        const off = side * (hw + sw + 0.015);
        sideSpans[side] = [findClearS(off, true), findClearS(off, false)];
      }
      const deckStartS = Math.min(sideSpans[-1][0], sideSpans[1][0]);
      const deckEndS = Math.max(sideSpans[-1][1], sideSpans[1][1]);

      for (const side of [-1, 1]) {
        const sideOffset = side * (hw + sw + 0.038);
        const [sA, sB] = sideSpans[side];
        const span = sB - sA > 0.2 ? sliceTableArcRange(table, sA, sB, 24) : null;
        if (!span) continue;
        const sPts = span.pts;
        const sNorms = span.norms;
        const startPt = sPts[0];
        const startNext = sPts[Math.min(1, sPts.length - 1)];
        const endPt = sPts[sPts.length - 1];
        const endPrev = sPts[Math.max(0, sPts.length - 2)];
        const startYaw = -Math.atan2(startNext.y - startPt.y, startNext.x - startPt.x);
        const endYaw = -Math.atan2(endPt.y - endPrev.y, endPt.x - endPrev.x);
        const startElev = Math.max(terrainElev(startPt.x, startPt.y), HeightField.getGroundElevation(startPt.x, startPt.y, blueprint));
        const endElev = Math.max(terrainElev(endPt.x, endPt.y), HeightField.getGroundElevation(endPt.x, endPt.y, blueprint));
        const pGeo = buildBridgeParapetGeometry(sPts, sNorms, sideOffset, 0.92, 0.065, blueprint);
        if (pGeo) {
          const wall = new THREE.Mesh(pGeo, parapetMat);
          wall.castShadow = true;
          wall.receiveShadow = true;
          group.add(wall);
          disposables.push(pGeo);
        }

        // Slim sandstone Eckpfosten (corner posts) terminating each trimmed parapet run outside the sidewalk
        const nStart = sNorms[0] || { x: 0, y: 1 };
        const nEnd = sNorms[sNorms.length - 1] || nStart;
        const startAbut = new THREE.Mesh(abutmentGeoShared, abutmentMat);
        startAbut.scale.set(0.38, 0.96, 0.38);
        startAbut.position.set(
          (startPt.x + nStart.x * sideOffset) * TILE,
          startElev + 0.44,
          (startPt.y + nStart.y * sideOffset) * TILE
        );
        startAbut.rotation.y = startYaw;
        startAbut.castShadow = true;
        startAbut.receiveShadow = true;
        group.add(startAbut);

        const endAbut = new THREE.Mesh(abutmentGeoShared, abutmentMat);
        endAbut.scale.set(0.38, 0.96, 0.38);
        endAbut.position.set(
          (endPt.x + nEnd.x * sideOffset) * TILE,
          endElev + 0.44,
          (endPt.y + nEnd.y * sideOffset) * TILE
        );
        endAbut.rotation.y = endYaw;
        endAbut.castShadow = true;
        endAbut.receiveShadow = true;
        group.add(endAbut);
      }
      const deckSlice = deckEndS - deckStartS > 0.2 ? sliceTableArcRange(table, deckStartS, deckEndS, 24) : null;
      const deckGeo = deckSlice ? buildFlatRibbonGeometry(deckSlice.pts, deckSlice.norms, hw + sw, -0.35, 0.4, blueprint, true) : null;
      if (deckGeo) {
        const deck = new THREE.Mesh(deckGeo, underDeckMat);
        group.add(deck);
        disposables.push(deckGeo);
      }
      // Stone bridge piers seated well beneath underDeck (-0.35 m) so top cap (-0.38 m) never pierces the bridge deck
      const pierStep = Math.max(2.2, table.totalLength / 4);
      for (let s = pierStep * 0.5; s < table.totalLength - 0.5; s += pierStep) {
        const sample = sampleByArcLength(table, s);
        const pier = new THREE.Mesh(pierGeoShared, underDeckMat);
        pier.position.set(sample.x * TILE, -1.48, sample.y * TILE);
        pier.receiveShadow = true;
        group.add(pier);
      }
    }
  }

  // 2b) Roundabouts (`west_roundabout`, `east_roundabout`, `swm_culdesac`) with Phase 2.2 terrainElev
  const blueprintTrees = blueprint?.trees || [];
  for (const rb of roundabouts) {
    const cx = rb.x ?? rb.cx ?? rb.wx;
    const cy = rb.y ?? rb.cy ?? rb.wy;
    if (!Number.isFinite(cx) || !Number.isFinite(cy)) continue;
    const rbElev = terrainElev(cx, cy);
    const islandR = rb.islandRadius ?? rb.innerRadius ?? 0.55;
    const islandRm = Math.max(1.2, islandR * TILE);

    // Raised pale stone curb ring
    const curbOuter = islandRm + 0.34;
    const curbInner = Math.max(0.3, islandRm - 0.24);
    const curbShape = new THREE.Shape();
    curbShape.absarc(0, 0, curbOuter, 0, Math.PI * 2, false);
    const curbHole = new THREE.Path();
    curbHole.absarc(0, 0, curbInner, 0, Math.PI * 2, true);
    curbShape.holes.push(curbHole);
    const curbGeo = new THREE.ExtrudeGeometry(curbShape, {
      depth: 0.14,
      bevelEnabled: false,
      curveSegments: 32,
    });
    curbGeo.rotateX(-Math.PI / 2);
    const curbMesh = new THREE.Mesh(curbGeo, curbStoneMat);
    curbMesh.position.set(cx * TILE, rbElev + 0.04, cy * TILE);
    curbMesh.receiveShadow = true;
    curbMesh.castShadow = true;
    group.add(curbMesh);
    disposables.push(curbGeo);

    // Slightly raised emerald grass center island
    const islandGeo = new THREE.CylinderGeometry(Math.max(0.5, islandRm - 0.18), Math.max(0.6, islandRm - 0.08), 0.12, 32);
    const islandMesh = new THREE.Mesh(islandGeo, islandGrassMat);
    islandMesh.position.set(cx * TILE, rbElev + 0.11, cy * TILE);
    islandMesh.receiveShadow = true;
    group.add(islandMesh);
    disposables.push(islandGeo);

    // Add graceful mini palm placeholder on the two Algarve islands if not already covered by `blueprint.trees`
    const hasNearbyTree = blueprintTrees.some((t) => {
      const tx = t.x ?? t.wx;
      const ty = t.y ?? t.wy;
      return Number.isFinite(tx) && Number.isFinite(ty) && Math.hypot(tx - cx, ty - cy) <= islandR + 0.35;
    });
    const isAlgarveRoundabout =
      rb.id === 'west_roundabout' || rb.id === 'east_roundabout' || rb.biome === 'algarve' || rb.hasPalm || cy > 16;
    if (!hasNearbyTree) {
      if (isAlgarveRoundabout) {
        const palm = createMiniPalmPlaceholder(palmTrunkMat, palmFrondMat);
        palm.position.set(cx * TILE, rbElev + 0.16, cy * TILE);
        palm.traverse((o) => {
          if (o.isMesh && o.geometry) disposables.push(o.geometry);
        });
        group.add(palm);
      } else {
        const bushGeo = new THREE.DodecahedronGeometry(Math.min(1.15, islandRm * 0.36), 1);
        const bush = new THREE.Mesh(bushGeo, palmFrondMat);
        bush.scale.set(1.1, 0.72, 1.1);
        bush.position.set(cx * TILE, rbElev + 0.56, cy * TILE);
        bush.castShadow = true;
        bush.receiveShadow = true;
        group.add(bush);
        disposables.push(bushGeo);
      }
    }
  }

  // 2b-bis) Round Wendehammer Cul-de-Sac Turning Circles (`blueprint.culDeSacCircles`, e.g. Spielplatz West)
  const culDeSacCircles = blueprint?.culDeSacCircles || [];
  let culDeSacCount = 0;
  for (const c of culDeSacCircles) {
    const cx = Number(c.cx ?? c.x);
    const cy = Number(c.cy ?? c.y);
    const rad = Number(c.radius) || 0.52;
    const swW = Number.isFinite(Number(c.sidewalkWidth)) ? Number(c.sidewalkWidth) : 0.16;
    if (!Number.isFinite(cx) || !Number.isFinite(cy) || rad <= 0.1) continue;

    // Rounded outer sidewalk curb disk matching spur_spielplatz_w's sidewalk elevation (0.06)
    const outerSidewalkGeo = buildTerrainDiscGeometry(cx, cy, rad + swW, 36, 0.0595, terrainElev, 0.25);
    const outerSidewalkMesh = new THREE.Mesh(outerSidewalkGeo, sidewalkMat);
    outerSidewalkMesh.receiveShadow = true;
    group.add(outerSidewalkMesh);
    disposables.push(outerSidewalkGeo);

    // Clean round paved asphalt turning-circle disk seamlessly joined to spur_spielplatz_w (zero seam flicker via polygonOffset)
    const innerAsphaltGeo = buildTerrainDiscGeometry(cx, cy, rad, 36, 0.0954, terrainElev, 0.25);
    const innerAsphaltMesh = new THREE.Mesh(innerAsphaltGeo, junctionAsphaltMat);
    innerAsphaltMesh.receiveShadow = true;
    group.add(innerAsphaltMesh);
    disposables.push(innerAsphaltGeo);

    // Subtle crisp white outer curb edge ring (matches painted edge lines along spur_spielplatz_w!)
    const rimRm = rad * TILE;
    const rimShape = new THREE.Shape();
    rimShape.absarc(0, 0, Math.max(0.3, rimRm - 0.12), 0, Math.PI * 2, false);
    const rimHole = new THREE.Path();
    rimHole.absarc(0, 0, Math.max(0.2, rimRm - 0.24), 0, Math.PI * 2, true);
    rimShape.holes.push(rimHole);
    const rimGeo = new THREE.ShapeGeometry(rimShape, 36);
    rimGeo.rotateX(-Math.PI / 2);
    const rimMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    rimMesh.position.set(cx * TILE, terrainElev(cx, cy) + 0.098, cy * TILE);
    group.add(rimMesh);
    disposables.push(rimGeo, rimMat);
    culDeSacCount++;
  }

  // 2b-ter) Flared Gravel Bellmouth Junctions (`blueprint.flaredJunctions`, e.g. bav_forest -> ost_allee at N_OST_855)
  const flaredJunctions = blueprint?.flaredJunctions || [];
  let flaredJunctionCount = 0;
  for (const fj of flaredJunctions) {
    const roadSp = fj.roadId ? splineById.get(fj.roadId) : null;
    // v3.9: country lanes (`bav_forest`) flare inside their own gravel ribbon — no separate bellmouth quad
    if (roadSp?.style === 'country') continue;
    const table = roadSp?._table;
    if (!table || !table.points?.length) continue;
    const fx = Number(fj.x);
    const fy = Number(fj.y);
    if (!Number.isFinite(fx) || !Number.isFinite(fy)) continue;

    const pStart = table.points[0];
    const pEnd = table.points[table.points.length - 1];
    const dStart = Math.hypot(pStart.x - fx, pStart.y - fy);
    const dEnd = Math.hypot(pEnd.x - fx, pEnd.y - fy);
    const atStart = dStart <= dEnd;
    if (Math.min(dStart, dEnd) > 0.65) continue;

    const rHw = roadSp.halfWidth ?? 0.33;
    const flareRadius = clamp(Number(fj.radius) || 0.72, 0.56, 0.95);
    const flareLen = clamp(flareRadius * 1.95, 1.15, 1.68);
    // Start inside the paved road edge (0.38u from node center) so bellmouth overlaps asphalt throat seamlessly!
    const startOffsetS = 0.38;
    const endOffsetS = Math.min(table.totalLength * 0.45, startOffsetS + flareLen);
    const lo = atStart ? startOffsetS : Math.max(0, table.totalLength - endOffsetS);
    const hi = atStart ? endOffsetS : Math.max(0, table.totalLength - startOffsetS);
    const sub = sliceTableArcRange(table, lo, hi, 18);
    if (!sub) continue;

    let fPts = sub.pts;
    let fNorms = sub.norms;
    if (!atStart) {
      fPts = fPts.slice().reverse();
      fNorms = fNorms.map((n) => ({ x: -n.x, y: -n.y })).reverse();
    }
    const nPts = fPts.length;
    const throatHw = flareRadius * 1.12; // organic wide flared mouth blending smoothly into ost_allee!
    const tailHw = rHw + 0.03;
    const bellGeo = buildFlatRibbonGeometry(
      fPts,
      fNorms,
      (idx) => {
        const u = idx / Math.max(1, nPts - 1);
        // Smooth concave trumpet fillet curve: broad at asphalt edge, graceful tangent into gravel lane
        const fillet = Math.pow(1 - smoothstep(0.0, 0.92, u), 1.85);
        return tailHw + (throatHw - tailHw) * fillet;
      },
      0.0958,
      'normalized',
      blueprint,
      false
    );
    if (bellGeo) {
      const bellMesh = new THREE.Mesh(bellGeo, flaredBellmouthMat);
      bellMesh.receiveShadow = true;
      group.add(bellMesh);
      disposables.push(bellGeo);
      flaredJunctionCount++;
    }
  }

  // Helper to slice an outbound radial or junction arm from `distFrom` to `distTo`
  const extractOutboundArmSlice = (arm, distFrom, distTo, minSamples = 0) => {
    const table = arm.sp._table;
    const L = table.totalLength;
    if (L <= 1e-5 || distTo - distFrom < 0.02) return null;

    if (arm.sp.closed) {
      const steps = Math.max(minSamples || 6, 6);
      const pts = [];
      const norms = [];
      for (let i = 0; i <= steps; i++) {
        const d = distFrom + ((distTo - distFrom) * i) / steps;
        const s = arm.sNode + arm.dir * d;
        const sm = sampleByArcLength(table, s);
        pts.push({ x: sm.x, y: sm.y });
        norms.push(arm.dir > 0 ? { x: sm.nx, y: sm.ny } : { x: -sm.nx, y: -sm.ny });
      }
      return { pts, norms };
    }

    if (arm.dir > 0) {
      const sA = clamp(arm.sNode + distFrom, 0, L);
      const sB = clamp(arm.sNode + distTo, 0, L);
      return sliceTableArcRange(table, sA, sB, minSamples);
    }
    const sA = clamp(arm.sNode - distTo, 0, L);
    const sB = clamp(arm.sNode - distFrom, 0, L);
    const sub = sliceTableArcRange(table, sA, sB, minSamples);
    if (!sub) return null;
    return {
      pts: sub.pts.slice().reverse(),
      norms: sub.norms.map((n) => ({ x: -n.x, y: -n.y })).reverse(),
    };
  };

  let junctionCount = 0;
  let crosswalkCount = 0;

  // 2c) Traffic Ring & `marien_ring` Radial Merge Collars + Radial Crosswalks (ZERO crosswalks on circulating ring!)
  for (let pIdx = 0; pIdx < plannedRingRadialArms.length; pIdx++) {
    const plan = plannedRingRadialArms[pIdx];
    const { arm, hasCrosswalk, cwCenter, collarStart, collarEnd, edgeCollarStart, edgeCollarEnd } = plan;
    if (arm.sp.style === 'cobble_street') continue;
    const isArmBridge = Boolean(arm.sp.isBridge);

    // Unmarked asphalt merge collar from ring outer throat out to stop bar / merge exit
    const mergeSlice = extractOutboundArmSlice(arm, collarStart, collarEnd, 6);
    if (mergeSlice) {
      const cGeo = buildFlatRibbonGeometry(
        mergeSlice.pts,
        mergeSlice.norms,
        arm.hw,
        0.0964 + (pIdx % 3) * 0.0002,
        0.85,
        blueprint,
        isArmBridge
      );
      if (cGeo) {
        const cMesh = new THREE.Mesh(cGeo, junctionAsphaltMat);
        cMesh.receiveShadow = true;
        group.add(cMesh);
        disposables.push(cGeo);
      }
    }

    if (hasCrosswalk) {
      const edgeSlice = extractOutboundArmSlice(arm, edgeCollarStart, edgeCollarEnd, 5);
      if (edgeSlice) {
        const eGeo = buildFlatRibbonGeometry(
          edgeSlice.pts,
          edgeSlice.norms,
          arm.hw,
          0.0958,
          0.85,
          blueprint,
          isArmBridge
        );
        if (eGeo) {
          const eMesh = new THREE.Mesh(eGeo, edgeCollarMat);
          eMesh.receiveShadow = true;
          group.add(eMesh);
          disposables.push(eGeo);
        }
      }

      const cwCenterSm = sampleByArcLength(arm.sp._table, arm.sNode + arm.dir * cwCenter);
      const cwDirX = cwCenterSm.tx * arm.dir;
      const cwDirY = cwCenterSm.ty * arm.dir;
      const cwNormX = -cwDirY;
      const cwNormY = cwDirX;
      const cwPts = [
        { x: cwCenterSm.x - cwDirX * CW_HALF_DEPTH, y: cwCenterSm.y - cwDirY * CW_HALF_DEPTH },
        { x: cwCenterSm.x, y: cwCenterSm.y },
        { x: cwCenterSm.x + cwDirX * CW_HALF_DEPTH, y: cwCenterSm.y + cwDirY * CW_HALF_DEPTH },
      ];
      const cwNorms = [
        { x: cwNormX, y: cwNormY },
        { x: cwNormX, y: cwNormY },
        { x: cwNormX, y: cwNormY },
      ];
      const cwGeo = buildFlatRibbonGeometry(
        cwPts,
        cwNorms,
        arm.hw * 0.96,
        0.0985,
        'normalized',
        blueprint,
        false
      );
      if (cwGeo) {
        const cwMesh = new THREE.Mesh(cwGeo, crosswalkMat);
        cwMesh.receiveShadow = true;
        group.add(cwMesh);
        disposables.push(cwGeo);
        crosswalkCount++;
      }
    }
  }

  // 3) Non-Ring Urban Junction Hubs (`hubRadiusW <= minPavedHalfW * 0.96`, ZERO oversized sidewalk discs!)
  for (const jn of junctionNodes.values()) {
    junctionCount++;
    // Keep ladenburger_str's continuous asphalt & dashed centerline completely unbroken across cobble side-branch T-junctions
    if (jn.isCobbleSideBranchOnly) continue;

    // Defect 1A Fix: NO circular sidewalk disc (`swGeo`) at junctions! Road sidewalk ribbons already overlap underneath,
    // and keeping hubRadiusW <= minPavedHalfW * 0.96 strictly inside the carriageway guarantees ZERO semicircular bulges!
    const hubRadiusW = jn.minPavedHalfW * 0.96;
    const hubGeo = buildTerrainDiscGeometry(jn.x, jn.y, hubRadiusW, 24, 0.0972, terrainElev, 0.25);
    const hubMesh = new THREE.Mesh(hubGeo, jn.allCobble ? cobbleStreetMat : junctionAsphaltMat);
    hubMesh.receiveShadow = true;
    group.add(hubMesh);
    disposables.push(hubGeo);

    const collarReach = jn.clearR * 0.98;
    for (let i = 0; i < jn.armPlans.length; i++) {
      const { arm, aIdx, hasCrosswalk, cwCenter, armTrim } = jn.armPlans[i];
      if (arm.sp.style === 'cobble_street') continue;
      const isArmBridge = Boolean(arm.sp.isBridge);

      const collarSlice = extractOutboundArmSlice(arm, 0, collarReach, 6);
      if (collarSlice) {
        const startHw = arm.hw > jn.minPavedHalfW ? Math.max(jn.minPavedHalfW, arm.hw * 0.96) : arm.hw;
        const cTotal = collarSlice.pts.length;
        const cGeo = buildFlatRibbonGeometry(
          collarSlice.pts,
          collarSlice.norms,
          (idx) => {
            const t = smoothstep(0, 0.35, idx / Math.max(1, cTotal - 1));
            return startHw + (arm.hw - startHw) * t;
          },
          0.0963 + (aIdx % 4) * 0.0002,
          0.85,
          blueprint,
          isArmBridge
        );
        if (cGeo) {
          const cMesh = new THREE.Mesh(cGeo, junctionAsphaltMat);
          cMesh.receiveShadow = true;
          group.add(cMesh);
          disposables.push(cGeo);
        }
      }

      if (hasCrosswalk) {
        const edgeSlice = extractOutboundArmSlice(arm, jn.clearR * 0.9, armTrim + 0.03, 5);
        if (edgeSlice) {
          const eGeo = buildFlatRibbonGeometry(
            edgeSlice.pts,
            edgeSlice.norms,
            arm.hw,
            0.0958,
            0.85,
            blueprint,
            isArmBridge
          );
          if (eGeo) {
            const eMesh = new THREE.Mesh(eGeo, edgeCollarMat);
            eMesh.receiveShadow = true;
            group.add(eMesh);
            disposables.push(eGeo);
          }
        }

        const cwCenterSm = sampleByArcLength(arm.sp._table, arm.sNode + arm.dir * cwCenter);
        const cwDirX = cwCenterSm.tx * arm.dir;
        const cwDirY = cwCenterSm.ty * arm.dir;
        const cwNormX = -cwDirY;
        const cwNormY = cwDirX;
        const cwPts = [
          { x: cwCenterSm.x - cwDirX * CW_HALF_DEPTH, y: cwCenterSm.y - cwDirY * CW_HALF_DEPTH },
          { x: cwCenterSm.x, y: cwCenterSm.y },
          { x: cwCenterSm.x + cwDirX * CW_HALF_DEPTH, y: cwCenterSm.y + cwDirY * CW_HALF_DEPTH },
        ];
        const cwNorms = [
          { x: cwNormX, y: cwNormY },
          { x: cwNormX, y: cwNormY },
          { x: cwNormX, y: cwNormY },
        ];
        const cwGeo = buildFlatRibbonGeometry(
          cwPts,
          cwNorms,
          arm.hw * 0.96,
          0.0985,
          'normalized',
          blueprint,
          false
        );
        if (cwGeo) {
          const cwMesh = new THREE.Mesh(cwGeo, crosswalkMat);
          cwMesh.receiveShadow = true;
          group.add(cwMesh);
          disposables.push(cwGeo);
          crosswalkCount++;
        }
      }
    }
  }

  // 3b) Phase 1.3 — 3D Oktoberfest Festplatz Forecourt (`buildOktoberfestForecourt3D`)
  const oktForecourt = buildOktoberfestForecourt3D(
    blueprint,
    splineById,
    terrainElev,
    { cobbleMaps, woodMaps, ashlarMaps, metalMaps },
    disposables
  );
  if (oktForecourt.group) {
    group.add(oktForecourt.group);
  }

  // 3c) Modul 4 — Modeled 3D stairways, Heidelberg sandstone bastion walls & Modul 3.2 subway bays
  const stairways3D = buildStairways3D(blueprint, terrainElev, { cobbleMaps, plazaMat }, disposables);
  if (stairways3D.group) group.add(stairways3D.group);
  const bastionWalls3D = buildHeidelbergBastionWalls3D(blueprint, terrainElev, disposables);
  if (bastionWalls3D.group) group.add(bastionWalls3D.group);
  const subwayBays3D = buildSubwayBays3D(blueprint, terrainElev, { sidewalkMat }, disposables);
  if (subwayBays3D.group) group.add(subwayBays3D.group);

  // 4) Curved Munich S-Bahn Track Bed (ballast, sleepers, twin steel rails) + steel truss bridge + crossings + Viehhof station + live 3D S-Bahn train
  const railTable = blueprint?.railSpline?._table;
  let sbahnMesh = null;
  if (railTable && railTable.points?.length > 1) {
    const ballastMat = new THREE.MeshStandardMaterial({ color: 0x7c7b77, roughness: 0.96 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.85 });
    const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x5d4632, roughness: 0.9 });
    disposables.push(ballastMat, railMat, sleeperMat);

    const ballastGeo = buildFlatRibbonGeometry(railTable.points, railTable.normals, 0.24, 0.06, 1.0, blueprint, false);
    if (ballastGeo) {
      const ballast = new THREE.Mesh(ballastGeo, ballastMat);
      ballast.receiveShadow = true;
      group.add(ballast);
      disposables.push(ballastGeo);
    }

    for (const off of [-0.075, 0.075]) {
      const railPts = offsetPolyline(railTable.points, railTable.normals, off);
      const rGeo = buildFlatRibbonGeometry(railPts, railTable.normals, 0.018, 0.145, 1.0, blueprint, false);
      if (rGeo) {
        group.add(new THREE.Mesh(rGeo, railMat));
        disposables.push(rGeo);
      }
    }

    const sleeperCount = Math.floor(railTable.totalLength * 5.2);
    const sleeperGeo = new THREE.BoxGeometry(2.6, 0.08, 0.36);
    const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, Math.max(1, sleeperCount));
    sleepers.receiveShadow = true;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < sleeperCount; i++) {
      const sp = sampleByArcLength(railTable, (i / Math.max(1, sleeperCount - 1)) * railTable.totalLength);
      dummy.position.set(sp.x * TILE, terrainElev(sp.x, sp.y) + 0.095, sp.y * TILE);
      dummy.rotation.set(0, -sp.angle + Math.PI * 0.5, 0);
      dummy.updateMatrix();
      sleepers.setMatrixAt(i, dummy.matrix);
    }
    sleepers.instanceMatrix.needsUpdate = true;
    sleepers.frustumCulled = false;
    group.add(sleepers);
    disposables.push(sleeperGeo);

    // Load articulated Munich S-Bahn twin railcar GLB
    if (gltfLoader) {
      gltfLoader.load(
        './assets/models/transit/sbahn_munich.glb',
        (gltf) => {
          sbahnMesh = gltf.scene;
          applyPalworldStyle(sbahnMesh, 'car', { rimStrength: 0.18 });
          sbahnMesh.scale.setScalar(0.86);
          group.add(sbahnMesh);
        },
        undefined,
        () => {}
      );
    }
  }

  // 4b) Steel Truss Railway Bridge Span over Isar (`blueprint.railBridgeSpan`)
  const railBridgeRawPts = blueprint?.railBridgeSpan?.points || blueprint?.railBridgeSpan?.controlPoints || [];
  if (railBridgeRawPts.length > 1) {
    const rbPts = railBridgeRawPts.map((p) => ({ x: p.x ?? p[0], y: p.y ?? p[1] }));
    const rbNorms =
      Array.isArray(blueprint.railBridgeSpan.normals) && blueprint.railBridgeSpan.normals.length === rbPts.length
        ? blueprint.railBridgeSpan.normals
        : computePolylineNormals(rbPts);

    const steelDeckMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.56, metalness: 0.65 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.72 });
    const trussAccentMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.48, metalness: 0.42 });
    disposables.push(steelDeckMat, steelMat, trussAccentMat);

    // Dark slate-blue steel deck ribbon beneath the track
    const deckGeo = buildFlatRibbonGeometry(rbPts, rbNorms, 0.30, 0.015, 0.8, blueprint, false);
    if (deckGeo) {
      const deckMesh = new THREE.Mesh(deckGeo, steelDeckMat);
      deckMesh.receiveShadow = true;
      group.add(deckMesh);
      disposables.push(deckGeo);
    }
    const underGeo = buildFlatRibbonGeometry(rbPts, rbNorms, 0.30, -0.34, 0.5, blueprint, false);
    if (underGeo) {
      const underMesh = new THREE.Mesh(underGeo, steelDeckMat);
      group.add(underMesh);
      disposables.push(underGeo);
    }

    // Side steel girder walls (watertight outward winding)
    for (const side of [-1, 1]) {
      const girderGeo = buildBridgeParapetGeometry(rbPts, rbNorms, side * 0.30, 0.14, 0.045, blueprint);
      if (girderGeo) {
        const girder = new THREE.Mesh(girderGeo, steelDeckMat);
        girder.castShadow = true;
        girder.receiveShadow = true;
        group.add(girder);
        disposables.push(girderGeo);
      }
    }

    // Angled side truss beams with bold red-orange top chord accents
    const trussOff = 0.32;
    const deckY = 0.06;
    const topY = 1.62;
    for (const side of [-1, 1]) {
      for (let i = 0; i < rbPts.length - 1; i++) {
        const p0 = rbPts[i];
        const p1 = rbPts[i + 1];
        const n0 = rbNorms[i];
        const n1 = rbNorms[i + 1];

        const b0 = new THREE.Vector3((p0.x + n0.x * side * trussOff) * TILE, deckY, (p0.y + n0.y * side * trussOff) * TILE);
        const b1 = new THREE.Vector3((p1.x + n1.x * side * trussOff) * TILE, deckY, (p1.y + n1.y * side * trussOff) * TILE);
        const t0 = new THREE.Vector3(b0.x, topY, b0.z);
        const t1 = new THREE.Vector3(b1.x, topY, b1.z);

        const members = [
          createBeamBetween(b0, b1, 0.22, 0.22, steelMat),
          createBeamBetween(t0, t1, 0.26, 0.24, trussAccentMat),
          createBeamBetween(b0, t0, 0.18, 0.18, steelMat),
          createBeamBetween(i % 2 === 0 ? b0 : t0, i % 2 === 0 ? t1 : b1, 0.15, 0.15, steelMat),
        ];
        if (i === rbPts.length - 2) {
          members.push(createBeamBetween(b1, t1, 0.18, 0.18, steelMat));
        }
        for (const m of members) {
          if (!m) continue;
          m.castShadow = true;
          group.add(m);
          disposables.push(m.geometry);
        }
      }
    }

    // Two stone piers seated well beneath the railway bridge span (top cap at -0.38 m)
    for (const frac of [0.3, 0.7]) {
      const idx = Math.min(rbPts.length - 1, Math.round(frac * (rbPts.length - 1)));
      const p = rbPts[idx];
      const pier = new THREE.Mesh(pierGeoShared, underDeckMat);
      pier.position.set(p.x * TILE, -1.48, p.y * TILE);
      pier.receiveShadow = true;
      group.add(pier);
    }
  }

  // 4c) Phase 2.3 — Flush, Skew-Aware, Road-Width-Matched 3D Railroad Crossings (`blueprint.railCrossings`)
  const railCrossings = blueprint?.railCrossings || [];
  let railCrossingCount = 0;
  if (railCrossings.length > 0) {
    const padMat = new THREE.MeshStandardMaterial({
      map: crossingPadTex,
      bumpMap: stuccoMaps?.bumpMap ?? null,
      bumpScale: 0.015,
      roughness: 0.86,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    const rampAsphaltMat = new THREE.MeshStandardMaterial({
      color: 0x8f9bad,
      map: junctionAsphaltTex,
      bumpMap: stuccoMaps?.bumpMap ?? null,
      bumpScale: 0.014,
      roughness: 0.88,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const pedWalkPadMat = new THREE.MeshStandardMaterial({
      color: 0xdad4c8,
      map: sidewalkTex,
      bumpMap: cobbleMaps?.bumpMap ?? null,
      bumpScale: 0.025,
      roughness: 0.86,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.65 });
    const barrierArmMat = new THREE.MeshStandardMaterial({ map: barrierStripeTex, roughness: 0.48 });

    const poleGeo = new THREE.CylinderGeometry(0.08, 0.09, 2.25, 8);
    const barrierPostGeo = new THREE.BoxGeometry(0.24, 1.35, 0.24);
    const barrierCapGeo = new THREE.BoxGeometry(0.28, 0.16, 0.28);
    const crossBarGeo = new THREE.BoxGeometry(1.15, 0.16, 0.06);
    const crossTipGeo = new THREE.BoxGeometry(0.22, 0.17, 0.07);
    disposables.push(
      padMat,
      rampAsphaltMat,
      pedWalkPadMat,
      whiteMat,
      redMat,
      darkMetalMat,
      barrierArmMat,
      poleGeo,
      barrierPostGeo,
      barrierCapGeo,
      crossBarGeo,
      crossTipGeo
    );

    // Helper to build a watertight skewed 3D prism quad + side skirts between two (s, t) strips
    const buildSkewedPrismGeometry = (uRail, uRoad, s0, s1, t0, t1, yAtT0, yAtT1, yBot, uScale, v0, v1) => {
      const pt = (s, t, y) => [uRail.x * s + uRoad.x * t, y, uRail.z * s + uRoad.z * t];
      const pos = [];
      const uvs = [];
      const idx = [];

      const aT = pt(s0, t0, yAtT0);
      const bT = pt(s1, t0, yAtT0);
      const cT = pt(s1, t1, yAtT1);
      const dT = pt(s0, t1, yAtT1);

      const aB = pt(s0, t0, yBot);
      const bB = pt(s1, t0, yBot);
      const cB = pt(s1, t1, yBot);
      const dB = pt(s0, t1, yBot);

      const u0 = (s0 - Math.min(s0, s1)) * uScale;
      const u1 = (s1 - Math.min(s0, s1)) * uScale;

      // Top deck face (+Y)
      pushQuadOutwardUV(pos, uvs, idx, aT, bT, cT, dT, [u0, v0], [u1, v0], [u1, v1], [u0, v1], [0, 1, 0]);

      // Left & right road-aligned curb skirts
      const roadLeftN = [uRoad.z, 0, -uRoad.x];
      const roadRightN = [-uRoad.z, 0, uRoad.x];
      const s0N = s0 < s1 ? roadLeftN : roadRightN;
      const s1N = [-s0N[0], 0, -s0N[2]];
      pushQuadOutwardUV(pos, uvs, idx, aB, aT, dT, dB, [0, 0], [0, 1], [1, 1], [1, 0], s0N);
      pushQuadOutwardUV(pos, uvs, idx, bB, cB, cT, bT, [0, 0], [1, 0], [1, 1], [0, 1], s1N);

      // Front & back rail-aligned end skirts
      const railFrontN = [uRail.z, 0, -uRail.x];
      const t0N = t0 < t1 ? railFrontN : [-railFrontN[0], 0, -railFrontN[2]];
      const t1N = [-t0N[0], 0, -t0N[2]];
      pushQuadOutwardUV(pos, uvs, idx, aB, bB, bT, aT, [u0, 0], [u1, 0], [u1, 1], [u0, 1], t0N);
      pushQuadOutwardUV(pos, uvs, idx, dB, dT, cT, cB, [u0, 0], [u0, 1], [u1, 1], [u1, 0], t1N);

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return geo;
    };

    for (const rc of railCrossings) {
      const rx = rc.x ?? rc.wx;
      const ry = rc.y ?? rc.wy;
      if (!Number.isFinite(rx) || !Number.isFinite(ry)) continue;

      const roadSp = rc.roadId ? splineById.get(rc.roadId) : null;
      const roadHalfWidth = rc.roadHalfWidth ?? roadSp?.halfWidth ?? 0.36;
      const roadSidewalkWidth = rc.roadSidewalkWidth ?? roadSp?.sidewalkWidth ?? 0.19;
      const roadAngle = rc.roadAngle ?? 0;
      const railAngle = rc.railAngle ?? roadAngle + Math.PI * 0.5;

      const rawSin = Math.sin(railAngle - roadAngle);
      const sinSkew = Math.max(0.55, Math.abs(rawSin));
      const widthAlongRail = (roadHalfWidth * 2 * TILE) / sinSkew;
      const halfRailSpan = widthAlongRail * 0.5;
      const outerRailSpan = ((roadHalfWidth + roadSidewalkWidth) * TILE) / sinSkew;

      const uRail = { x: Math.cos(railAngle), z: Math.sin(railAngle) };
      const uRoad = { x: Math.cos(roadAngle), z: Math.sin(roadAngle) };

      const panelRoadHalf = 1.24 / sinSkew;
      const rampRoadOuter = 2.68 / sinSkew;
      const yDeckTop = 0.142; // flush with steel railheads at y = 0.145
      const yRoadTop = 0.095; // flush with road asphalt ribbon
      const ySwTop = 0.06; // flush with raised sidewalk ribbon
      const ySkirtBot = 0.035;

      const cg = new THREE.Group();
      cg.name = `RailCrossing3D_${rc.id || railCrossingCount}`;
      cg.position.set(rx * TILE, terrainElev(rx, ry), ry * TILE);

      // 1) Central skewed Strail rubber/concrete crossing deck matching road asphalt edges 1:1
      const centerDeckGeo = buildSkewedPrismGeometry(
        uRail,
        uRoad,
        -halfRailSpan,
        halfRailSpan,
        -panelRoadHalf,
        panelRoadHalf,
        yDeckTop,
        yDeckTop,
        ySkirtBot,
        1 / 2.2,
        0,
        1
      );
      const centerDeck = new THREE.Mesh(centerDeckGeo, padMat);
      centerDeck.receiveShadow = true;
      cg.add(centerDeck);
      disposables.push(centerDeckGeo);

      // 2) Tapered dark-asphalt approach ramps sloping smoothly from y = 0.142 down to y = 0.095
      const rampNegGeo = buildSkewedPrismGeometry(
        uRail,
        uRoad,
        -halfRailSpan,
        halfRailSpan,
        -rampRoadOuter,
        -panelRoadHalf,
        yRoadTop,
        yDeckTop,
        ySkirtBot,
        1 / 2.4,
        0,
        1
      );
      const rampPosGeo = buildSkewedPrismGeometry(
        uRail,
        uRoad,
        -halfRailSpan,
        halfRailSpan,
        panelRoadHalf,
        rampRoadOuter,
        yDeckTop,
        yRoadTop,
        ySkirtBot,
        1 / 2.4,
        0,
        1
      );
      const rampNeg = new THREE.Mesh(rampNegGeo, rampAsphaltMat);
      const rampPos = new THREE.Mesh(rampPosGeo, rampAsphaltMat);
      rampNeg.receiveShadow = true;
      rampPos.receiveShadow = true;
      cg.add(rampNeg, rampPos);
      disposables.push(rampNegGeo, rampPosGeo);

      // 3) Flush pedestrian sidewalk crossing strips & ramps when road has sidewalks
      if (roadSidewalkWidth > 0.02 && outerRailSpan > halfRailSpan + 0.05) {
        for (const [sA, sB] of [
          [-outerRailSpan, -halfRailSpan],
          [halfRailSpan, outerRailSpan],
        ]) {
          const swCenterGeo = buildSkewedPrismGeometry(
            uRail,
            uRoad,
            sA,
            sB,
            -panelRoadHalf,
            panelRoadHalf,
            yDeckTop - 0.002,
            yDeckTop - 0.002,
            ySkirtBot,
            0.5,
            0,
            1
          );
          const swNegGeo = buildSkewedPrismGeometry(
            uRail,
            uRoad,
            sA,
            sB,
            -rampRoadOuter,
            -panelRoadHalf,
            ySwTop,
            yDeckTop - 0.002,
            ySkirtBot,
            0.5,
            0,
            1
          );
          const swPosGeo = buildSkewedPrismGeometry(
            uRail,
            uRoad,
            sA,
            sB,
            panelRoadHalf,
            rampRoadOuter,
            yDeckTop - 0.002,
            ySwTop,
            ySkirtBot,
            0.5,
            0,
            1
          );
          const mC = new THREE.Mesh(swCenterGeo, pedWalkPadMat);
          const mN = new THREE.Mesh(swNegGeo, pedWalkPadMat);
          const mP = new THREE.Mesh(swPosGeo, pedWalkPadMat);
          mC.receiveShadow = true;
          mN.receiveShadow = true;
          mP.receiveShadow = true;
          cg.add(mC, mN, mP);
          disposables.push(swCenterGeo, swNegGeo, swPosGeo);
        }
      }

      // 4) Red-and-white barrier posts + St. Andrew's crosses cleanly OUTSIDE the widened sidewalk!
      const lateralOff = (roadHalfWidth + roadSidewalkWidth) * TILE + 0.45;
      const cotSkew = Math.cos(railAngle - roadAngle) / (Math.abs(rawSin) >= 0.55 ? rawSin : (rawSin >= 0 ? 0.55 : -0.55));
      const armLen = Math.max(2.9, roadHalfWidth * TILE + 0.55);
      const barrierArmGeo = new THREE.BoxGeometry(armLen, 0.14, 0.1);
      barrierArmGeo.translate(-armLen * 0.5 + 0.12, 0, 0);
      disposables.push(barrierArmGeo);

      const roadGroup = new THREE.Group();
      roadGroup.rotation.y = -roadAngle;
      for (const side of [-1, 1]) {
        const lz = -side * lateralOff;
        // Shift along road so post stands cleanly before both the approach ramp AND skewed track ballast
        const railShiftX = side * (lz * cotSkew);
        const alongOff = Math.max(rampRoadOuter + 0.55, Math.max(0, -railShiftX) + 2.35);

        const anchor = new THREE.Group();
        anchor.position.set(side * alongOff, 0, lz);
        // Orient local +Z toward oncoming traffic on this side; local -X reaches across the road
        anchor.rotation.y = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;

        // Barrier post housing (local x >= 0 -> strictly outside widened sidewalk!)
        const bPost = new THREE.Mesh(barrierPostGeo, whiteMat);
        bPost.position.set(0.12, 0.72, -0.14);
        bPost.castShadow = true;
        anchor.add(bPost);

        const cap = new THREE.Mesh(barrierCapGeo, redMat);
        cap.position.set(0.12, 1.42, -0.14);
        anchor.add(cap);

        // Raised / angled red-and-white striped barrier arm reaching toward road center
        const arm = new THREE.Mesh(barrierArmGeo, barrierArmMat);
        arm.position.set(0.08, 1.18, -0.06);
        arm.rotation.z = -0.52;
        arm.castShadow = true;
        anchor.add(arm);

        // St. Andrew's Cross (Andreaskreuz) facing oncoming traffic (also at local x >= 0 outside sidewalk!)
        const signPole = new THREE.Mesh(poleGeo, darkMetalMat);
        signPole.position.set(0.16, 1.12, 0.36);
        signPole.castShadow = true;
        anchor.add(signPole);

        const crossWrap = new THREE.Group();
        crossWrap.position.set(0.16, 2.02, 0.45);
        for (const rotZ of [Math.PI * 0.25, -Math.PI * 0.25]) {
          const bar = new THREE.Mesh(crossBarGeo, whiteMat);
          bar.rotation.z = rotZ;
          crossWrap.add(bar);
          for (const tipEnd of [-0.48, 0.48]) {
            const tip = new THREE.Mesh(crossTipGeo, redMat);
            tip.position.set(Math.cos(rotZ) * tipEnd, Math.sin(rotZ) * tipEnd, 0.005);
            tip.rotation.z = rotZ;
            crossWrap.add(tip);
          }
        }
        anchor.add(crossWrap);
        roadGroup.add(anchor);
      }
      cg.add(roadGroup);
      group.add(cg);
      railCrossingCount++;
    }
  }

  // 4d) S-Bahnhof Viehhof (`blueprint.sbahnStation`)
  const st = blueprint?.sbahnStation;
  let sbahnPlatformDepthM = 0;
  if (st && Number.isFinite(st.x) && Number.isFinite(st.y)) {
    const platLen = (st.length ?? st.width ?? 1.36) * TILE;
    const platW = (st.depth ?? 0.26) * TILE; // slender 2.6 m depth along Z
    sbahnPlatformDepthM = platW;

    const stGroup = new THREE.Group();
    stGroup.name = 'SBahnhofViehhof';
    stGroup.position.set(st.x * TILE, terrainElev(st.x, st.y), st.y * TILE);
    stGroup.rotation.y = Number.isFinite(st.angle) ? -st.angle : st.yaw ?? 0;

    // Materials (reusing shared PBR surface maps)
    const graniteSkirtMat = new THREE.MeshStandardMaterial({
      color: 0x4b5563,
      bumpMap: ashlarMaps?.bumpMap ?? null,
      bumpScale: 0.04,
      roughness: 0.84,
      metalness: 0.05,
    });
    const graniteCurbMat = new THREE.MeshStandardMaterial({
      color: 0xd9d6ce,
      bumpMap: stuccoMaps?.bumpMap ?? null,
      bumpScale: 0.015,
      roughness: 0.76,
      metalness: 0.04,
    });
    const deckPavingMat = new THREE.MeshStandardMaterial({
      color: 0xf4eee4,
      map: cobbleMaps?.map ?? sidewalkTex,
      bumpMap: cobbleMaps?.bumpMap ?? null,
      bumpScale: 0.04,
      roughness: 0.84,
      metalness: 0.02,
    });
    const safetyStripeMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.65,
      metalness: 0.02,
    });
    const anthraciteMat = new THREE.MeshStandardMaterial({
      color: 0x26303d,
      bumpMap: metalMaps?.bumpMap ?? null,
      bumpScale: 0.01,
      roughness: 0.42,
      metalness: 0.74,
    });
    const cedarMat = new THREE.MeshStandardMaterial({
      color: 0xc98a52,
      map: woodMaps?.map ?? null,
      bumpMap: woodMaps?.bumpMap ?? null,
      bumpScale: 0.035,
      roughness: 0.78,
      metalness: 0.02,
    });
    const canopyGlassMat = new THREE.MeshStandardMaterial({
      color: 0xaee4ff,
      transparent: true,
      opacity: 0.42,
      roughness: 0.12,
      metalness: 0.18,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const nameSignMat = new THREE.MeshStandardMaterial({
      map: stationNameTex,
      emissive: 0x1e40af,
      emissiveMap: stationNameTex,
      emissiveIntensity: 0.36,
      roughness: 0.3,
      metalness: 0.1,
    });
    const mvvBlueMat = new THREE.MeshStandardMaterial({
      color: 0x0369a1,
      roughness: 0.36,
      metalness: 0.25,
    });
    const mvvBezelMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.32,
      metalness: 0.78,
    });
    const mvvScreenMat = new THREE.MeshStandardMaterial({
      map: mvvScreenTex,
      emissive: 0x38bdf8,
      emissiveMap: mvvScreenTex,
      emissiveIntensity: 0.72,
      roughness: 0.18,
    });
    const warmLampLensMat = new THREE.MeshStandardMaterial({
      color: 0xfff8dc,
      emissive: 0xfde68a,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const signSideMat = new THREE.MeshStandardMaterial({ map: sbahnSignTex, roughness: 0.32, metalness: 0.1 });
    const signTopMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.38 });
    disposables.push(
      graniteSkirtMat,
      graniteCurbMat,
      deckPavingMat,
      safetyStripeMat,
      anthraciteMat,
      cedarMat,
      canopyGlassMat,
      nameSignMat,
      mvvBlueMat,
      mvvBezelMat,
      mvvScreenMat,
      warmLampLensMat,
      signSideMat,
      signTopMat
    );

    const platTopY = 0.38;

    // 1) Granite-curbed flagstone platform (dark granite skirt + coping curbs + paved top)
    const skirtGeo = new THREE.BoxGeometry(platLen, 0.34, platW);
    ensureArchitecturalUVs(skirtGeo, 1.0, 2.2);
    const skirt = new THREE.Mesh(skirtGeo, graniteSkirtMat);
    skirt.position.y = 0.17;
    skirt.castShadow = true;
    skirt.receiveShadow = true;
    stGroup.add(skirt);
    disposables.push(skirtGeo);

    const deckGeo = new THREE.BoxGeometry(platLen - 0.16, 0.06, platW - 0.16);
    ensureArchitecturalUVs(deckGeo, 1.0, cobbleRepeatM);
    const deck = new THREE.Mesh(deckGeo, deckPavingMat);
    deck.position.y = platTopY - 0.03;
    deck.receiveShadow = true;
    stGroup.add(deck);
    disposables.push(deckGeo);

    // Granite perimeter coping curb edges
    const curbLongGeo = new THREE.BoxGeometry(platLen + 0.04, 0.065, 0.12);
    const curbEndGeo = new THREE.BoxGeometry(0.12, 0.065, platW + 0.04);
    disposables.push(curbLongGeo, curbEndGeo);
    for (const cz of [-platW * 0.5 + 0.05, platW * 0.5 - 0.05]) {
      const curb = new THREE.Mesh(curbLongGeo, graniteCurbMat);
      curb.position.set(0, platTopY - 0.025, cz);
      curb.castShadow = true;
      curb.receiveShadow = true;
      stGroup.add(curb);
    }
    for (const cx of [-platLen * 0.5 + 0.05, platLen * 0.5 - 0.05]) {
      const curb = new THREE.Mesh(curbEndGeo, graniteCurbMat);
      curb.position.set(cx, platTopY - 0.025, 0);
      curb.castShadow = true;
      curb.receiveShadow = true;
      stGroup.add(curb);
    }

    // Crisp yellow tactile safety stripe along the track side (-platW * 0.5 + 0.22)
    const stripeGeo = new THREE.BoxGeometry(platLen - 0.3, 0.018, 0.14);
    const stripe = new THREE.Mesh(stripeGeo, safetyStripeMat);
    stripe.position.set(0, platTopY + 0.008, -platW * 0.5 + 0.22);
    stripe.receiveShadow = true;
    stGroup.add(stripe);
    disposables.push(stripeGeo);

    // 2) Architectural Canopy (9.6 m × 2.9 m) with 4 arched dark-anthracite steel portal ribs
    const canopyLen = Math.min(9.6, platLen * 0.94);
    const canopyW = 2.9;
    const halfCW = canopyW * 0.5;
    const archPeakY = 3.52;
    const archEaveY = 2.94;
    const archDrop = archPeakY - archEaveY;
    const archYAtZ = (zVal) => {
      const t = Math.max(-1, Math.min(1, zVal / halfCW));
      return archPeakY - t * t * archDrop;
    };

    const ribXs = [];
    for (let i = 0; i < 4; i++) {
      ribXs.push(-canopyLen * 0.42 + (i / 3) * (canopyLen * 0.84));
    }

    // Arched steel portal rib profile curve (rear upright leg sweeping seamlessly over the platform)
    const rearLegZ = platW * 0.5 - 0.28;
    const ribCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, platTopY, rearLegZ),
      new THREE.Vector3(0, 1.95, rearLegZ),
      new THREE.Vector3(0, archYAtZ(halfCW * 0.85), halfCW * 0.85),
      new THREE.Vector3(0, archYAtZ(halfCW * 0.35), halfCW * 0.35),
      new THREE.Vector3(0, archPeakY, 0),
      new THREE.Vector3(0, archYAtZ(-halfCW * 0.45), -halfCW * 0.45),
      new THREE.Vector3(0, archEaveY, -halfCW),
    ]);
    const ribTubeGeo = new THREE.TubeGeometry(ribCurve, 28, 0.068, 8, false);
    const basePlateGeo = new THREE.BoxGeometry(0.28, 0.06, 0.28);
    const kneeBraceGeo = new THREE.BoxGeometry(0.065, 0.085, 0.72);
    disposables.push(ribTubeGeo, basePlateGeo, kneeBraceGeo);

    for (const rx of ribXs) {
      const rib = new THREE.Mesh(ribTubeGeo, anthraciteMat);
      rib.position.x = rx;
      rib.castShadow = true;
      rib.receiveShadow = true;
      stGroup.add(rib);

      const foot = new THREE.Mesh(basePlateGeo, anthraciteMat);
      foot.position.set(rx, platTopY + 0.03, rearLegZ);
      stGroup.add(foot);

      // Sleek rear outer cantilever stub reaching back eave
      const rearStub = new THREE.Mesh(kneeBraceGeo, anthraciteMat);
      rearStub.position.set(rx, archEaveY + 0.12, halfCW * 0.76);
      rearStub.rotation.x = 0.28;
      rearStub.castShadow = true;
      stGroup.add(rearStub);
    }

    // Curved translucent sky-tinted glass skylight canopy surface (NO opaque blue slab!)
    const segZ = 16;
    const gPos = [];
    const gUv = [];
    const gIdx = [];
    const halfCL = canopyLen * 0.5;
    for (let iz = 0; iz <= segZ; iz++) {
      const f = iz / segZ;
      const zVal = -halfCW + f * canopyW;
      const yVal = archYAtZ(zVal) + 0.055;
      gPos.push(-halfCL, yVal, zVal, halfCL, yVal, zVal);
      gUv.push(0, f, 1, f);
      if (iz < segZ) {
        const a = iz * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        gIdx.push(a, c, b, b, c, d);
      }
    }
    const skylightGeo = new THREE.BufferGeometry();
    skylightGeo.setAttribute('position', new THREE.Float32BufferAttribute(gPos, 3));
    skylightGeo.setAttribute('uv', new THREE.Float32BufferAttribute(gUv, 2));
    skylightGeo.setIndex(gIdx);
    skylightGeo.computeVertexNormals();
    const skylight = new THREE.Mesh(skylightGeo, canopyGlassMat);
    stGroup.add(skylight);
    disposables.push(skylightGeo);

    // 5 slender longitudinal dark-steel purlins framing the skylight panels
    const purlinGeo = new THREE.BoxGeometry(canopyLen + 0.14, 0.055, 0.055);
    disposables.push(purlinGeo);
    for (let ip = 0; ip < 5; ip++) {
      const pz = -halfCW + (ip / 4) * canopyW;
      const py = archYAtZ(pz) + 0.045;
      const slope = -2 * archDrop * (pz / (halfCW * halfCW));
      const purlin = new THREE.Mesh(purlinGeo, anthraciteMat);
      purlin.position.set(0, py, pz);
      purlin.rotation.x = Math.atan(slope);
      purlin.castShadow = true;
      stGroup.add(purlin);
    }

    // Warm cedar wood_planks soffit fascia/trim along front & back eaves + gable end arcs
    const fasciaLongGeo = new THREE.BoxGeometry(canopyLen + 0.2, 0.16, 0.12);
    ensureArchitecturalUVs(fasciaLongGeo, 1.0, 2.2);
    disposables.push(fasciaLongGeo);
    for (const fz of [-halfCW - 0.04, halfCW + 0.04]) {
      const fascia = new THREE.Mesh(fasciaLongGeo, cedarMat);
      fascia.position.set(0, archEaveY + 0.04, fz);
      fascia.castShadow = true;
      fascia.receiveShadow = true;
      stGroup.add(fascia);
    }

    const endArchPts = [];
    for (let iz = 0; iz <= 12; iz++) {
      const zVal = -halfCW + (iz / 12) * canopyW;
      endArchPts.push(new THREE.Vector3(0, archYAtZ(zVal) + 0.03, zVal));
    }
    const endArchCurve = new THREE.CatmullRomCurve3(endArchPts);
    const endTrimGeo = new THREE.TubeGeometry(endArchCurve, 18, 0.075, 6, false);
    disposables.push(endTrimGeo);
    for (const ex of [-halfCL - 0.02, halfCL + 0.02]) {
      const endTrim = new THREE.Mesh(endTrimGeo, cedarMat);
      endTrim.position.x = ex;
      endTrim.castShadow = true;
      stGroup.add(endTrim);
    }

    // 3) Illuminated dark-blue station name sign ("Viehhof") suspended cleanly beneath front canopy eave
    const signFrameGeo = new THREE.BoxGeometry(2.55, 0.62, 0.11);
    const signFaceGeo = new THREE.PlaneGeometry(2.42, 0.52);
    const signRodGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.36, 6);
    disposables.push(signFrameGeo, signFaceGeo, signRodGeo);

    const signZ = -0.92;
    const signY = 2.66;
    const signFrame = new THREE.Mesh(signFrameGeo, anthraciteMat);
    signFrame.position.set(0, signY, signZ);
    signFrame.castShadow = true;
    stGroup.add(signFrame);

    const signFront = new THREE.Mesh(signFaceGeo, nameSignMat);
    signFront.position.set(0, signY, signZ - 0.058);
    signFront.rotation.y = Math.PI;
    const signBack = new THREE.Mesh(signFaceGeo, nameSignMat);
    signBack.position.set(0, signY, signZ + 0.058);
    stGroup.add(signFront, signBack);

    for (const rdx of [-0.95, 0.95]) {
      const rod = new THREE.Mesh(signRodGeo, anthraciteMat);
      rod.position.set(rdx, signY + 0.44, signZ);
      stGroup.add(rod);
    }

    // 4) Blue MVV ticket machine with tiny glowing display screen
    const mvvGroup = new THREE.Group();
    mvvGroup.position.set(Math.min(platLen * 0.3, 2.95), platTopY, 0.62);
    const plinthGeo = new THREE.BoxGeometry(0.76, 0.14, 0.48);
    const bodyGeo = new THREE.BoxGeometry(0.72, 1.46, 0.44);
    const bezelGeo = new THREE.BoxGeometry(0.56, 0.64, 0.04);
    const screenGeo = new THREE.PlaneGeometry(0.46, 0.44);
    const trayGeo = new THREE.BoxGeometry(0.44, 0.14, 0.06);
    disposables.push(plinthGeo, bodyGeo, bezelGeo, screenGeo, trayGeo);

    const mvvPlinth = new THREE.Mesh(plinthGeo, anthraciteMat);
    mvvPlinth.position.y = 0.07;
    const mvvBody = new THREE.Mesh(bodyGeo, mvvBlueMat);
    mvvBody.position.y = 0.87;
    mvvBody.castShadow = true;
    mvvBody.receiveShadow = true;
    const mvvBezel = new THREE.Mesh(bezelGeo, mvvBezelMat);
    mvvBezel.position.set(0, 1.06, -0.22);
    const mvvScreen = new THREE.Mesh(screenGeo, mvvScreenMat);
    mvvScreen.position.set(0, 1.1, -0.242);
    mvvScreen.rotation.y = Math.PI;
    const mvvTray = new THREE.Mesh(trayGeo, anthraciteMat);
    mvvTray.position.set(0, 0.44, -0.22);
    mvvGroup.add(mvvPlinth, mvvBody, mvvBezel, mvvScreen, mvvTray);
    stGroup.add(mvvGroup);

    // 5) Twin wooden slatted benches under the canopy
    const benchSlatGeo = new THREE.BoxGeometry(1.78, 0.045, 0.13);
    const benchFrameGeo = new THREE.BoxGeometry(0.065, 0.44, 0.46);
    const benchBackPostGeo = new THREE.BoxGeometry(0.06, 0.5, 0.06);
    disposables.push(benchSlatGeo, benchFrameGeo, benchBackPostGeo);

    const addBench = (bx, bz) => {
      const b = new THREE.Group();
      b.position.set(bx, platTopY, bz);
      // 3 cedar seat slats
      for (const sz of [-0.15, 0, 0.15]) {
        const s = new THREE.Mesh(benchSlatGeo, cedarMat);
        s.position.set(0, 0.45, sz);
        s.castShadow = true;
        s.receiveShadow = true;
        b.add(s);
      }
      // 2 cedar backrest slats
      for (const [by, bzOff] of [[0.68, 0.24], [0.84, 0.265]]) {
        const s = new THREE.Mesh(benchSlatGeo, cedarMat);
        s.position.set(0, by, bzOff);
        s.rotation.x = Math.PI * 0.5 - 0.14;
        s.castShadow = true;
        b.add(s);
      }
      // Twin dark steel legs & angled backrest supports
      for (const lx of [-0.72, 0.72]) {
        const leg = new THREE.Mesh(benchFrameGeo, anthraciteMat);
        leg.position.set(lx, 0.22, 0);
        leg.castShadow = true;
        b.add(leg);
        const bp = new THREE.Mesh(benchBackPostGeo, anthraciteMat);
        bp.position.set(lx, 0.68, 0.22);
        bp.rotation.x = 0.14;
        b.add(bp);
      }
      stGroup.add(b);
    };
    addBench(-2.55, 0.58);
    addBench(0.35, 0.58);

    // 6) Two warm platform lamp heads suspended from outer portal ribs
    const lampArmGeo = new THREE.BoxGeometry(0.06, 0.06, 0.54);
    const lampHousingGeo = new THREE.BoxGeometry(0.76, 0.09, 0.26);
    const lampLensGeo = new THREE.PlaneGeometry(0.66, 0.18);
    lampLensGeo.rotateX(Math.PI * 0.5);
    disposables.push(lampArmGeo, lampHousingGeo, lampLensGeo);

    for (const lx of [ribXs[0], ribXs[3]]) {
      const arm = new THREE.Mesh(lampArmGeo, anthraciteMat);
      arm.position.set(lx, 2.94, 0.12);
      stGroup.add(arm);

      const housing = new THREE.Mesh(lampHousingGeo, anthraciteMat);
      housing.position.set(lx, 2.86, -0.14);
      housing.castShadow = true;
      stGroup.add(housing);

      const lens = new THREE.Mesh(lampLensGeo, warmLampLensMat);
      lens.position.set(lx, 2.812, -0.14);
      stGroup.add(lens);
    }

    // 7) Crisp blue [S] cube sign on a slender steel mast (clear of canopy & train envelope)
    const mastX = platLen * 0.46;
    const mastZ = 0.82;
    const signPoleGeo = new THREE.CylinderGeometry(0.055, 0.07, 3.6, 8);
    const signPole = new THREE.Mesh(signPoleGeo, anthraciteMat);
    signPole.position.set(mastX, platTopY + 1.8, mastZ);
    signPole.castShadow = true;
    stGroup.add(signPole);

    const cubeGeo = new THREE.BoxGeometry(0.92, 0.92, 0.92);
    const cubeMats = [signSideMat, signSideMat, signTopMat, signTopMat, signSideMat, signSideMat];
    const signCube = new THREE.Mesh(cubeGeo, cubeMats);
    signCube.position.set(mastX, platTopY + 3.92, mastZ);
    signCube.castShadow = true;
    stGroup.add(signCube);
    disposables.push(signPoleGeo, cubeGeo);

    group.add(stGroup);
  }

  // 5) Iconic Munich Blue `[U]` Subway Portals
  const subwayPortals = blueprint?.subwayPortals || [];
  let portalCount = 0;
  if (gltfLoader && subwayPortals.length > 0) {
    gltfLoader.load(
      './assets/models/transit/ubahn_portal.glb',
      (gltf) => {
        for (const sp of subwayPortals) {
          const inst = gltf.scene.clone(true);
          applyPalworldStyle(inst, 'building', { rimStrength: 0.18 });
          inst.scale.setScalar(0.85);
          inst.position.set(sp.x * TILE, terrainElev(sp.x, sp.y) + 0.05, sp.y * TILE);
          inst.rotation.y = Number.isFinite(Number(sp.yaw)) ? Number(sp.yaw) : 0;
          group.add(inst);
          portalCount++;
        }
      },
      undefined,
      () => {}
    );
  }

  // 6) Dynamic Animated 3D Cyan GPS Route Ribbon along road splines
  let gpsMesh = null;
  let lastGpsHash = '';
  const gpsMat = new THREE.MeshBasicMaterial({
    map: gpsTex,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  disposables.push(gpsMat);

  function updateGpsRoute(routePoints) {
    const hash =
      Array.isArray(routePoints) && routePoints.length > 1
        ? `${routePoints.length}_${routePoints[0].x.toFixed(1)}_${routePoints[0].y.toFixed(1)}_${routePoints[routePoints.length - 1].x.toFixed(1)}_${routePoints[routePoints.length - 1].y.toFixed(1)}`
        : '';
    if (hash === lastGpsHash) return;
    lastGpsHash = hash;
    if (gpsMesh) {
      group.remove(gpsMesh);
      gpsMesh.geometry?.dispose?.();
      gpsMesh = null;
    }
    if (!Array.isArray(routePoints) || routePoints.length < 2) return;
    const pts = [];
    const norms = [];
    for (let i = 0; i < routePoints.length; i++) {
      const p = routePoints[i];
      const prev = routePoints[Math.max(0, i - 1)];
      const next = routePoints[Math.min(routePoints.length - 1, i + 1)];
      const tx = next.x - prev.x;
      const ty = next.y - prev.y;
      const len = Math.hypot(tx, ty) || 1;
      pts.push({ x: p.x, y: p.y });
      norms.push({ x: -ty / len, y: tx / len });
    }
    const geo = buildFlatRibbonGeometry(pts, norms, 0.14, 0.22, 0.95, blueprint, true);
    if (geo) {
      gpsMesh = new THREE.Mesh(geo, gpsMat);
      gpsMesh.renderOrder = 8;
      group.add(gpsMesh);
    }
  }

  function update(tSec = 0) {
    gpsTex.offset.y = -tSec * 1.45;
    if (sbahnMesh && railTable && railTable.totalLength > 0.1) {
      const cycle = (tSec * 0.055) % 2;
      const u = cycle < 1 ? cycle : 2 - cycle;
      const s = Math.max(0.8, Math.min(railTable.totalLength - 0.8, u * railTable.totalLength));
      const sp = sampleByArcLength(railTable, s);
      sbahnMesh.position.set(sp.x * TILE, terrainElev(sp.x, sp.y) + 0.24, sp.y * TILE);
      sbahnMesh.rotation.y = -sp.angle + (cycle < 1 ? 0 : Math.PI);
    }
  }

  function dispose() {
    if (gpsMesh) {
      gpsMesh.geometry?.dispose?.();
      gpsMesh = null;
    }
    for (const d of disposables) d.dispose?.();
  }

  return {
    group,
    update,
    updateGpsRoute,
    stats: {
      roadMeshCount,
      stairwayCount: stairways3D.stairwayCount,
      stairStepCount: stairways3D.totalStepCount,
      bastionWallCount: bastionWalls3D.wallCount,
      subwayBayCount: subwayBays3D.bayCount,
      bridgeCount,
      portalCount,
      apronMeshCount,
      modeledEntranceCount: modeledEntrances.count,
      entranceCurbCutCount: modeledEntrances.curbCutCount,
      entranceStoopCount: modeledEntrances.stoopCount,
      entrancePillarOrPlanterCount: modeledEntrances.pillarOrPlanterCount,
      entranceHedgeCount: modeledEntrances.hedgeCount,
      sbahnPlatformDepthM,
      junctionCount,
      crosswalkCount,
      placedCrosswalkCenters,
      transitionApronCount,
      trimmedUnpavedMouthCount,
      oktoberfestForecourtBuilt: oktForecourt.built,
      oktoberfestArchBuilt: oktForecourt.archBuilt,
      oktoberfestBollardCount: oktForecourt.bollardCount,
      oktoberfestBiergartenCount: oktForecourt.biergartenCount,
      heidelbergCobblePlazaCount,
      cafeTerraceBuilt: cafeTerrace.built,
      cafeTerraceTableCount: cafeTerrace.tableCount,
      culDeSacCount,
      flaredJunctionCount,
      railCrossingCount,
    },
    dispose,
  };
}
