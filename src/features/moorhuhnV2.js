// Project Love Fighter V2 – Wiesn-Moorhuhn 2.0 Homage
// Neo-Retro Pop-Art Bavarian Panorama Shooting Gallery (1P vs. KI-Schütze / 2P-Duell)
// Uses comicStageShell + semi-transparent readyOverlay.
// Zero comic onomatopoeia words and zero speech bubbles.

import { mountComicStageShell } from '../ui/comicStageShell.js';
import { mountReadyOverlay } from '../ui/readyOverlay.js';

const CW = 760;
const CH = 440;
const WORLD_W = 1900;
const MAX_CAM_X = WORLD_W - CW;
const COUNTER_Y = 392;
const FENCE_TOP_Y = 326;
const FENCE_RAIL_Y = 342;
const MAX_AMMO = 8;
const MATCH_DURATION = 45;
const INK = '#090d16';

const MIN_PRIZE_SCORE = 85;
const ROSE_SCORE = 210;

const MIN_WORLD_CHICKENS = 11;
const MIN_WORLD_CLOSE = 1;

const LAYER_ORDER = {
  far: 1,
  mid: 2,
  fence: 3,
  near: 4,
};

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function randRange(min, max) {
  return min + Math.random() * (max - min);
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, rad);
    return;
  }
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

function injectStylesOnce() {
  if (typeof document === 'undefined') return;
  if (document.getElementById('plf-mh-v2-style')) return;
  const style = document.createElement('style');
  style.id = 'plf-mh-v2-style';
  style.textContent = `
    .mh-v2-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      width: 100%;
      max-width: ${CW}px;
      margin: 0 auto 8px;
      box-sizing: border-box;
    }
    .mh-v2-toolbar-group {
      display: flex;
      align-items: center;
      gap: 7px;
      flex-wrap: wrap;
    }
    .mh-v2-btn {
      appearance: none;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      border-radius: 9px;
      border: 2.5px solid ${INK};
      box-shadow: 2.5px 2.5px 0 ${INK};
      background: #1e293b;
      color: #f8fafc;
      font-family: "Space Grotesk", system-ui, sans-serif;
      font-size: 12.5px;
      font-weight: 800;
      cursor: pointer;
      line-height: 1.15;
      transition: transform 0.08s ease, box-shadow 0.08s ease, background 0.12s ease;
    }
    .mh-v2-btn:hover:not(:disabled) {
      transform: translate(-1px, -1px);
      box-shadow: 3.5px 3.5px 0 ${INK};
    }
    .mh-v2-btn:active:not(:disabled) {
      transform: translate(1px, 1px);
      box-shadow: 1px 1px 0 ${INK};
    }
    .mh-v2-btn:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
    .mh-v2-btn-amber {
      background: #f59e0b;
      color: #090d16;
    }
    .mh-v2-btn-cyan {
      background: #38bdf8;
      color: #090d16;
    }
    .mh-v2-btn-pink {
      background: #f472b6;
      color: #090d16;
    }
    .mh-v2-legend {
      display: flex;
      align-items: center;
      justify-content: center;
      flex-wrap: wrap;
      gap: 8px;
      width: 100%;
      max-width: ${CW}px;
      margin: 6px auto 0;
      font-size: 11.5px;
      font-weight: 700;
      color: #cbd5e1;
      text-align: center;
    }
    .mh-v2-chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 2px 8px;
      border-radius: 999px;
      background: rgba(15, 23, 42, 0.85);
      border: 1.5px solid ${INK};
      box-shadow: 1.5px 1.5px 0 ${INK};
    }
    #mh-stage {
      position: relative;
      width: 100%;
      max-width: ${CW}px;
      margin: 0 auto;
      display: flex;
      justify-content: center;
      border-radius: 12px;
      overflow: hidden;
      border: 3px solid ${INK};
      box-shadow: 5px 5px 0 ${INK};
      background: #0ea5e9;
    }
    #mh-canvas {
      display: block;
      width: 100%;
      height: auto;
      aspect-ratio: ${CW} / ${CH};
      touch-action: none;
      user-select: none;
    }
  `;
  document.head.appendChild(style);
}

// ---------------------------------------------------------------------------
// Background scenery builders (deterministic Bavarian Wiesn panorama)
// ---------------------------------------------------------------------------
const CLOUDS = [
  { x: 110, y: 58, s: 1.05, spd: 8 },
  { x: 380, y: 42, s: 0.85, spd: 6 },
  { x: 640, y: 74, s: 1.15, spd: 9 },
  { x: 920, y: 50, s: 0.9, spd: 7 },
  { x: 1210, y: 66, s: 1.2, spd: 8.5 },
  { x: 1520, y: 48, s: 0.95, spd: 6.5 },
  { x: 1790, y: 72, s: 1.0, spd: 7.5 },
];

const FAR_PEAKS = [
  { x: -40, w: 260, h: 150 },
  { x: 140, w: 300, h: 192 },
  { x: 360, w: 280, h: 165 },
  { x: 560, w: 340, h: 210 },
  { x: 820, w: 280, h: 160 },
  { x: 1020, w: 320, h: 202 },
  { x: 1270, w: 290, h: 175 },
];

const NEAR_PEAKS = [
  { x: -60, w: 290, h: 122 },
  { x: 190, w: 310, h: 146 },
  { x: 440, w: 270, h: 118 },
  { x: 660, w: 330, h: 154 },
  { x: 930, w: 290, h: 132 },
  { x: 1150, w: 310, h: 144 },
];

const FESTZELT_TENTS = [
  { x: 110, w: 205, h: 92, stripe: '#0284c7', roof: '#b91c1c', flag: '#38bdf8' },
  { x: 515, w: 235, h: 104, stripe: '#0369a1', roof: '#0f766e', flag: '#fbbf24' },
  { x: 970, w: 220, h: 98, stripe: '#0284c7', roof: '#c2410c', flag: '#f472b6' },
  { x: 1330, w: 195, h: 90, stripe: '#0369a1', roof: '#991b1b', flag: '#fbbf24' },
];

const TREES = [
  { x: 56, y: 298, s: 1.05, c: '#15803d' },
  { x: 350, y: 295, s: 0.92, c: '#166534' },
  { x: 468, y: 300, s: 1.1, c: '#15803d' },
  { x: 785, y: 296, s: 0.96, c: '#14532d' },
  { x: 930, y: 300, s: 1.02, c: '#16a34a' },
  { x: 1235, y: 296, s: 1.08, c: '#15803d' },
  { x: 1565, y: 298, s: 0.95, c: '#166534' },
];

const FLOWERS = Array.from({ length: 28 }, (_, i) => ({
  x: (i * 71 + 29) % WORLD_W,
  y: 364 + ((i * 17) % 24),
  c: ['#fde047', '#f8fafc', '#fb7185', '#38bdf8'][i % 4],
  r: 2.2 + (i % 2) * 0.8,
}));

const GRASS_BLADES = Array.from({ length: 76 }, (_, i) => ({
  x: (i * 27 + 7) % WORLD_W,
  h: 9 + ((i * 13) % 10),
  lean: ((i % 5) - 2) * 1.4,
  c: i % 3 === 0 ? '#4ade80' : i % 3 === 1 ? '#22c55e' : '#15803d',
}));

const CHICKEN_PALETTES = [
  { body: '#d97706', wing: '#b45309', belly: '#fde68a', tail: '#92400e', comb: '#dc2626', feather: '#d97706' },
  { body: '#c2410c', wing: '#9a3412', belly: '#fed7aa', tail: '#7c2d12', comb: '#ef4444', feather: '#ea580c' },
  { body: '#f5f5f4', wing: '#d6d3d1', belly: '#ffffff', tail: '#a8a29e', comb: '#dc2626', feather: '#f5f5f4' },
];

// ---------------------------------------------------------------------------
// Drawing helpers – Background
// ---------------------------------------------------------------------------
function drawSkyAndSun(ctx, camX, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, 290);
  sky.addColorStop(0, '#1d4ed8');
  sky.addColorStop(0.48, '#38bdf8');
  sky.addColorStop(0.88, '#bae6fd');
  sky.addColorStop(1, '#e0f2fe');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CW, 330);

  // Subtle Pop-Art halftone sun in upper right sky
  const sunX = 635 - camX * 0.08;
  const sunY = 74;

  // Soft spinning sunbeams
  ctx.save();
  ctx.translate(sunX, sunY);
  ctx.rotate(time * 0.08);
  ctx.fillStyle = 'rgba(254, 240, 138, 0.22)';
  for (let i = 0; i < 12; i++) {
    ctx.rotate((Math.PI * 2) / 12);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-10, -145);
    ctx.lineTo(10, -145);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Subtle halftone dots around sun halo
  ctx.save();
  ctx.fillStyle = 'rgba(254, 249, 195, 0.35)';
  for (let ring = 0; ring < 2; ring++) {
    const rad = 46 + ring * 18;
    const count = 14 + ring * 6;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + time * 0.05 * (ring === 0 ? 1 : -1);
      ctx.beginPath();
      ctx.arc(sunX + Math.cos(ang) * rad, sunY + Math.sin(ang) * rad, 3.2 - ring * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Sun core
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fillStyle = '#fde047';
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = '#ca8a04';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(sunX - 8, sunY - 8, 12, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.fill();

  // Stylized drifting clouds (far parallax)
  for (const cl of CLOUDS) {
    const cx = ((cl.x + time * cl.spd) % (WORLD_W * 0.6 + 260)) - 130 - camX * 0.16;
    if (cx < -110 || cx > CW + 110) continue;
    ctx.save();
    ctx.translate(cx, cl.y);
    ctx.scale(cl.s, cl.s);

    ctx.beginPath();
    ctx.moveTo(-36, 10);
    ctx.arc(-22, 4, 15, Math.PI * 0.75, Math.PI * 1.85);
    ctx.arc(-2, -6, 20, Math.PI * 1.05, Math.PI * 1.92);
    ctx.arc(20, 2, 16, Math.PI * 1.15, Math.PI * 2.1);
    ctx.lineTo(35, 10);
    ctx.closePath();

    ctx.fillStyle = '#ffffff';
    ctx.fill();
    // Subtle sky-blue belly shadow
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#dbeafe';
    ctx.fillRect(-45, 4, 90, 14);
    ctx.restore();

    ctx.lineWidth = 1.8;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.42)';
    ctx.stroke();
    ctx.restore();
  }
}

function drawAlps(ctx, camX) {
  const baseY = 278;

  // Far peaks
  const farOff = camX * 0.2;
  for (const p of FAR_PEAKS) {
    const sx = p.x - farOff;
    if (sx + p.w < -40 || sx > CW + 40) continue;
    const peakX = sx + p.w * 0.48;
    const peakY = baseY - p.h;

    ctx.beginPath();
    ctx.moveTo(sx, baseY);
    ctx.lineTo(peakX, peakY);
    ctx.lineTo(sx + p.w, baseY);
    ctx.closePath();
    ctx.fillStyle = '#64748b';
    ctx.fill();

    // Right shaded face
    ctx.beginPath();
    ctx.moveTo(peakX, peakY);
    ctx.lineTo(sx + p.w * 0.56, baseY);
    ctx.lineTo(sx + p.w, baseY);
    ctx.closePath();
    ctx.fillStyle = '#475569';
    ctx.fill();

    // Snow cap
    ctx.beginPath();
    ctx.moveTo(peakX, peakY);
    ctx.lineTo(peakX - p.w * 0.16, peakY + p.h * 0.34);
    ctx.lineTo(peakX - p.w * 0.05, peakY + p.h * 0.28);
    ctx.lineTo(peakX + p.w * 0.03, peakY + p.h * 0.38);
    ctx.lineTo(peakX + p.w * 0.16, peakY + p.h * 0.32);
    ctx.closePath();
    ctx.fillStyle = '#f8fafc';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(sx, baseY);
    ctx.lineTo(peakX, peakY);
    ctx.lineTo(sx + p.w, baseY);
    ctx.strokeStyle = 'rgba(9, 13, 22, 0.38)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  // Closer Bavarian alpine foothills
  const nearOff = camX * 0.32;
  for (const p of NEAR_PEAKS) {
    const sx = p.x - nearOff;
    if (sx + p.w < -40 || sx > CW + 40) continue;
    const peakX = sx + p.w * 0.52;
    const peakY = baseY - p.h + 18;

    ctx.beginPath();
    ctx.moveTo(sx, baseY + 12);
    ctx.lineTo(peakX, peakY);
    ctx.lineTo(sx + p.w, baseY + 12);
    ctx.closePath();
    ctx.fillStyle = '#334155';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(peakX, peakY);
    ctx.lineTo(peakX + p.w * 0.06, baseY + 12);
    ctx.lineTo(sx + p.w, baseY + 12);
    ctx.closePath();
    ctx.fillStyle = '#1e293b';
    ctx.fill();

    // Crisp light snow line on taller peaks
    if (p.h >= 132) {
      ctx.beginPath();
      ctx.moveTo(peakX, peakY);
      ctx.lineTo(peakX - p.w * 0.11, peakY + p.h * 0.24);
      ctx.lineTo(peakX + p.w * 0.02, peakY + p.h * 0.2);
      ctx.lineTo(peakX + p.w * 0.12, peakY + p.h * 0.25);
      ctx.closePath();
      ctx.fillStyle = '#e2e8f0';
      ctx.fill();
    }

    ctx.beginPath();
    ctx.moveTo(sx, baseY + 12);
    ctx.lineTo(peakX, peakY);
    ctx.lineTo(sx + p.w, baseY + 12);
    ctx.strokeStyle = 'rgba(9, 13, 22, 0.52)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawFrauenkirche(ctx, sx, baseY) {
  ctx.save();
  ctx.translate(sx, baseY);

  // Main nave body
  ctx.fillStyle = '#9a3412';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.fillRect(-42, -90, 84, 90);
  ctx.strokeRect(-42, -90, 84, 90);

  // Stepped nave roof
  ctx.fillStyle = '#7c2d12';
  ctx.beginPath();
  ctx.moveTo(-45, -90);
  ctx.lineTo(-36, -108);
  ctx.lineTo(36, -108);
  ctx.lineTo(45, -90);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Iconic twin towers with copper onion domes (Zwiebeltürme)
  for (const tx of [-28, 28]) {
    ctx.fillStyle = '#b45309';
    ctx.fillRect(tx - 15, -162, 30, 162);
    ctx.strokeRect(tx - 15, -162, 30, 162);

    // Tall narrow arched windows
    ctx.fillStyle = '#451a03';
    for (let wy = -142; wy <= -88; wy += 28) {
      ctx.beginPath();
      ctx.arc(tx, wy, 4.2, Math.PI, 0);
      ctx.lineTo(tx + 4.2, wy + 16);
      ctx.lineTo(tx - 4.2, wy + 16);
      ctx.closePath();
      ctx.fill();
    }

    // Copper-patina onion dome
    ctx.fillStyle = '#0d9488';
    ctx.beginPath();
    ctx.moveTo(tx - 16, -162);
    ctx.bezierCurveTo(tx - 24, -182, tx - 8, -198, tx, -206);
    ctx.bezierCurveTo(tx + 8, -198, tx + 24, -182, tx + 16, -162);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Dome highlight
    ctx.fillStyle = '#2dd4bf';
    ctx.beginPath();
    ctx.ellipse(tx - 5, -181, 4, 10, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Gold finial spire
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tx, -206);
    ctx.lineTo(tx, -220);
    ctx.stroke();
    ctx.strokeStyle = INK;
  }

  ctx.restore();
}

function drawFerrisWheel(ctx, sx, baseY, time) {
  const cy = baseY - 122;
  const r = 82;
  const rot = time * 0.22;

  ctx.save();
  // Support A-frame legs
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(sx - 56, baseY);
  ctx.lineTo(sx, cy);
  ctx.lineTo(sx + 56, baseY);
  ctx.stroke();

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Outer rim
  ctx.beginPath();
  ctx.arc(sx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Inner rim
  ctx.beginPath();
  ctx.arc(sx, cy, r * 0.62, 0, Math.PI * 2);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Spokes & hanging gondolas
  const gondolaColors = ['#ef4444', '#0284c7', '#fbbf24', '#10b981', '#f472b6', '#38bdf8'];
  for (let i = 0; i < 12; i++) {
    const ang = rot + (i * Math.PI * 2) / 12;
    const gx = sx + Math.cos(ang) * r;
    const gy = cy + Math.sin(ang) * r;

    ctx.beginPath();
    ctx.moveTo(sx, cy);
    ctx.lineTo(gx, gy);
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Rim bulb
    ctx.beginPath();
    ctx.arc(gx, gy, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = (Math.floor(time * 4) + i) % 2 === 0 ? '#fef08a' : '#f59e0b';
    ctx.fill();

    // Hanging upright gondola cabin
    ctx.fillStyle = gondolaColors[i % gondolaColors.length];
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    roundRectPath(ctx, gx - 7, gy + 2, 14, 12, 4);
    ctx.fill();
    ctx.stroke();
    // Cabin window
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(gx - 4.5, gy + 4.5, 9, 4);
  }

  // Center hub
  ctx.beginPath();
  ctx.arc(sx, cy, 10, 0, Math.PI * 2);
  ctx.fillStyle = '#ef4444';
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(sx, cy, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#fde047';
  ctx.fill();

  ctx.restore();
}

function drawFestzelt(ctx, sx, baseY, tent, time) {
  const { w, h, stripe, roof, flag } = tent;
  const topY = baseY - h;

  ctx.save();
  // Tent walls
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.fillRect(sx, topY + 26, w, h - 26);

  // Bavarian vertical blue-white stripes
  ctx.fillStyle = stripe;
  const stripeW = 20;
  for (let x = 0; x < w; x += stripeW * 2) {
    ctx.fillRect(sx + x, topY + 26, Math.min(stripeW, w - x), h - 26);
  }
  ctx.strokeRect(sx, topY + 26, w, h - 26);

  // Warm arched timber entrance
  const doorW = 46;
  const doorH = 44;
  const dx = sx + w / 2 - doorW / 2;
  const dy = baseY - doorH;
  ctx.fillStyle = '#451a03';
  ctx.beginPath();
  ctx.moveTo(dx, baseY);
  ctx.lineTo(dx, dy + 18);
  ctx.arc(dx + doorW / 2, dy + 18, doorW / 2, Math.PI, 0);
  ctx.lineTo(dx + doorW, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Warm interior glow slit
  ctx.fillStyle = '#fbbf24';
  ctx.globalAlpha = 0.72;
  ctx.fillRect(dx + 8, dy + 16, doorW - 16, doorH - 16);
  ctx.globalAlpha = 1;

  // Roof triangle
  ctx.beginPath();
  ctx.moveTo(sx - 14, topY + 30);
  ctx.lineTo(sx + w / 2, topY - 12);
  ctx.lineTo(sx + w + 14, topY + 30);
  ctx.closePath();
  ctx.fillStyle = roof;
  ctx.fill();
  ctx.stroke();

  // Scalloped blue-white roof eaves
  const count = Math.floor((w + 20) / 18);
  for (let i = 0; i < count; i++) {
    ctx.beginPath();
    ctx.arc(sx - 6 + i * 18 + 9, topY + 30, 9, 0, Math.PI);
    ctx.fillStyle = i % 2 === 0 ? '#f8fafc' : '#0284c7';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // Rooftop flagpole & waving pennant
  const fx = sx + w / 2;
  const fy = topY - 12;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(fx, fy);
  ctx.lineTo(fx, fy - 28);
  ctx.stroke();

  const wave = Math.sin(time * 5 + sx * 0.02) * 3.5;
  ctx.fillStyle = flag;
  ctx.beginPath();
  ctx.moveTo(fx, fy - 28);
  ctx.lineTo(fx + 26, fy - 22 + wave);
  ctx.lineTo(fx, fy - 14);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.restore();
}

function drawTree(ctx, sx, baseY, s, color) {
  ctx.save();
  ctx.translate(sx, baseY);
  ctx.scale(s, s);

  ctx.fillStyle = '#78350f';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.fillRect(-7, -28, 14, 32);
  ctx.strokeRect(-7, -28, 14, 32);

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(-16, -34, 18, 0, Math.PI * 2);
  ctx.arc(16, -34, 18, 0, Math.PI * 2);
  ctx.arc(0, -48, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(134, 239, 172, 0.35)';
  ctx.beginPath();
  ctx.arc(-6, -54, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawMidground(ctx, camX, time) {
  const midOff = camX * 0.52;
  const baseY = 304;

  // Distant Wiesn green ground strip
  ctx.fillStyle = '#15803d';
  ctx.fillRect(0, 268, CW, 60);

  // Subtle horizon strip line
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(0, 266, CW, 6);

  // Munich Frauenkirche silhouette
  drawFrauenkirche(ctx, 390 - midOff, baseY);

  // Oktoberfest Ferris wheel (Riesenrad)
  drawFerrisWheel(ctx, 795 - midOff, baseY, time);

  // Bavarian Festzelt tents
  for (const t of FESTZELT_TENTS) {
    const sx = t.x - midOff;
    if (sx < -280 || sx > CW + 60) continue;
    drawFestzelt(ctx, sx, baseY, t, time);
  }

  // Trees tucked between tents
  for (const tr of TREES) {
    const sx = tr.x - midOff;
    if (sx < -60 || sx > CW + 60) continue;
    drawTree(ctx, sx, tr.y, tr.s, tr.c);
  }

  // Distant festive bunting line spanning across midground
  ctx.save();
  ctx.strokeStyle = 'rgba(9, 13, 22, 0.45)';
  ctx.lineWidth = 1.6;
  const buntStart = -((midOff * 0.9) % 180) - 180;
  for (let bx = buntStart; bx < CW + 180; bx += 180) {
    ctx.beginPath();
    ctx.moveTo(bx, 226);
    ctx.quadraticCurveTo(bx + 90, 250, bx + 180, 226);
    ctx.stroke();

    for (let k = 1; k <= 5; k++) {
      const t = k / 6;
      const px = bx + t * 180;
      const py = (1 - t) * (1 - t) * 226 + 2 * (1 - t) * t * 250 + t * t * 226;
      ctx.beginPath();
      ctx.moveTo(px - 6, py);
      ctx.lineTo(px + 6, py);
      ctx.lineTo(px, py + 11);
      ctx.closePath();
      ctx.fillStyle = k % 2 === 0 ? '#f8fafc' : k % 3 === 0 ? '#fbbf24' : '#0284c7';
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawMeadowBack(ctx, camX) {
  // Rolling sunlit meadow hill behind fence
  ctx.beginPath();
  ctx.moveTo(0, COUNTER_Y);
  for (let sx = 0; sx <= CW; sx += 20) {
    const wx = sx + camX;
    const hill = Math.sin(wx * 0.0055) * 14 + Math.cos(wx * 0.011) * 6;
    ctx.lineTo(sx, 314 + hill);
  }
  ctx.lineTo(CW, COUNTER_Y);
  ctx.closePath();
  const mg = ctx.createLinearGradient(0, 298, 0, COUNTER_Y);
  mg.addColorStop(0, '#4ade80');
  mg.addColorStop(0.28, '#22c55e');
  mg.addColorStop(1, '#15803d');
  ctx.fillStyle = mg;
  ctx.fill();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let sx = 0; sx <= CW; sx += 20) {
    const wx = sx + camX;
    const hill = Math.sin(wx * 0.0055) * 14 + Math.cos(wx * 0.011) * 6;
    if (sx === 0) ctx.moveTo(sx, 314 + hill);
    else ctx.lineTo(sx, 314 + hill);
  }
  ctx.stroke();
}

function drawWoodenFence(ctx, camX) {
  const railH = 11;
  const railTopY = FENCE_RAIL_Y;
  const railBotY = 365;

  // Horizontal wooden rails across full viewport
  ctx.fillStyle = '#a16207';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.fillRect(0, railTopY, CW, railH);
  ctx.strokeRect(-2, railTopY, CW + 4, railH);

  ctx.fillStyle = '#854d0e';
  ctx.fillRect(0, railBotY, CW, railH);
  ctx.strokeRect(-2, railBotY, CW + 4, railH);

  // Highlight stripe along top rail edge
  ctx.fillStyle = '#ca8a04';
  ctx.fillRect(0, railTopY + 1.5, CW, 3);
  ctx.fillRect(0, railBotY + 1.5, CW, 3);

  // Fence posts spaced every 96px in world coords
  const postStep = 96;
  const firstPost = Math.floor(camX / postStep) * postStep;
  for (let wx = firstPost; wx <= camX + CW + postStep; wx += postStep) {
    const sx = wx - camX;
    ctx.fillStyle = '#92400e';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.3;
    ctx.fillRect(sx - 9, FENCE_TOP_Y - 2, 18, 66);
    ctx.strokeRect(sx - 9, FENCE_TOP_Y - 2, 18, 66);

    // Post cap bevel
    ctx.fillStyle = '#b45309';
    ctx.fillRect(sx - 10, FENCE_TOP_Y - 5, 20, 6);
    ctx.strokeRect(sx - 10, FENCE_TOP_Y - 5, 20, 6);

    // Wood grain notch
    ctx.strokeStyle = 'rgba(69, 26, 3, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(sx - 3, FENCE_TOP_Y + 8);
    ctx.lineTo(sx - 3, FENCE_TOP_Y + 52);
    ctx.moveTo(sx + 4, FENCE_TOP_Y + 16);
    ctx.lineTo(sx + 4, FENCE_TOP_Y + 46);
    ctx.stroke();
  }
}

function drawForegroundGrass(ctx, camX, time) {
  // Subtle foreground meadow strip
  ctx.fillStyle = '#166534';
  ctx.fillRect(0, 375, CW, 19);

  // Wildflowers
  for (const fl of FLOWERS) {
    const sx = fl.x - camX;
    if (sx < -12 || sx > CW + 12) continue;
    ctx.beginPath();
    ctx.arc(sx, fl.y, fl.r, 0, Math.PI * 2);
    ctx.fillStyle = fl.c;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Gently swaying grass blades along booth rail
  for (const b of GRASS_BLADES) {
    const sx = b.x - camX;
    if (sx < -16 || sx > CW + 16) continue;
    const sway = Math.sin(time * 2.4 + b.x * 0.05) * 2.6 + b.lean;
    ctx.beginPath();
    ctx.moveTo(sx - 3, COUNTER_Y + 2);
    ctx.quadraticCurveTo(sx + sway * 0.4, COUNTER_Y - b.h * 0.6, sx + sway, COUNTER_Y - b.h);
    ctx.quadraticCurveTo(sx + 3, COUNTER_Y - b.h * 0.4, sx + 4, COUNTER_Y + 2);
    ctx.closePath();
    ctx.fillStyle = b.c;
    ctx.fill();
    ctx.strokeStyle = 'rgba(9, 13, 22, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

// ---------------------------------------------------------------------------
// Drawing helpers – Targets (pure crisp comic vector art!)
// ---------------------------------------------------------------------------
function drawChicken(ctx, t, sx, sy) {
  const pal = CHICKEN_PALETTES[t.variant % CHICKEN_PALETTES.length];
  const scale = t.layer === 'far' ? 0.58 : t.layer === 'mid' ? 0.86 : t.layer === 'fence' ? 0.96 : 1.18;
  const facing = t.layer === 'fence' ? (Math.sin(t.flapPhase * 0.25) > 0 ? 1 : -1) : t.vx < 0 ? -1 : 1;
  const wingFlap = t.alive ? Math.sin(t.flapPhase) : -0.6;

  ctx.save();
  ctx.translate(sx, sy);
  if (!t.alive) {
    ctx.globalAlpha = clamp(t.popTimer * 2.6, 0, 1);
    ctx.rotate(t.hitRot || 0.7);
  }
  ctx.scale(facing * scale, scale);

  // Far/Mid/Near flying legs tucked back
  if (t.layer !== 'fence') {
    ctx.strokeStyle = '#ea580c';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, 13);
    ctx.lineTo(-14, 18);
    ctx.moveTo(-1, 14);
    ctx.lineTo(-9, 20);
    ctx.stroke();
  }

  // Tail feathers
  ctx.fillStyle = pal.tail;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-14, -2);
  ctx.lineTo(-27, -12);
  ctx.lineTo(-22, -2);
  ctx.lineTo(-29, 4);
  ctx.lineTo(-15, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Back wing
  if (t.layer !== 'fence') {
    ctx.save();
    ctx.translate(-3, -6);
    ctx.rotate(-0.45 + wingFlap * 0.55);
    ctx.fillStyle = pal.wing;
    ctx.beginPath();
    ctx.ellipse(-2, -10, 13, 6.5, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Body
  ctx.fillStyle = pal.body;
  ctx.beginPath();
  ctx.ellipse(0, 2, 19, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // Belly cream patch
  ctx.fillStyle = pal.belly;
  ctx.beginPath();
  ctx.ellipse(4, 7, 11, 7.5, -0.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 2, 19, 15, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Head
  ctx.fillStyle = pal.body;
  ctx.beginPath();
  ctx.arc(13, -10, 11.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Red scalloped comb
  ctx.fillStyle = pal.comb;
  ctx.beginPath();
  ctx.arc(10, -21, 4.2, Math.PI * 0.7, Math.PI * 2.1);
  ctx.arc(15, -22, 4.5, Math.PI * 0.9, Math.PI * 2.2);
  ctx.arc(20, -19, 3.6, Math.PI * 0.9, Math.PI * 2.3);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 1.9;
  ctx.stroke();

  // Beak
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(22, -12);
  ctx.lineTo(34, -8);
  ctx.lineTo(22, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Wattle under beak
  ctx.fillStyle = pal.comb;
  ctx.beginPath();
  ctx.ellipse(22, -2, 3.5, 5, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Comic eye
  if (t.alive) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(16.5, -12, 4.5, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(18, -12, 1.9, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Hit X-eye
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(13, -15);
    ctx.lineTo(20, -8);
    ctx.moveTo(20, -15);
    ctx.lineTo(13, -8);
    ctx.stroke();
  }

  // Front animated flapping wing
  if (t.layer !== 'fence') {
    ctx.save();
    ctx.translate(-2, 1);
    ctx.rotate(0.2 - wingFlap * 0.72);
    ctx.fillStyle = pal.wing;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(-5, -11, 15, 7.5, -0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else {
    // Cute fence-peeker wing claws gripping wooden rail
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(-5, 16, 4.5, 3, 0, 0, Math.PI * 2);
    ctx.ellipse(7, 16, 4.5, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Hit white flash
  if (!t.alive && t.flash > 0) {
    ctx.globalAlpha = clamp(t.flash * 4, 0, 0.75);
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(2, -2, 26, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawZeppelin(ctx, t, sx, sy, time) {
  const facing = t.vx < 0 ? -1 : 1;
  ctx.save();
  ctx.translate(sx, sy);
  if (!t.alive) {
    ctx.globalAlpha = clamp(t.popTimer * 2.5, 0, 1);
    ctx.rotate(0.45);
  }
  ctx.scale(facing, 1);

  // Tail fins
  ctx.fillStyle = '#dc2626';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-36, -6);
  ctx.lineTo(-52, -22);
  ctx.lineTo(-28, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-36, 6);
  ctx.lineTo(-52, 20);
  ctx.lineTo(-28, 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Spinning mini propeller
  const propH = 8 + Math.sin(time * 28) * 5;
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-48, -propH);
  ctx.lineTo(-48, propH);
  ctx.stroke();

  // Passenger gondola underneath
  ctx.fillStyle = '#475569';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  roundRectPath(ctx, -14, 17, 28, 10, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fde047';
  ctx.fillRect(-9, 20, 5, 4);
  ctx.fillRect(-1, 20, 5, 4);
  ctx.fillRect(7, 20, 5, 4);

  // Main blimp hull
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, 46, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bavarian blue-white banner stripe clipped to hull
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(-48, -6, 96, 12);
  ctx.fillStyle = '#f8fafc';
  for (let x = -44; x < 48; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x, -6);
    ctx.lineTo(x + 7, 0);
    ctx.lineTo(x, 6);
    ctx.lineTo(x - 7, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.ellipse(-6, -11, 28, 5, -0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.ellipse(0, 0, 46, 20, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Nose cone accent
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(41, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();

  // Clean small +50 value pill
  if (t.alive) {
    ctx.save();
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    roundRectPath(ctx, sx - 18, sy - 36, 36, 16, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = 'bold 10.5px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+50', sx, sy - 27.5);
    ctx.restore();
  }
}

function drawMasskrug(ctx, t, sx, sy) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(t.alive ? Math.sin(t.flapPhase * 0.4) * 0.16 : 0.7);
  if (!t.alive) ctx.globalAlpha = clamp(t.popTimer * 2.5, 0, 1);

  // Thick glass handle
  ctx.strokeStyle = INK;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(14, 4, 10, -Math.PI * 0.45, Math.PI * 0.45);
  ctx.stroke();
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 4.5;
  ctx.stroke();

  // Mug glass body
  ctx.fillStyle = '#f59e0b';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  roundRectPath(ctx, -15, -10, 30, 32, 5);
  ctx.fill();
  ctx.stroke();

  // Golden glass dimple highlights
  ctx.fillStyle = '#fde047';
  ctx.globalAlpha *= 0.85;
  ctx.fillRect(-10, -4, 5, 22);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(-12, -8, 3, 26);
  ctx.globalAlpha = t.alive ? 1 : clamp(t.popTimer * 2.5, 0, 1);

  // Frothy white beer foam head
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-9, -12, 8.5, 0, Math.PI * 2);
  ctx.arc(1, -15, 9.5, 0, Math.PI * 2);
  ctx.arc(10, -12, 8, 0, Math.PI * 2);
  ctx.arc(-12, -4, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Tiny foam drip
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(-6, -2, 3, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawScarecrow(ctx, t, sx, sy, time) {
  const wave = t.alive ? Math.sin(time * 5.2 + t.worldX * 0.03) * 0.14 : 0;
  ctx.save();
  ctx.translate(sx, sy);
  if (!t.alive) {
    ctx.globalAlpha = clamp(t.popTimer * 2.4, 0, 1);
    ctx.rotate(0.55);
  }

  // Wooden pole
  ctx.fillStyle = '#78350f';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.fillRect(-4, -10, 8, 56);
  ctx.strokeRect(-4, -10, 8, 56);

  // Waving cross arms
  ctx.save();
  ctx.rotate(wave);
  ctx.fillStyle = '#92400e';
  ctx.fillRect(-30, -4, 60, 7);
  ctx.strokeRect(-30, -4, 60, 7);

  // Straw tufts out of sleeves
  ctx.fillStyle = '#fde047';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * 26, -3);
    ctx.lineTo(dir * 38, -10);
    ctx.lineTo(dir * 35, -1);
    ctx.lineTo(dir * 39, 7);
    ctx.lineTo(dir * 26, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Plaid shirt torso
  ctx.fillStyle = '#ef4444';
  roundRectPath(ctx, -16, -6, 32, 30, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(-15, 6, 30, 5);
  ctx.fillRect(-3, -5, 6, 28);

  // Burlap head
  ctx.fillStyle = '#d6b27c';
  ctx.beginPath();
  ctx.arc(0, -18, 12.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Button eyes & stitched smile
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(-4.5, -20, 2, 0, Math.PI * 2);
  ctx.arc(4.5, -20, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, -16, 5, 0.2, Math.PI - 0.2);
  ctx.stroke();

  // Bavarian Trachtenhut felt hat with feather
  ctx.fillStyle = '#15803d';
  ctx.beginPath();
  ctx.ellipse(0, -27, 17, 4.5, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-10, -27);
  ctx.lineTo(-8, -40);
  ctx.lineTo(9, -39);
  ctx.lineTo(10, -27);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Hat feather
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.ellipse(10, -40, 3, 8, 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

function drawDirndlDackel(ctx, t, sx, sy, time) {
  const facing = t.vx < 0 ? -1 : 1;
  const trot = Math.sin(time * 16 + t.worldX * 0.05) * 4;
  const wag = Math.sin(time * 20) * 5;

  ctx.save();
  ctx.translate(sx, sy);
  if (!t.alive) {
    // Jumps safely upward startled, never harmed!
    ctx.globalAlpha = clamp(t.popTimer * 2.2, 0, 1);
  }
  ctx.scale(facing, 1);

  // Trotting little paws
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.fillStyle = '#78350f';
  for (const [lx, off] of [[-12, trot], [-4, -trot], [10, -trot], [17, trot]]) {
    roundRectPath(ctx, lx - 3, 5 + Math.max(0, off * 0.5), 6, 11, 2.5);
    ctx.fill();
    ctx.stroke();
  }

  // Wagging tail
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-22, -2);
  ctx.lineTo(-30, -10 + wag);
  ctx.stroke();

  // Long sausage body
  ctx.fillStyle = '#92400e';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.3;
  roundRectPath(ctx, -23, -8, 45, 16, 8);
  ctx.fill();
  ctx.stroke();

  // Cute red-white checkered Dirndl vest/bow
  ctx.fillStyle = '#e11d48';
  ctx.fillRect(-10, -8, 22, 16);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-10, -2, 22, 4);
  ctx.fillRect(-2, -8, 4, 16);
  ctx.strokeRect(-10, -8, 22, 16);

  // Cute white apron bow on top
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.ellipse(-3, -10, 5, 3, -0.3, 0, Math.PI * 2);
  ctx.ellipse(5, -10, 5, 3, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = '#92400e';
  ctx.beginPath();
  ctx.ellipse(23, -8, 10, 8.5, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Snout
  ctx.fillStyle = '#78350f';
  ctx.beginPath();
  ctx.ellipse(32, -5, 5.5, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Nose
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(36.5, -6.5, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Floppy dachshund ear
  ctx.fillStyle = '#451a03';
  ctx.beginPath();
  ctx.ellipse(18, -3, 4.5, 9, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Eye
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(25, -10, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(26, -10, 1.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Clear -15 avoid badge
  if (t.alive) {
    ctx.save();
    ctx.fillStyle = '#f43f5e';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    roundRectPath(ctx, sx - 17, sy - 33, 34, 15, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('-15', sx, sy - 25);
    ctx.restore();
  }
}

function drawTarget(ctx, t, camX, time) {
  const sx = t.worldX - camX;
  if (sx < -95 || sx > CW + 95) return;

  if (t.kind === 'chicken') {
    drawChicken(ctx, t, sx, t.y);
  } else if (t.kind === 'zeppelin') {
    drawZeppelin(ctx, t, sx, t.y, time);
  } else if (t.kind === 'masskrug') {
    drawMasskrug(ctx, t, sx, t.y);
  } else if (t.kind === 'scarecrow') {
    drawScarecrow(ctx, t, sx, t.y, time);
  } else if (t.kind === 'dackel') {
    drawDirndlDackel(ctx, t, sx, t.y, time);
  }
}

// ---------------------------------------------------------------------------
// Bottom booth counter + 8-shell brass shotgun ammo bar + panorama minimap
// ---------------------------------------------------------------------------
function drawShotgunShell(ctx, x, y, w, h, loaded, reloadAnim) {
  ctx.save();
  const slideOffset = loaded && reloadAnim > 0 ? Math.sin(reloadAnim * Math.PI) * -9 : 0;
  ctx.translate(x, y + slideOffset);

  if (!loaded) {
    // Empty shell recess
    roundRectPath(ctx, -w / 2, -h, w, h, 3);
    ctx.fillStyle = 'rgba(9, 13, 22, 0.55)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.25)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Crimson hull
  roundRectPath(ctx, -w / 2, -h, w, h - 7, 2.5);
  ctx.fillStyle = '#dc2626';
  ctx.fill();
  // Specular highlight
  ctx.fillStyle = '#f87171';
  ctx.fillRect(-w / 2 + 2, -h + 2, 3.2, h - 11);

  // Brass base cap
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(-w / 2 - 0.5, -9, w + 1, 9);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(-w / 2 + 2, -8, 3.5, 7);

  // Rim lip
  ctx.fillStyle = '#ca8a04';
  ctx.fillRect(-w / 2 - 1.5, -2.5, w + 3, 2.8);

  // Comic ink outline
  roundRectPath(ctx, -w / 2, -h, w, h, 2.5);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  ctx.stroke();

  ctx.restore();
}

function drawCounterHUD(ctx, state) {
  const { camX, p1Ammo, p2Ammo, mode, p1ReloadFlash, p2ReloadFlash, targets, p1Color, p2Color, time } = state;

  // Dark walnut wooden booth counter
  const wood = ctx.createLinearGradient(0, COUNTER_Y, 0, CH);
  wood.addColorStop(0, '#57280a');
  wood.addColorStop(0.25, '#3f1d08');
  wood.addColorStop(1, '#1e0e04');
  ctx.fillStyle = wood;
  ctx.fillRect(0, COUNTER_Y, CW, CH - COUNTER_Y);

  // Brass trim strip
  ctx.fillStyle = '#b45309';
  ctx.fillRect(0, COUNTER_Y, CW, 5);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, COUNTER_Y);
  ctx.lineTo(CW, COUNTER_Y);
  ctx.stroke();

  // Panorama Minimap (left side)
  const mmX = 16;
  const mmY = COUNTER_Y + 8;
  const mmW = 168;
  const mmH = 20;
  ctx.fillStyle = 'rgba(9, 13, 22, 0.85)';
  roundRectPath(ctx, mmX, mmY, mmW, mmH, 5);
  ctx.fill();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Dots for active targets inside minimap
  for (const t of targets) {
    if (!t.alive) continue;
    const dx = mmX + 4 + (clamp(t.worldX, 0, WORLD_W) / WORLD_W) * (mmW - 8);
    const dy = mmY + 4 + (clamp(t.y, 40, 360) / 360) * (mmH - 8);
    ctx.beginPath();
    ctx.arc(dx, dy, t.kind === 'zeppelin' ? 3 : 2, 0, Math.PI * 2);
    ctx.fillStyle = t.kind === 'dackel' ? '#f43f5e' : t.kind === 'chicken' ? '#fbbf24' : '#38bdf8';
    ctx.fill();
  }

  // Viewport frame on minimap
  const viewW = (CW / WORLD_W) * mmW;
  const viewX = mmX + (camX / WORLD_W) * mmW;
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  ctx.strokeRect(viewX, mmY + 1, viewW, mmH - 2);

  // Small panorama label
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 9.5px "Space Grotesk", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('PANORAMA', mmX + 4, COUNTER_Y + 36);

  // If 2P mode: P2 compact shell strip on center-left
  if (mode === '2p') {
    const p2Start = 206;
    ctx.fillStyle = p2Color;
    ctx.font = 'bold 10.5px "Space Grotesk", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('P2', p2Start, COUNTER_Y + 25);
    for (let i = 0; i < MAX_AMMO; i++) {
      drawShotgunShell(ctx, p2Start + 28 + i * 16, COUNTER_Y + 41, 11, 24, i < p2Ammo, p2ReloadFlash);
    }
  } else if (p1Ammo === 0) {
    // Clean pulsing reload hint when magazine empty
    const pulse = 0.65 + Math.sin(time * 9) * 0.35;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    roundRectPath(ctx, 290, COUNTER_Y + 13, 190, 24, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MAGAZIN LEER · [R]', 385, COUNTER_Y + 25);
    ctx.restore();
  } else {
    ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.font = 'bold 11px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Maus / [WASD/Pfeile] · [SPACE/ENTER] Schuss · [R] Nachladen', 378, COUNTER_Y + 25);
  }

  // Right side: 8-shell brass shotgun ammo bar for P1
  ctx.fillStyle = p1Color;
  ctx.font = 'bold 11px "Space Grotesk", sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(mode === '2p' ? 'P1' : `${p1Ammo}/${MAX_AMMO}`, CW - 184, COUNTER_Y + 25);

  for (let i = 0; i < MAX_AMMO; i++) {
    const sx = CW - 166 + i * 21;
    drawShotgunShell(ctx, sx, COUNTER_Y + 42, 13.5, 31, i < p1Ammo, p1ReloadFlash);
  }
}

function drawCrosshair(ctx, x, y, color, label, ammo, flash) {
  ctx.save();
  ctx.translate(x, y);

  if (flash > 0) {
    ctx.beginPath();
    ctx.arc(0, 0, 16 + (1 - flash * 8) * 18, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.globalAlpha = clamp(flash * 6, 0, 0.9);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  const r = 15;
  const ringColor = ammo === 0 ? '#94a3b8' : color;

  // Dark comic ink backing ring for sharp contrast over clouds and wood
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-24, 0);
  ctx.lineTo(-9, 0);
  ctx.moveTo(9, 0);
  ctx.lineTo(24, 0);
  ctx.moveTo(0, -24);
  ctx.lineTo(0, -9);
  ctx.moveTo(0, 9);
  ctx.lineTo(0, 24);
  ctx.stroke();

  // Foreground colored crosshair
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-24, 0);
  ctx.lineTo(-9, 0);
  ctx.moveTo(9, 0);
  ctx.lineTo(24, 0);
  ctx.moveTo(0, -24);
  ctx.lineTo(0, -9);
  ctx.moveTo(0, 9);
  ctx.lineTo(0, 24);
  ctx.stroke();

  // Center precision dot
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = ringColor;
  ctx.beginPath();
  ctx.arc(0, 0, 2, 0, Math.PI * 2);
  ctx.fill();

  if (label) {
    ctx.fillStyle = ringColor;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    roundRectPath(ctx, -14, r + 5, 28, 13, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = 'bold 9.5px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, r + 11.8);
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Main launcher
// ---------------------------------------------------------------------------
export function launchMoorhuhnV2(container, activePlayerId, deps, onFinish) {
  if (!container || typeof document === 'undefined') {
    throw new Error('launchMoorhuhnV2 requires a valid DOM container element.');
  }

  const F = deps?.F || null;
  const sfx = (method, ...args) => {
    try {
      F?.[method]?.(...args);
    } catch {
      // Sound helper optional
    }
  };

  injectStylesOnce();

  const isMausi = activePlayerId === 'mausi';
  const p1Name = deps?.playerName || (isMausi ? 'Mausi' : 'Prollo');
  const p2Name = deps?.opponentName || (isMausi ? 'Prollo' : 'Mausi');
  const p1Color = isMausi ? '#f472b6' : '#fbbf24';
  const p2Color = isMausi ? '#fbbf24' : '#f472b6';
  const aiColor = '#38bdf8';

  const hasHostAbort = Boolean(
    deps?.hasHostAbort ?? container.closest?.('.modal-card')?.querySelector?.('.minigame-abort-bar')
  );

  // Safely clear container before mounting shell
  container.innerHTML = '';

  let mode = '1p'; // '1p' | '2p'
  let ready = false; // false while Ready Overlay is open; true once active play starts
  let ended = false;
  let cleanedUp = false;
  let finishCalled = false;

  let scoreP1 = 0;
  let scoreP2 = 0;
  let aiScore = 0;
  let p1Ammo = MAX_AMMO;
  let p2Ammo = MAX_AMMO;
  let timeLeft = MATCH_DURATION;
  let camX = Math.round(MAX_CAM_X / 2);

  let p1X = CW * 0.44;
  let p1Y = CH * 0.44;
  let p2X = CW * 0.62;
  let p2Y = CH * 0.44;
  let p1Flash = 0;
  let p2Flash = 0;
  let p1ReloadFlash = 0;
  let p2ReloadFlash = 0;
  let p1ShotCooldown = 0;
  let p2ShotCooldown = 0;
  let screenFlash = 0;
  let penaltyFlash = 0;

  // Live AI shooter state (1P mode)
  const ai = {
    x: CW * 0.68,
    y: CH * 0.38,
    targetId: null,
    fireTimer: 1.45,
    flash: 0,
  };

  let nextId = 1;
  let targets = [];
  let feathers = [];
  let shells = [];
  let floats = [];
  let keys = new Set();

  let fenceSpawnTimer = 1.6;
  let zeppelinTimer = 5.5;
  let masskrugTimer = 3.2;
  let scarecrowTimer = 2.6;
  let dackelTimer = 4.4;

  let elapsed = 0;
  let lastBadgeUpdate = 0;
  let lastTs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  let rafId = 0;
  let readyOverlay = null;

  function buildPayload(overrides = {}) {
    const twoPlayer = mode === '2p';
    const opponentScore = twoPlayer ? scoreP2 : aiScore;
    const won =
      typeof overrides.won === 'boolean'
        ? overrides.won
        : scoreP1 >= MIN_PRIZE_SCORE && scoreP1 >= opponentScore;
    const bestForPrize = twoPlayer ? Math.max(scoreP1, scoreP2) : scoreP1;
    const wonRose = bestForPrize >= ROSE_SCORE;
    const loveBonus =
      scoreP1 >= MIN_PRIZE_SCORE
        ? Math.round(scoreP1 * 0.85) + (scoreP1 >= ROSE_SCORE ? 160 : 35)
        : 0;
    const cashPrize =
      scoreP1 >= ROSE_SCORE ? 180 : scoreP1 >= 140 ? 110 : scoreP1 >= MIN_PRIZE_SCORE ? 60 : 0;

    let summary = overrides.summary;
    if (!summary) {
      if (twoPlayer) {
        const winner =
          scoreP1 === scoreP2
            ? 'Unentschieden!'
            : scoreP1 > scoreP2
              ? `${p1Name} gewinnt!`
              : `${p2Name} gewinnt!`;
        summary = `${p1Name}: ${scoreP1} Pkt. · ${p2Name}: ${scoreP2} Pkt. – ${winner}`;
      } else {
        const outcome =
          scoreP1 > aiScore
            ? `${p1Name} schlägt den KI-Schützen!`
            : scoreP1 === aiScore
              ? 'Unentschieden gegen den KI-Schützen!'
              : 'KI-Schütze liegt vorn!';
        summary = `${p1Name}: ${scoreP1} Pkt. · KI-Schütze: ${aiScore} Pkt. – ${outcome}`;
      }
    }

    return {
      won,
      score: scoreP1,
      aiScore: opponentScore,
      loveBonus: typeof overrides.loveBonus === 'number' ? overrides.loveBonus : loveBonus,
      cashPrize: typeof overrides.cashPrize === 'number' ? overrides.cashPrize : cashPrize,
      wonRose: typeof overrides.wonRose === 'boolean' ? overrides.wonRose : wonRose,
      summary,
      // Legacy Rr compatibility aliases for If('moorhuhn')
      scoreP1,
      scoreP2: twoPlayer ? scoreP2 : null,
      twoPlayer,
    };
  }

  function emitFinishOnce(payload) {
    if (finishCalled) return;
    finishCalled = true;
    cleanup();
    if (typeof onFinish === 'function') {
      onFinish(payload);
    }
  }

  function handleAbort() {
    if (ended || finishCalled) return;
    ended = true;
    const payload = buildPayload({
      won: false,
      loveBonus: 0,
      cashPrize: 0,
      wonRose: false,
      summary: 'Abgebrochen',
    });
    emitFinishOnce(payload);
  }

  const shell = mountComicStageShell(container, {
    title: 'Wiesn-Moorhuhn 2.0',
    subtitle: 'Oktoberfest Panorama-Schießbude',
    badges: [
      { label: '1P vs. KI-Schütze', tone: 'info', icon: '🎯' },
      { label: `45.0s`, tone: 'amber', icon: '⏱️' },
      { label: `0 Pkt.`, tone: 'emerald', icon: '🏆' },
    ],
    controlsHint: 'Maus / [WASD] + [SPACE] Schießen · [R] / Rechtsklick Nachladen · [M] 1P/2P · [ESC] Abbruch',
    accent: '#f59e0b',
    onAbort: hasHostAbort ? null : handleAbort,
    hasHostAbort,
  });

  // Dedicated slim toolbar above stage (never overwritten by shell.setBadges)
  const toolbarEl = document.createElement('div');
  toolbarEl.className = 'mh-v2-toolbar';
  toolbarEl.innerHTML = `
    <div class="mh-v2-toolbar-group">
      <button type="button" id="mh-mode-btn" class="mh-v2-btn mh-v2-btn-cyan">🤖 1P vs. KI-Schütze [M]</button>
      <button type="button" id="mh-reload-btn" class="mh-v2-btn mh-v2-btn-amber">🔄 Nachladen [R]</button>
    </div>
    <div class="mh-v2-toolbar-group" id="mh-live-readout" style="font-size:12.5px; font-weight:800; color:#f8fafc;">
      <span id="mh-score-pill" class="mh-v2-chip">🎯 ${p1Name}: 0 · KI: 0</span>
    </div>
  `;
  shell.bodyEl.insertBefore(toolbarEl, shell.stageEl);

  const stageWrap = document.createElement('div');
  stageWrap.id = 'mh-stage';
  stageWrap.innerHTML = `<canvas id="mh-canvas" width="${CW}" height="${CH}"></canvas>`;
  shell.stageEl.appendChild(stageWrap);

  const legendEl = document.createElement('div');
  legendEl.className = 'mh-v2-legend';
  legendEl.innerHTML = `
    <span class="mh-v2-chip">Weit: +25</span>
    <span class="mh-v2-chip">Zaun-Gucker: +20</span>
    <span class="mh-v2-chip">Mitte: +15</span>
    <span class="mh-v2-chip">Nah: +10</span>
    <span class="mh-v2-chip" style="color:#fde047;">Zeppelin: +50</span>
    <span class="mh-v2-chip" style="color:#7dd3fc;">Maßkrug: +30</span>
    <span class="mh-v2-chip" style="color:#86efac;">Vogelscheuche: +40</span>
    <span class="mh-v2-chip" style="color:#fda4af;">Dirndl-Dackel: -15</span>
  `;
  shell.bodyEl.appendChild(legendEl);

  const canvas = stageWrap.querySelector('#mh-canvas');
  const ctx = canvas.getContext('2d');
  const modeBtn = toolbarEl.querySelector('#mh-mode-btn');
  const reloadBtn = toolbarEl.querySelector('#mh-reload-btn');
  const scorePill = toolbarEl.querySelector('#mh-score-pill');

  // Crisp DPR scaling for logical 760×440 canvas
  function syncCanvasDpr() {
    if (typeof window === 'undefined') return;
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    const targetW = Math.round(CW * dpr);
    const targetH = Math.round(CH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  syncCanvasDpr();

  // -------------------------------------------------------------------------
  // Target spawning
  // -------------------------------------------------------------------------
  function spawnFlyingChicken(randomX = false) {
    const roll = Math.random();
    const layer = roll < 0.36 ? 'far' : roll < 0.72 ? 'mid' : 'near';
    const dir = Math.random() < 0.5 ? 1 : -1;
    const y =
      layer === 'far'
        ? randRange(76, 162)
        : layer === 'mid'
          ? randRange(158, 252)
          : randRange(236, 304);
    const speed =
      layer === 'far'
        ? randRange(148, 218)
        : layer === 'mid'
          ? randRange(102, 155)
          : randRange(72, 114);
    const radius = layer === 'far' ? 19 : layer === 'mid' ? 26 : 33;
    const pts = layer === 'far' ? 25 : layer === 'mid' ? 15 : 10;

    targets.push({
      id: nextId++,
      kind: 'chicken',
      isChicken: true,
      layer,
      variant: Math.floor(Math.random() * CHICKEN_PALETTES.length),
      worldX: randomX ? randRange(80, WORLD_W - 80) : dir > 0 ? -55 : WORLD_W + 55,
      y,
      baseY: y,
      vx: speed * dir,
      vy: 0,
      radius,
      pts,
      alive: true,
      popTimer: 0,
      flash: 0,
      flapPhase: Math.random() * Math.PI * 2,
      hitRot: 0,
    });
  }

  function ensureChickens(initial = false) {
    let aliveCount = 0;
    for (const t of targets) {
      if (t.alive && t.kind === 'chicken' && t.layer !== 'fence') aliveCount++;
    }
    while (aliveCount < MIN_WORLD_CHICKENS) {
      spawnFlyingChicken(initial);
      aliveCount++;
    }
  }

  function spawnFencePeeker() {
    const alivePeekers = targets.filter((t) => t.alive && t.kind === 'chicken' && t.layer === 'fence').length;
    if (alivePeekers >= 2) return;
    const wx = clamp(camX + randRange(95, CW - 95), 90, WORLD_W - 90);
    targets.push({
      id: nextId++,
      kind: 'chicken',
      isChicken: true,
      layer: 'fence',
      variant: Math.floor(Math.random() * CHICKEN_PALETTES.length),
      worldX: wx,
      y: FENCE_TOP_Y + 34,
      peekTargetY: FENCE_TOP_Y - 12,
      hiddenY: FENCE_TOP_Y + 38,
      vx: 0,
      vy: 0,
      radius: 26,
      pts: 20,
      alive: true,
      popTimer: 0,
      flash: 0,
      flapPhase: Math.random() * Math.PI * 2,
      peekPhase: 'up', // 'up' -> 'hold' -> 'down'
      holdTimer: randRange(1.5, 2.5),
      hitRot: 0,
    });
  }

  function spawnZeppelin() {
    if (targets.some((t) => t.alive && t.kind === 'zeppelin')) return;
    const dir = Math.random() < 0.5 ? 1 : -1;
    targets.push({
      id: nextId++,
      kind: 'zeppelin',
      isChicken: false,
      layer: 'far',
      worldX: dir > 0 ? -90 : WORLD_W + 90,
      y: randRange(60, 108),
      vx: randRange(78, 102) * dir,
      radius: 42,
      pts: 50,
      alive: true,
      popTimer: 0,
      flapPhase: 0,
    });
  }

  function spawnMasskrug() {
    if (targets.filter((t) => t.alive && t.kind === 'masskrug').length >= 2) return;
    const dir = Math.random() < 0.5 ? 1 : -1;
    const y = randRange(130, 260);
    targets.push({
      id: nextId++,
      kind: 'masskrug',
      isChicken: false,
      layer: 'mid',
      worldX: dir > 0 ? -50 : WORLD_W + 50,
      y,
      baseY: y,
      vx: randRange(108, 145) * dir,
      radius: 26,
      pts: 30,
      alive: true,
      popTimer: 0,
      flapPhase: Math.random() * Math.PI * 2,
    });
  }

  function spawnScarecrow() {
    if (targets.some((t) => t.alive && t.kind === 'scarecrow')) return;
    const wx = clamp(camX + randRange(120, CW - 120), 110, WORLD_W - 110);
    targets.push({
      id: nextId++,
      kind: 'scarecrow',
      isChicken: false,
      layer: 'fence',
      worldX: wx,
      y: FENCE_TOP_Y - 12,
      vx: 0,
      radius: 30,
      pts: 40,
      alive: true,
      life: randRange(5.0, 6.8),
      popTimer: 0,
      flapPhase: 0,
    });
  }

  function spawnDackel() {
    if (targets.some((t) => t.alive && t.kind === 'dackel')) return;
    const dir = Math.random() < 0.5 ? 1 : -1;
    targets.push({
      id: nextId++,
      kind: 'dackel',
      isChicken: false,
      layer: 'fence',
      worldX: dir > 0 ? Math.max(0, camX - 60) : Math.min(WORLD_W, camX + CW + 60),
      y: FENCE_RAIL_Y - 8,
      vx: randRange(66, 92) * dir,
      radius: 28,
      pts: -15,
      alive: true,
      popTimer: 0,
      flapPhase: 0,
    });
  }

  // Initial lively scene right behind Ready Overlay
  ensureChickens(true);
  spawnFencePeeker();
  if (targets.filter((t) => t.alive && t.layer === 'fence').length < MIN_WORLD_CLOSE) {
    spawnFencePeeker();
  }

  // -------------------------------------------------------------------------
  // Particles, floating text & spent brass casings
  // -------------------------------------------------------------------------
  function burstParticles(worldX, y, color, count = 11, isFeather = false) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + randRange(-0.35, 0.35);
      const spd = randRange(48, 145);
      feathers.push({
        worldX,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 45,
        rot: randRange(0, Math.PI * 2),
        vrot: randRange(-6, 6),
        color,
        isFeather,
        size: isFeather ? randRange(5, 8.5) : randRange(3, 5.5),
        life: randRange(0.55, 0.95),
        maxLife: 0.95,
      });
    }
  }

  function addFloat(worldX, y, text, color) {
    floats.push({ worldX, y, text, color, life: 1.0, maxLife: 1.0 });
  }

  function ejectCasing(player) {
    const startX = player === 'p2' ? 280 : CW - 110;
    shells.push({
      x: startX,
      y: COUNTER_Y + 20,
      vx: randRange(55, 135) * (player === 'p2' ? -1 : 1),
      vy: randRange(-190, -110),
      rot: randRange(0, Math.PI),
      vrot: randRange(7, 13),
      life: 0.72,
    });
  }

  // -------------------------------------------------------------------------
  // HUD & mode synchronization
  // -------------------------------------------------------------------------
  function syncModeUI() {
    if (mode === '2p') {
      modeBtn.textContent = '👥 2P-Duell [M]';
      modeBtn.className = 'mh-v2-btn mh-v2-btn-pink';
    } else {
      modeBtn.textContent = '🤖 1P vs. KI-Schütze [M]';
      modeBtn.className = 'mh-v2-btn mh-v2-btn-cyan';
    }
    syncBadges(true);
  }

  function syncBadges(force = false) {
    const now = elapsed;
    if (!force && now - lastBadgeUpdate < 0.09) return;
    lastBadgeUpdate = now;

    if (mode === '2p') {
      scorePill.textContent = `P1 ${p1Name}: ${scoreP1} · P2 ${p2Name}: ${scoreP2}`;
      shell.setBadges([
        { label: `2P-Duell`, tone: 'pink', icon: '👥' },
        { label: `${timeLeft.toFixed(1)}s`, tone: timeLeft <= 10 ? 'danger' : 'amber', icon: '⏱️' },
        { label: `${scoreP1} : ${scoreP2}`, tone: 'emerald', icon: '🏆' },
      ]);
    } else {
      scorePill.textContent = `🎯 ${p1Name}: ${scoreP1} · KI: ${aiScore}`;
      shell.setBadges([
        { label: `1P vs. KI`, tone: 'info', icon: '🤖' },
        { label: `${timeLeft.toFixed(1)}s`, tone: timeLeft <= 10 ? 'danger' : 'amber', icon: '⏱️' },
        { label: `${scoreP1} vs. ${aiScore}`, tone: 'emerald', icon: '🏆' },
      ]);
    }
  }

  function mountIntroOverlay() {
    if (readyOverlay) {
      readyOverlay.destroy();
      readyOverlay = null;
    }
    const twoP = mode === '2p';
    readyOverlay = mountReadyOverlay(stageWrap, {
      title: 'Wiesn-Moorhuhn 2.0',
      badge: twoP ? '45 SEK. · 2P-DUELL' : '45 SEK. · 1P VS. KI-SCHÜTZE',
      playerColor: p1Color,
      playerLabel: twoP
        ? `${p1Name} (P1) vs. ${p2Name} (P2)`
        : `${p1Name} (P1) vs. KI-Schütze (Blau)`,
      controls: twoP
        ? [
            'P1: Maus / [WASD] + [SPACE] Schuss · [R] Nachladen',
            'P2: [Pfeile] + [ENTER] Schuss · [L / Shift-R] Nachladen',
            '[M] Modus wechseln · [ESC] Abbruch',
          ]
        : [
            'Maus oder [WASD / Pfeile]: Zielen & Panorama',
            'Linksklick / [SPACE / ENTER]: Schießen',
            '[R / Rechtsklick]: Nachladen · [M] 1P/2P',
          ],
      rewardText: `Ab ${MIN_PRIZE_SCORE} Pkt.: Bonus · Ab ${ROSE_SCORE} Pkt.: Pracht-Rose!`,
      accentColor: '#f59e0b',
      onStart: () => {
        if (ended || cleanedUp) return;
        ready = true;
        modeBtn.disabled = true;
        lastTs = typeof performance !== 'undefined' ? performance.now() : Date.now();
        canvas.style.cursor = 'none';
        syncBadges(true);
      },
    });
  }

  function toggleMode() {
    if (ready || ended) return;
    mode = mode === '1p' ? '2p' : '1p';
    syncModeUI();
    mountIntroOverlay();
  }

  // -------------------------------------------------------------------------
  // Shooting & Reloading
  // -------------------------------------------------------------------------
  function reload(who = 'p1') {
    if (ended) return;
    if (who === 'p2') {
      if (p2Ammo >= MAX_AMMO) return;
      p2Ammo = MAX_AMMO;
      p2ReloadFlash = 1.0;
      p2ShotCooldown = 0.14;
      sfx('reload');
      addFloat(camX + p2X, p2Y - 22, 'Nachgeladen', p2Color);
      return;
    }
    if (p1Ammo >= MAX_AMMO) return;
    p1Ammo = MAX_AMMO;
    p1ReloadFlash = 1.0;
    p1ShotCooldown = 0.14;
    sfx('reload');
    addFloat(camX + p1X, p1Y - 22, 'Nachgeladen', p1Color);
  }

  function resolveHitAt(worldX, y, shooter) {
    // Check targets front-to-back
    const ordered = targets
      .filter((t) => t.alive)
      .sort((a, b) => (LAYER_ORDER[b.layer] || 1) - (LAYER_ORDER[a.layer] || 1));

    for (const t of ordered) {
      const hitPad = t.kind === 'zeppelin' ? 14 : t.kind === 'scarecrow' ? 12 : 9;
      if (Math.hypot(t.worldX - worldX, t.y - y) <= t.radius + hitPad) {
        if (shooter === 'ai' && t.kind === 'dackel') continue;

        t.alive = false;
        t.popTimer = 0.42;
        t.flash = 0.25;
        t.hitRot = Math.random() < 0.5 ? -0.65 : 0.65;

        if (t.kind === 'dackel') {
          if (shooter === 'p1') scoreP1 = Math.max(0, scoreP1 - 15);
          else if (shooter === 'p2') scoreP2 = Math.max(0, scoreP2 - 15);
          penaltyFlash = 0.35;
          sfx('bump');
          burstParticles(t.worldX, t.y, '#f8fafc', 7, false);
          addFloat(t.worldX, t.y - 24, '-15 Dackel', '#fda4af');
          return t;
        }

        const pts = t.pts;
        if (shooter === 'p1') scoreP1 += pts;
        else if (shooter === 'p2') scoreP2 += pts;
        else aiScore += pts;

        if (t.kind === 'zeppelin') {
          sfx('shinySparkle');
          burstParticles(t.worldX, t.y, '#fde047', 16, false);
          burstParticles(t.worldX, t.y, '#38bdf8', 8, false);
          addFloat(
            t.worldX,
            t.y - 20,
            shooter === 'ai' ? `KI +${pts}` : `+${pts} Zeppelin`,
            shooter === 'ai' ? aiColor : '#fde047'
          );
        } else if (t.kind === 'masskrug') {
          sfx('cashRegister');
          burstParticles(t.worldX, t.y, '#ffffff', 11, false);
          burstParticles(t.worldX, t.y, '#fbbf24', 7, false);
          addFloat(
            t.worldX,
            t.y - 18,
            shooter === 'ai' ? `KI +${pts}` : `+${pts} Maßkrug`,
            shooter === 'ai' ? aiColor : '#7dd3fc'
          );
        } else if (t.kind === 'scarecrow') {
          sfx('cashRegister');
          burstParticles(t.worldX, t.y, '#fde047', 14, true);
          addFloat(
            t.worldX,
            t.y - 26,
            shooter === 'ai' ? `KI +${pts}` : `+${pts} Scheuche`,
            shooter === 'ai' ? aiColor : '#86efac'
          );
        } else {
          const pal = CHICKEN_PALETTES[t.variant % CHICKEN_PALETTES.length];
          burstParticles(t.worldX, t.y, pal.feather, 11, true);
          burstParticles(t.worldX, t.y, pal.belly, 4, true);
          addFloat(
            t.worldX,
            t.y - 18,
            shooter === 'ai' ? `KI +${pts}` : `+${pts}`,
            shooter === 'ai' ? aiColor : pts >= 20 ? '#fde047' : '#86efac'
          );
        }
        return t;
      }
    }
    return null;
  }

  function fire(who = 'p1', screenX = null, screenY = null) {
    if (!ready || ended) return;

    if (who === 'p2') {
      if (p2ShotCooldown > 0) return;
      if (p2Ammo <= 0) {
        addFloat(camX + p2X, p2Y - 18, 'LEER! [L]', '#fda4af');
        sfx('tone', 145, 0.06, 'square', 0.08);
        return;
      }
      p2Ammo--;
      p2Flash = 0.14;
      p2ShotCooldown = 0.1;
      screenFlash = 0.06;
      sfx('shot');
      ejectCasing('p2');
      resolveHitAt(camX + (screenX ?? p2X), screenY ?? p2Y, 'p2');
      syncBadges(true);
      return;
    }

    if (p1ShotCooldown > 0) return;
    if (p1Ammo <= 0) {
      addFloat(camX + p1X, p1Y - 18, 'LEER! [R]', '#fda4af');
      sfx('tone', 145, 0.06, 'square', 0.08);
      return;
    }
    p1Ammo--;
    p1Flash = 0.14;
    p1ShotCooldown = 0.1;
    screenFlash = 0.07;
    sfx('shot');
    ejectCasing('p1');
    resolveHitAt(camX + (screenX ?? p1X), screenY ?? p1Y, 'p1');
    syncBadges(true);
  }

  // -------------------------------------------------------------------------
  // Match End / Force Finish
  // -------------------------------------------------------------------------
  function finishMatch(forceWinOverride) {
    if (ended || cleanedUp) return;
    ended = true;
    timeLeft = Math.max(0, timeLeft);
    if (readyOverlay) {
      readyOverlay.destroy();
      readyOverlay = null;
    }
    modeBtn.disabled = true;
    reloadBtn.disabled = true;
    canvas.style.cursor = 'default';
    sfx('loveFanfare');

    const payload = buildPayload(
      typeof forceWinOverride === 'boolean' ? { won: forceWinOverride } : {}
    );
    syncBadges(true);

    const detailsParts = [];
    if (payload.loveBonus > 0) detailsParts.push(`+${payload.loveBonus} ❤️`);
    if (payload.cashPrize > 0) detailsParts.push(`+${payload.cashPrize} €`);
    if (payload.wonRose) detailsParts.push('🌹 Pracht-Rose gewonnen!');
    if (!detailsParts.length) {
      detailsParts.push(`Mind. ${MIN_PRIZE_SCORE} Pkt. für Bonus & Preisgeld.`);
    }

    shell.showResult({
      won: payload.won,
      stampText: payload.wonRose ? 'PRACHT-ROSE!' : payload.won ? 'SIEG!' : 'BEENDET',
      summary: payload.summary,
      details: detailsParts.join(' · '),
      exitLabel: '🚪 Weiter [ENTER]',
      onExit: () => emitFinishOnce(payload),
    });

    const exitBtn = shell.endBarEl?.querySelector?.('[data-plf-finish-exit="1"]');
    if (exitBtn) {
      exitBtn.id = 'mh-exit-btn';
      exitBtn.setAttribute('data-plf-finish-exit', '1');
      try {
        exitBtn.focus({ preventScroll: true });
      } catch {
        // Ignore focus failure
      }
    }
  }

  // -------------------------------------------------------------------------
  // Simulation update
  // -------------------------------------------------------------------------
  function updateAmbient(dt) {
    elapsed += dt;
    ensureChickens(false);

    for (const t of targets) {
      if (!t.alive) {
        t.popTimer -= dt;
        t.flash = Math.max(0, (t.flash || 0) - dt);
        if (t.kind === 'dackel') {
          t.worldX += Math.sign(t.vx || 1) * 260 * dt;
          t.y -= 55 * dt;
        } else if (t.kind === 'chicken' && t.layer !== 'fence') {
          t.y += 155 * dt;
        }
        continue;
      }

      t.flapPhase += dt * (t.kind === 'chicken' ? (t.layer === 'far' ? 11 : 8.5) : 5);

      if (t.kind === 'chicken' && t.layer === 'fence') {
        if (t.peekPhase === 'up') {
          t.y -= 78 * dt;
          if (t.y <= t.peekTargetY) {
            t.y = t.peekTargetY;
            t.peekPhase = 'hold';
          }
        } else if (t.peekPhase === 'hold') {
          t.holdTimer -= dt;
          if (t.holdTimer <= 0) t.peekPhase = 'down';
        } else {
          t.y += 72 * dt;
          if (t.y >= t.hiddenY) t.alive = false;
        }
      } else if (t.kind === 'scarecrow') {
        t.life -= dt;
        if (t.life <= 0) t.alive = false;
      } else if (t.kind === 'dackel') {
        t.worldX += t.vx * dt;
        if (t.worldX < -90 || t.worldX > WORLD_W + 90) t.alive = false;
      } else if (t.kind === 'zeppelin') {
        t.worldX += t.vx * dt;
        t.y += Math.sin(elapsed * 1.4) * 8 * dt;
        if (t.worldX < -130 || t.worldX > WORLD_W + 130) t.alive = false;
      } else if (t.kind === 'masskrug') {
        t.worldX += t.vx * dt;
        t.y = t.baseY + Math.sin(t.flapPhase * 0.7) * 14;
        if (t.worldX < -80 || t.worldX > WORLD_W + 80) t.alive = false;
      } else {
        // Flying chicken
        t.worldX += t.vx * dt;
        t.y = t.baseY + Math.sin(t.flapPhase * 0.5) * (t.layer === 'far' ? 10 : 16);
        if (t.worldX < -90 || t.worldX > WORLD_W + 90) t.alive = false;
      }
    }

    targets = targets.filter((t) => t.alive || t.popTimer > 0);
  }

  function updateAI(dt) {
    if (mode !== '1p') return;
    ai.flash = Math.max(0, ai.flash - dt);

    // Pick visible positive target (never Dackel)
    let target = targets.find((t) => t.id === ai.targetId && t.alive && t.kind !== 'dackel');
    if (target) {
      const sx = target.worldX - camX;
      if (sx < 40 || sx > CW - 40) target = null;
    }

    if (!target) {
      const visible = targets.filter((t) => {
        if (!t.alive || t.kind === 'dackel') return false;
        const sx = t.worldX - camX;
        return sx >= 55 && sx <= CW - 55 && t.y >= 48 && t.y <= COUNTER_Y - 22;
      });
      if (visible.length) {
        // Slight preference for high-value visible targets
        visible.sort((a, b) => b.pts - a.pts);
        const pickPool = visible.slice(0, Math.min(3, visible.length));
        target = pickPool[Math.floor(Math.random() * pickPool.length)];
        ai.targetId = target.id;
      }
    }

    if (target) {
      const tx = target.worldX - camX;
      const ty = target.y;
      const followRate = clamp(dt * 4.2, 0, 1);
      ai.x += (tx - ai.x) * followRate;
      ai.y += (ty - ai.y) * followRate;
    }

    ai.fireTimer -= dt;
    if (ai.fireTimer <= 0 && target) {
      const tx = target.worldX - camX;
      const ty = target.y;
      const dist = Math.hypot(ai.x - tx, ai.y - ty);
      if (dist <= 44) {
        ai.flash = 0.14;
        // 78% accuracy so match stays lively and beatable
        if (Math.random() < 0.78) {
          resolveHitAt(target.worldX, target.y, 'ai');
        }
        ai.targetId = null;
        ai.fireTimer = randRange(1.45, 2.35);
      } else {
        ai.fireTimer = 0.22;
      }
    }
  }

  function update(dt) {
    updateAmbient(dt);

    // Particles & floating scores keep flowing smoothly
    for (const f of feathers) {
      f.worldX += f.vx * dt;
      f.y += f.vy * dt;
      f.vx *= Math.pow(0.28, dt);
      f.vy += (f.isFeather ? 135 : 320) * dt;
      f.rot += f.vrot * dt;
      f.life -= dt;
    }
    feathers = feathers.filter((f) => f.life > 0);

    for (const s of shells) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 520 * dt;
      s.rot += s.vrot * dt;
      s.life -= dt;
    }
    shells = shells.filter((s) => s.life > 0);

    for (const fl of floats) {
      fl.y -= 36 * dt;
      fl.life -= dt;
    }
    floats = floats.filter((fl) => fl.life > 0);

    p1Flash = Math.max(0, p1Flash - dt);
    p2Flash = Math.max(0, p2Flash - dt);
    p1ReloadFlash = Math.max(0, p1ReloadFlash - dt * 3.4);
    p2ReloadFlash = Math.max(0, p2ReloadFlash - dt * 3.4);
    p1ShotCooldown = Math.max(0, p1ShotCooldown - dt);
    p2ShotCooldown = Math.max(0, p2ShotCooldown - dt);
    screenFlash = Math.max(0, screenFlash - dt);
    penaltyFlash = Math.max(0, penaltyFlash - dt);

    // Timer & combat remain strictly paused until Ready Overlay is dismissed
    if (!ready || ended) return;

    timeLeft = Math.max(0, timeLeft - dt);

    // Spawn timers
    fenceSpawnTimer -= dt;
    if (fenceSpawnTimer <= 0) {
      spawnFencePeeker();
      fenceSpawnTimer = randRange(2.2, 3.8);
    }

    zeppelinTimer -= dt;
    if (zeppelinTimer <= 0) {
      spawnZeppelin();
      zeppelinTimer = randRange(10.5, 14.5);
    }

    masskrugTimer -= dt;
    if (masskrugTimer <= 0) {
      spawnMasskrug();
      masskrugTimer = randRange(5.2, 8.2);
    }

    scarecrowTimer -= dt;
    if (scarecrowTimer <= 0) {
      spawnScarecrow();
      scarecrowTimer = randRange(7.5, 11.5);
    }

    dackelTimer -= dt;
    if (dackelTimer <= 0) {
      spawnDackel();
      dackelTimer = randRange(6.8, 10.2);
    }

    // Keyboard aim & smooth panorama scrolling
    const aimSpeed = 355;
    let panSpeed = 0;

    if (mode === '1p') {
      if (keys.has('a') || keys.has('arrowleft')) {
        p1X -= aimSpeed * dt;
        if (p1X < 130) panSpeed -= 470;
      }
      if (keys.has('d') || keys.has('arrowright')) {
        p1X += aimSpeed * dt;
        if (p1X > CW - 130) panSpeed += 470;
      }
      if (keys.has('w') || keys.has('arrowup')) p1Y -= aimSpeed * dt;
      if (keys.has('s') || keys.has('arrowdown')) p1Y += aimSpeed * dt;
    } else {
      // 2P simultaneous controls
      if (keys.has('a')) {
        p1X -= aimSpeed * dt;
        if (p1X < 110) panSpeed -= 280;
      }
      if (keys.has('d')) {
        p1X += aimSpeed * dt;
        if (p1X > CW - 110) panSpeed += 280;
      }
      if (keys.has('w')) p1Y -= aimSpeed * dt;
      if (keys.has('s')) p1Y += aimSpeed * dt;

      if (keys.has('arrowleft')) {
        p2X -= aimSpeed * dt;
        if (p2X < 110) panSpeed -= 280;
      }
      if (keys.has('arrowright')) {
        p2X += aimSpeed * dt;
        if (p2X > CW - 110) panSpeed += 280;
      }
      if (keys.has('arrowup')) p2Y -= aimSpeed * dt;
      if (keys.has('arrowdown')) p2Y += aimSpeed * dt;
    }

    // Mouse near left/right edge pans smoothly
    if (p1X < 84) panSpeed -= ((84 - p1X) / 84) * 440;
    else if (p1X > CW - 84) panSpeed += ((p1X - (CW - 84)) / 84) * 440;

    camX = clamp(camX + panSpeed * dt, 0, MAX_CAM_X);
    p1X = clamp(p1X, 20, CW - 20);
    p1Y = clamp(p1Y, 24, COUNTER_Y - 12);
    p2X = clamp(p2X, 20, CW - 20);
    p2Y = clamp(p2Y, 24, COUNTER_Y - 12);

    updateAI(dt);
    syncBadges(false);

    if (timeLeft <= 0) {
      finishMatch();
    }
  }

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------
  function render() {
    ctx.clearRect(0, 0, CW, CH);

    // Layer 1: Far sky, sun, clouds, Alps
    drawSkyAndSun(ctx, camX, elapsed);
    drawAlps(ctx, camX);

    // Far targets (Zeppelin + far +25 chickens)
    for (const t of targets) {
      if (t.layer === 'far') drawTarget(ctx, t, camX, elapsed);
    }

    // Layer 2: Midground Frauenkirche, Ferris Wheel, Festzelt tents
    drawMidground(ctx, camX, elapsed);

    // Mid targets (Maßkrug + mid +15 chickens)
    for (const t of targets) {
      if (t.layer === 'mid') drawTarget(ctx, t, camX, elapsed);
    }

    // Layer 3: Meadow hill & fence-peekers/scarecrow/dackel behind fence rails
    drawMeadowBack(ctx, camX);
    for (const t of targets) {
      if (t.layer === 'fence') drawTarget(ctx, t, camX, elapsed);
    }
    drawWoodenFence(ctx, camX);

    // Near chickens (+10) flying in front of fence
    for (const t of targets) {
      if (t.layer === 'near') drawTarget(ctx, t, camX, elapsed);
    }

    // Foreground meadow grass & wildflowers
    drawForegroundGrass(ctx, camX, elapsed);

    // Feather & confetti particles
    for (const f of feathers) {
      const sx = f.worldX - camX;
      if (sx < -30 || sx > CW + 30) continue;
      ctx.save();
      ctx.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
      ctx.translate(sx, f.y);
      ctx.rotate(f.rot);
      ctx.fillStyle = f.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      if (f.isFeather) {
        ctx.beginPath();
        ctx.ellipse(0, 0, f.size, f.size * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, f.size * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Subtle shot / penalty screen flashes
    if (screenFlash > 0) {
      ctx.fillStyle = `rgba(254, 249, 195, ${screenFlash * 2.2})`;
      ctx.fillRect(0, 0, CW, COUNTER_Y);
    }
    if (penaltyFlash > 0) {
      ctx.fillStyle = `rgba(244, 63, 94, ${penaltyFlash * 0.55})`;
      ctx.fillRect(0, 0, CW, COUNTER_Y);
    }

    // Floating score feedback pills (strictly clean, zero onomatopoeia!)
    for (const fl of floats) {
      const sx = fl.worldX - camX;
      const a = clamp(fl.life / fl.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = 'bold 17px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.strokeText(fl.text, sx, fl.y);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, sx, fl.y);
      ctx.restore();
    }

    // Bottom wooden booth counter, minimap & 8-shell brass shotgun ammo bar
    drawCounterHUD(ctx, {
      camX,
      p1Ammo,
      p2Ammo,
      mode,
      p1ReloadFlash,
      p2ReloadFlash,
      targets,
      p1Color,
      p2Color,
      time: elapsed,
    });

    // Ejected spinning shotgun shells
    for (const s of shells) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-5, -9, 10, 14);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-5, 5, 10, 5);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-5, -9, 10, 19);
      ctx.restore();
    }

    // Live crosshairs (drawn during active play)
    if (ready && !ended) {
      if (mode === '1p') {
        drawCrosshair(ctx, ai.x, ai.y, aiColor, 'KI', MAX_AMMO, ai.flash);
      } else {
        drawCrosshair(ctx, p2X, p2Y, p2Color, 'P2', p2Ammo, p2Flash);
      }
      drawCrosshair(ctx, p1X, p1Y, p1Color, mode === '2p' ? 'P1' : '', p1Ammo, p1Flash);
    }
  }

  function tick(now) {
    if (cleanedUp) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    update(dt);
    render();
    if (!cleanedUp) {
      rafId = requestAnimationFrame(tick);
    }
  }

  // -------------------------------------------------------------------------
  // Event handlers
  // -------------------------------------------------------------------------
  function toLogicalCoords(e) {
    const rect = canvas.getBoundingClientRect();
    const w = rect.width || CW;
    const h = rect.height || CH;
    return {
      x: clamp(((e.clientX - rect.left) / w) * CW, 0, CW),
      y: clamp(((e.clientY - rect.top) / h) * CH, 0, CH),
    };
  }

  function onMouseMove(e) {
    if (ended) return;
    const pos = toLogicalCoords(e);
    p1X = pos.x;
    p1Y = pos.y;
  }

  function onMouseDown(e) {
    if (!ready || ended) return;
    if (e.button === 2) {
      e.preventDefault();
      reload('p1');
      return;
    }
    if (e.button === 0) {
      const pos = toLogicalCoords(e);
      p1X = pos.x;
      p1Y = pos.y;
      if (pos.y >= COUNTER_Y) {
        if (p1Ammo === 0) reload('p1');
        return;
      }
      fire('p1', pos.x, pos.y);
    }
  }

  function onContextMenu(e) {
    e.preventDefault();
  }

  function onKeyDown(e) {
    if (ended) return;
    if (typeof document !== 'undefined' && document.getElementById('plf-keybind-overlay')) return;

    const k = String(e.key || '').toLowerCase();

    if (k === 'escape' && !hasHostAbort) {
      e.preventDefault();
      handleAbort();
      return;
    }

    if (k === 'm') {
      if (!ready) {
        e.preventDefault();
        toggleMode();
      }
      return;
    }

    // Wait for Ready Overlay to handle Enter/Space before starting
    if (!ready) return;

    if (
      k === 'arrowup' ||
      k === 'arrowdown' ||
      k === 'arrowleft' ||
      k === 'arrowright' ||
      k === ' '
    ) {
      e.preventDefault();
    }

    keys.add(k);

    if (e.repeat) return;

    if (k === 'r') {
      e.preventDefault();
      reload('p1');
    } else if (k === ' ') {
      fire('p1');
    } else if (k === 'enter') {
      e.preventDefault();
      if (mode === '2p') fire('p2');
      else fire('p1');
    } else if (mode === '2p' && (k === 'l' || e.code === 'ShiftRight' || e.code === 'Numpad0')) {
      e.preventDefault();
      reload('p2');
    }
  }

  function onKeyUp(e) {
    keys.delete(String(e.key || '').toLowerCase());
  }

  function onModeBtnClick(e) {
    e.preventDefault();
    toggleMode();
  }

  function onReloadBtnClick(e) {
    e.preventDefault();
    reload('p1');
  }

  modeBtn.addEventListener('click', onModeBtnClick);
  reloadBtn.addEventListener('click', onReloadBtnClick);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('contextmenu', onContextMenu);
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', syncCanvasDpr);
  }

  // Expose live state hook for testing & verification
  if (typeof window !== 'undefined') {
    window.__PLF_MOORHUHN_STATE__ = () => ({
      mode,
      score: scoreP1,
      aiScore: mode === '2p' ? scoreP2 : aiScore,
      ammo: p1Ammo,
      maxAmmo: MAX_AMMO,
      timeLeft: Number(timeLeft.toFixed(2)),
      ended,
      ready,
      chickenCount: targets.filter((t) => t.alive && t.isChicken).length,
      forceFinish: (w) => finishMatch(typeof w === 'boolean' ? w : undefined),
    });
  }

  // Cleanup hook
  function cleanup() {
    if (cleanedUp) return;
    cleanedUp = true;
    cancelAnimationFrame(rafId);
    modeBtn.removeEventListener('click', onModeBtnClick);
    reloadBtn.removeEventListener('click', onReloadBtnClick);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mousedown', onMouseDown);
    canvas.removeEventListener('contextmenu', onContextMenu);
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', syncCanvasDpr);
      if (window.__PLF_MOORHUHN_STATE__) {
        try {
          delete window.__PLF_MOORHUHN_STATE__;
        } catch {
          window.__PLF_MOORHUHN_STATE__ = undefined;
        }
      }
    }
    if (readyOverlay) {
      readyOverlay.destroy();
      readyOverlay = null;
    }
    shell.destroy();
  }

  syncModeUI();
  mountIntroOverlay();
  render();
  rafId = requestAnimationFrame(tick);

  return cleanup;
}
