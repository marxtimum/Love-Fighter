// Project Love Fighter v2.3.0 – Wilder Neon-Rave-Trip V2 (Pop-Art Festival Mainstage)
// Uses comicStageShell + semi-transparent readyOverlay. No comic onomatopoeia or edge bubbles.

import { mountComicStageShell } from '../ui/comicStageShell.js';
import { mountReadyOverlay } from '../ui/readyOverlay.js';

const CW = 820;
const CH = 470;
const DURATION = 26.0;
const STAR_GOAL = 9;
const MAX_HP = 3;
const INK = '#090d16';

const MIRROR_FIRST_AT = 7.0;
const MIRROR_REPEAT_INTERVAL = 11.5;
const MIRROR_WARN_DURATION = 1.25;
const MIRROR_ACTIVE_DURATION = 3.5;

const WIN_REWARDS = { charme: 8, cleanMoney: 260, lovePoints: 235 };
const CONSOLATION_REWARDS = { charme: 3, cleanMoney: 0, lovePoints: 0 };

const WIN_REWARD_LABEL = '+8 Charme · +260 € Braves Geld · +235 ❤️';
const LOSS_REWARD_LABEL = '+3 Charme';

const STAGE_BOUNDS = { minX: 78, maxX: CW - 78, minY: 86, maxY: CH - 58 };

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function drawInkPoly(ctx, points, fill, stroke = INK, lw = 2.6) {
  if (!points.length) return;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i][0], points[i][1]);
  }
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke && lw > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

function drawStageTrussAndLights(ctx, t, beat) {
  // Overhead steel truss bar
  const trussTop = 10;
  const trussH = 34;
  ctx.save();

  // Animated sweeping spotlight beams (behind characters, crisp festival vibe)
  const beams = [
    { x: 165, angle: Math.sin(t * 0.9) * 0.38 + 0.12, color: '244, 114, 182', spread: 118 },
    { x: CW * 0.5, angle: Math.sin(t * 0.65 + 1.1) * 0.42, color: '34, 211, 238', spread: 140 },
    { x: CW - 165, angle: -Math.sin(t * 0.85 + 0.6) * 0.38 - 0.12, color: '251, 191, 36', spread: 118 },
  ];
  for (const b of beams) {
    const endX = b.x + Math.tan(b.angle) * CH;
    const grad = ctx.createLinearGradient(b.x, trussTop + trussH, endX, CH);
    const alpha = 0.17 + beat * 0.08;
    grad.addColorStop(0, `rgba(${b.color}, ${alpha + 0.16})`);
    grad.addColorStop(0.65, `rgba(${b.color}, ${alpha * 0.6})`);
    grad.addColorStop(1, `rgba(${b.color}, 0)`);
    ctx.beginPath();
    ctx.moveTo(b.x - 14, trussTop + trussH - 2);
    ctx.lineTo(b.x + 14, trussTop + trussH - 2);
    ctx.lineTo(endX + b.spread, CH);
    ctx.lineTo(endX - b.spread, CH);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
  }

  // Side vertical truss pillars (framing speaker towers)
  for (const sideX of [10, CW - 34]) {
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.fillRect(sideX, trussTop, 24, CH - trussTop);
    ctx.strokeRect(sideX, trussTop, 24, CH - trussTop);
    ctx.beginPath();
    for (let y = trussTop; y < CH - 20; y += 26) {
      ctx.moveTo(sideX + 2, y);
      ctx.lineTo(sideX + 22, y + 26);
      ctx.moveTo(sideX + 22, y);
      ctx.lineTo(sideX + 2, y + 26);
    }
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Horizontal main truss beam
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(8, trussTop, CW - 16, trussH);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.strokeRect(8, trussTop, CW - 16, trussH);

  // Inner cross-bracing
  ctx.beginPath();
  for (let x = 22; x < CW - 22; x += 36) {
    ctx.moveTo(x, trussTop + 3);
    ctx.lineTo(x + 18, trussTop + trussH - 3);
    ctx.lineTo(x + 36, trussTop + 3);
  }
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Top & bottom neon rail accent
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.6;
  ctx.globalAlpha = 0.55 + beat * 0.35;
  ctx.beginPath();
  ctx.moveTo(14, trussTop + trussH - 3);
  ctx.lineTo(CW - 14, trussTop + trussH - 3);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Hanging stage fixture lamps
  const lampColors = ['#f472b6', '#22d3ee', '#fde047', '#a855f7', '#34d399'];
  for (let i = 0; i < 9; i++) {
    const lx = 90 + i * ((CW - 180) / 8);
    const col = lampColors[(i + Math.floor(t * 2)) % lampColors.length];
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(lx - 11, trussTop + trussH - 2, 22, 13, 4);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(lx, trussTop + trussH + 11, 6.5 + beat * 1.4, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  ctx.restore();
}

function drawSubwooferTower(ctx, x, y, w, h, beat, accentColor, side) {
  ctx.save();
  const pulse = beat * 6.5;

  // Subtle glow aura behind tower
  ctx.fillStyle = accentColor;
  ctx.globalAlpha = 0.14 + beat * 0.16;
  ctx.beginPath();
  ctx.roundRect(x - 6, y - 6, w + 12, h + 12, 12);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Cabinet body
  ctx.fillStyle = '#111827';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();

  // Inner metallic bezel
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.roundRect(x + 5, y + 6, w - 10, h - 12, 6);
  ctx.fill();
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 1.8;
  ctx.globalAlpha = 0.72 + beat * 0.25;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Vertical LED level strip on outer inner edge
  const stripX = side === 'left' ? x + w - 9 : x + 5;
  const segments = 10;
  const lit = Math.max(3, Math.round(segments * (0.45 + beat * 0.55)));
  for (let i = 0; i < segments; i++) {
    const sy = y + h - 16 - i * ((h - 28) / segments);
    ctx.fillStyle = i < lit ? (i > 7 ? '#fde047' : accentColor) : '#334155';
    ctx.fillRect(stripX, sy, 4, 8);
  }

  // Two stacked subwoofer cones
  const cx = side === 'left' ? x + w * 0.44 : x + w * 0.56;
  const coneCenters = [y + h * 0.27, y + h * 0.72];
  for (const cy of coneCenters) {
    const r = Math.min(w * 0.34, 22) + pulse * 0.45;
    // Outer ring
    ctx.beginPath();
    ctx.arc(cx, cy, r + 3, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Neon rim
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#334155';
    ctx.fill();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Concentric vibrating ridge
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(6, r * 0.64), 0, Math.PI * 2);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Center dust cap
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(4, r * 0.32 + pulse * 0.2), 0, Math.PI * 2);
    ctx.fillStyle = accentColor;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Glint
    ctx.beginPath();
    ctx.arc(cx - r * 0.14, cy - r * 0.14, 2.3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fill();
  }

  ctx.restore();
}

function drawNeonMushroom(ctx, x, y, scale, capColor, glowColor, t, phase) {
  ctx.save();
  ctx.translate(x, y);
  const sway = Math.sin(t * 2.1 + phase) * 0.05;
  ctx.rotate(sway);
  ctx.scale(scale, scale);

  // Soft floor glow under mushroom
  ctx.save();
  ctx.globalAlpha = 0.24 + Math.sin(t * 3 + phase) * 0.08;
  ctx.fillStyle = glowColor;
  ctx.beginPath();
  ctx.ellipse(0, 2, 28, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Stem
  ctx.beginPath();
  ctx.moveTo(-7, 0);
  ctx.quadraticCurveTo(-5, -16, -8, -28);
  ctx.lineTo(8, -28);
  ctx.quadraticCurveTo(5, -16, 7, 0);
  ctx.closePath();
  ctx.fillStyle = '#fef3c7';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Glowing cap underside
  ctx.beginPath();
  ctx.ellipse(0, -27, 25, 8, 0, 0, Math.PI * 2);
  ctx.fillStyle = glowColor;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Domed cap
  ctx.beginPath();
  ctx.moveTo(-27, -27);
  ctx.quadraticCurveTo(-24, -56, 0, -58);
  ctx.quadraticCurveTo(24, -56, 27, -27);
  ctx.quadraticCurveTo(0, -19, -27, -27);
  ctx.closePath();
  ctx.fillStyle = capColor;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // Glowing pop-art spots
  const spots = [
    [-11, -39, 4.8],
    [2, -48, 4.2],
    [12, -37, 5.1],
    [-2, -33, 3.3],
  ];
  ctx.fillStyle = '#fef08a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  for (const [sx, sy, sr] of spots) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawDancefloorDeck(ctx, t, beat) {
  const deckY = CH - 52;
  ctx.save();
  // Stage deck base
  const deckGrad = ctx.createLinearGradient(0, deckY, 0, CH);
  deckGrad.addColorStop(0, '#1e1b4b');
  deckGrad.addColorStop(1, '#090d16');
  ctx.fillStyle = deckGrad;
  ctx.fillRect(0, deckY, CW, CH - deckY);

  // Perspective neon grid lines
  ctx.strokeStyle = `rgba(56, 189, 248, ${0.26 + beat * 0.22})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, deckY);
  ctx.lineTo(CW, deckY);
  ctx.stroke();

  for (let i = -8; i <= 8; i++) {
    ctx.beginPath();
    ctx.moveTo(CW / 2 + i * 44, deckY);
    ctx.lineTo(CW / 2 + i * 96, CH);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(244, 114, 182, 0.28)' : 'rgba(56, 189, 248, 0.22)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  const scroll = (t * 28) % 18;
  for (let y = deckY + scroll; y < CH; y += 18) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(CW, y);
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.2)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  ctx.restore();
}

function drawCrystalStar(ctx, x, y, t) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 4.2) * 4.5);

  // Outer radial glow
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 34);
  glow.addColorStop(0, 'rgba(253, 224, 71, 0.72)');
  glow.addColorStop(0.55, 'rgba(251, 191, 36, 0.25)');
  glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();

  // Orbiting mini sparkle motes
  for (let i = 0; i < 3; i++) {
    const ang = t * 2.8 + i * ((Math.PI * 2) / 3);
    const mx = Math.cos(ang) * 26;
    const my = Math.sin(ang) * 20;
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(mx, my, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.rotate(t * 1.9);

  const outerR = 22;
  const midR = 11.5;
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : midR;
    pts.push([Math.cos(ang) * r, Math.sin(ang) * r]);
  }

  // Faceted star body
  drawInkPoly(ctx, pts, '#facc15', INK, 2.8);

  // Inner crystal bevel facets
  for (let i = 0; i < 10; i += 2) {
    const p0 = pts[i];
    const pNext = pts[(i + 1) % 10];
    const pPrev = pts[(i + 9) % 10];
    drawInkPoly(ctx, [[0, 0], p0, pNext], i === 0 || i === 8 ? '#fef08a' : '#f59e0b', INK, 1.0);
    drawInkPoly(ctx, [[0, 0], pPrev, p0], i === 0 || i === 2 ? '#ffffff' : '#fde047', INK, 0.8);
  }

  // Re-stroke bold outer ink outline for crisp Pop-Art finish
  drawInkPoly(ctx, pts, null, INK, 2.8);

  // Bright center diamond glint
  drawInkPoly(ctx, [[0, -6], [5, 0], [0, 6], [-5, 0]], '#fffbeb', '#b45309', 1.1);

  ctx.restore();
}

function drawShadowGhost(ctx, x, y, r, t, phase) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 3.8 + phase) * 3.2);
  const scaleX = 1 + Math.sin(t * 4.5 + phase) * 0.04;
  ctx.scale(scaleX, 1);

  // Purple aura
  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = '#a855f7';
  ctx.beginPath();
  ctx.arc(0, -1, r + 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Expressive wavy ghost silhouette
  ctx.beginPath();
  ctx.arc(0, -r * 0.14, r * 0.94, Math.PI, 0, false);
  ctx.lineTo(r * 0.94, r * 0.56);
  const wave = Math.sin(t * 6.5 + phase) * 3;
  ctx.quadraticCurveTo(r * 0.62, r * 0.95 + wave, r * 0.34, r * 0.58);
  ctx.quadraticCurveTo(0, r * 1.04 - wave, -r * 0.34, r * 0.58);
  ctx.quadraticCurveTo(-r * 0.62, r * 0.95 + wave, -r * 0.94, r * 0.56);
  ctx.closePath();

  const bodyGrad = ctx.createLinearGradient(0, -r, 0, r);
  bodyGrad.addColorStop(0, '#c084fc');
  bodyGrad.addColorStop(0.5, '#7e22ce');
  bodyGrad.addColorStop(1, '#4c1d95');
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Cheeky brow shadow
  ctx.beginPath();
  ctx.moveTo(-r * 0.56, -r * 0.36);
  ctx.lineTo(-r * 0.12, -r * 0.18);
  ctx.moveTo(r * 0.56, -r * 0.36);
  ctx.lineTo(r * 0.12, -r * 0.18);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Glowing coral eyes
  for (const ex of [-r * 0.33, r * 0.33]) {
    ctx.beginPath();
    ctx.ellipse(ex, -r * 0.08, r * 0.22, r * 0.18, ex < 0 ? 0.18 : -0.18, 0, Math.PI * 2);
    ctx.fillStyle = '#fb7185';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(ex, -r * 0.08, r * 0.08, 0, Math.PI * 2);
    ctx.fillStyle = '#fef2f2';
    ctx.fill();
  }

  // Wide grinning toothy mouth
  ctx.beginPath();
  ctx.moveTo(-r * 0.48, r * 0.22);
  ctx.quadraticCurveTo(0, r * 0.62, r * 0.48, r * 0.22);
  ctx.quadraticCurveTo(0, r * 0.36, -r * 0.48, r * 0.22);
  ctx.closePath();
  ctx.fillStyle = '#fef9c3';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Tooth divider lines
  ctx.beginPath();
  for (const tx of [-r * 0.2, 0, r * 0.2]) {
    ctx.moveTo(tx, r * 0.27);
    ctx.lineTo(tx, r * 0.42);
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.restore();
}

function drawHoverboardSurfer(ctx, x, y, vx, vy, isMausi, t, mirrorActive) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 7.2) * 2.5);

  const tilt = clamp(vx / 310, -0.32, 0.32);
  ctx.rotate(tilt);

  // Mirror-Impulse crisp cyan aura ring around hoverboard surfer
  if (mirrorActive > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, -4, 34, 0, Math.PI * 2);
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 3.2;
    ctx.setLineDash([9, 6]);
    ctx.lineDashOffset = -t * 42;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(0, -4, 30, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.32)';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.restore();
  }

  // Hoverboard underglow
  const boardAccent = isMausi ? '#f472b6' : '#84cc16';
  const boardEdge = isMausi ? '#38bdf8' : '#22d3ee';
  ctx.save();
  ctx.globalAlpha = 0.45 + Math.sin(t * 14) * 0.14;
  ctx.fillStyle = boardAccent;
  ctx.beginPath();
  ctx.ellipse(0, 17, 29, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Thruster pads
  for (const px of [-15, 15]) {
    ctx.beginPath();
    ctx.ellipse(px, 16, 6, 3.2, 0, 0, Math.PI * 2);
    ctx.fillStyle = boardEdge;
    ctx.fill();
  }

  // Glowing neon hoverboard deck
  ctx.beginPath();
  ctx.roundRect(-27, 8, 54, 9.5, 5);
  const deckGrad = ctx.createLinearGradient(-27, 8, 27, 17);
  deckGrad.addColorStop(0, boardEdge);
  deckGrad.addColorStop(0.5, boardAccent);
  deckGrad.addColorStop(1, '#fde047');
  ctx.fillStyle = deckGrad;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Deck center stripe
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = 0.72;
  ctx.fillRect(-16, 10.5, 32, 2.5);
  ctx.globalAlpha = 1;

  // Legs (planted in dynamic surfer stance)
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  const legColor = isMausi ? '#3b82f6' : '#3f6212';
  drawInkPoly(ctx, [[-9, -3], [-3, -3], [-7, 9], [-13, 9]], legColor, INK, 2.2);
  drawInkPoly(ctx, [[3, -3], [9, -3], [13, 9], [7, 9]], legColor, INK, 2.2);

  // Sneakers
  ctx.fillStyle = isMausi ? '#fdf2f8' : '#facc15';
  ctx.beginPath();
  ctx.roundRect(-16, 6, 9, 4.5, 2);
  ctx.roundRect(7, 6, 9, 4.5, 2);
  ctx.fill();
  ctx.stroke();

  // Torso / Outfit
  if (isMausi) {
    // Anni: pink festival jacket/top with white highlight
    drawInkPoly(ctx, [[-11, -17], [11, -17], [9, -1], [-9, -1]], '#f472b6', INK, 2.5);
    ctx.fillStyle = '#fbcfe8';
    ctx.fillRect(-4, -15, 8, 12);
  } else {
    // Tobi: olive vest over white tee
    drawInkPoly(ctx, [[-12, -17], [12, -17], [10, -1], [-10, -1]], '#65a30d', INK, 2.5);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-4.5, -16, 9, 13);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-4.5, -16, 9, 13);
  }

  // Arms balancing for hoverboard surfing
  const armBob = Math.sin(t * 7.2) * 2 + clamp(vy / 120, -3, 3);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-10, -14);
  ctx.lineTo(-22, -7 - armBob);
  ctx.moveTo(10, -14);
  ctx.lineTo(22, -10 + armBob);
  ctx.stroke();

  ctx.strokeStyle = isMausi ? '#f472b6' : '#fed7aa';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-10, -14);
  ctx.lineTo(-22, -7 - armBob);
  ctx.moveTo(10, -14);
  ctx.lineTo(22, -10 + armBob);
  ctx.stroke();

  // Head
  const facingShift = clamp(vx / 140, -1.6, 1.6);
  if (isMausi) {
    // Swinging blonde ponytail behind head
    const ponySwing = clamp(-vx / 45, -7, 7) + Math.sin(t * 9) * 2;
    ctx.beginPath();
    ctx.moveTo(-6, -29);
    ctx.quadraticCurveTo(-18 + ponySwing, -26, -20 + ponySwing * 1.4, -14);
    ctx.quadraticCurveTo(-12 + ponySwing * 0.7, -19, -8, -23);
    ctx.closePath();
    ctx.fillStyle = '#fde047';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(0, -26, 10.5, 0, Math.PI * 2);
  ctx.fillStyle = '#fed7aa';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  if (isMausi) {
    // Blonde hair bangs
    ctx.beginPath();
    ctx.arc(0, -28, 10.5, Math.PI * 1.05, Math.PI * 1.98);
    ctx.quadraticCurveTo(3, -30, -3, -29);
    ctx.quadraticCurveTo(-7, -30, -10.3, -27);
    ctx.closePath();
    ctx.fillStyle = '#fde047';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Heart hair clip
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.arc(-5.5, -31.5, 2.3, 0, Math.PI * 2);
    ctx.fill();

    // Sunglasses / festival shades
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#f472b6';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-7 + facingShift * 0.5, -28.5, 6.2, 4.2, 1.5);
    ctx.roundRect(1 + facingShift * 0.5, -28.5, 6.2, 4.2, 1.5);
    ctx.fill();
    ctx.stroke();

    // Happy smile
    ctx.beginPath();
    ctx.arc(facingShift * 0.6, -23.5, 3.2, 0.15, Math.PI - 0.15);
    ctx.strokeStyle = '#9f1239';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else {
    // Tobi: Olive baseball cap with visor
    ctx.beginPath();
    ctx.arc(0, -28.5, 10.8, Math.PI, 0, false);
    ctx.closePath();
    ctx.fillStyle = '#4d7c0f';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(facingShift * 1.4 + 4, -29, 9.5, 2.8, 0.08, 0, Math.PI * 2);
    ctx.fillStyle = '#365314';
    ctx.fill();
    ctx.stroke();

    // Cool neon shades
    ctx.fillStyle = '#090d16';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-7 + facingShift * 0.6, -27.5, 6.2, 3.9, 1);
    ctx.roundRect(1 + facingShift * 0.6, -27.5, 6.2, 3.9, 1);
    ctx.fill();
    ctx.stroke();

    // Iconic mustache
    ctx.beginPath();
    ctx.moveTo(-6 + facingShift * 0.6, -21.5);
    ctx.quadraticCurveTo(-2.5 + facingShift * 0.6, -24, facingShift * 0.6, -22);
    ctx.quadraticCurveTo(2.5 + facingShift * 0.6, -24, 6 + facingShift * 0.6, -21.5);
    ctx.quadraticCurveTo(0 + facingShift * 0.6, -19.8, -6 + facingShift * 0.6, -21.5);
    ctx.closePath();
    ctx.fillStyle = '#3b2314';
    ctx.fill();
  }

  ctx.restore();
}

function drawStatusPill(ctx, text, y, color, borderColor = INK) {
  ctx.save();
  ctx.font = '900 16px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const metrics = ctx.measureText(text);
  const w = Math.max(220, metrics.width + 36);
  const h = 34;
  const x = (CW - w) / 2;

  ctx.fillStyle = 'rgba(9, 13, 22, 0.88)';
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x, y - h / 2, w, h, 999);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.fillText(text, CW / 2, y + 1);
  ctx.restore();
}

export function launchNeonRaveTripV2(container, options = {}, deps = {}, onFinish = () => {}) {
  const { showBriefing, sound } = deps || {};
  const isMausi = options?.playerId === 'mausi';
  let destroyed = false;
  let closeBrief = null;
  let innerCleanup = null;

  const startGameplay = () => {
    if (destroyed) return;
    innerCleanup = mountStage();
  };

  if (typeof showBriefing === 'function') {
    closeBrief = showBriefing(
      container,
      {
        title: 'WILDER NEON-RAVE-TRIP VOR DER HAUPTBÜHNE',
        subtitle: `26 Sekunden · 9 goldene Klarheits-Sterne · Sieg: ${WIN_REWARD_LABEL}!`,
        icon: '🍄',
        accentColor: '#f472b6',
        goal: `Surfe auf deinem Neon-Hoverboard vor der Festival-Hauptbühne, sammle <strong>${STAR_GOAL} goldene Klarheits-Sterne</strong> in <strong>26 Sekunden</strong> und weiche den 4 lila Schatten-Geistern aus!`,
        controls: [
          '<strong>WASD / Pfeiltasten</strong> oder <strong>Maus / Touch</strong>: Hoverboard steuern',
          `<strong>Sieg:</strong> ${WIN_REWARD_LABEL} · <strong>Trostpreis:</strong> ${LOSS_REWARD_LABEL}`,
        ],
        risk: 'Achtung vor dem <strong>SPIEGEL-IMPULS</strong> — nach kurzer Warnung ist deine Steuerung für 3,5s spiegelverkehrt!',
      },
      () => {
        closeBrief = null;
        startGameplay();
      }
    );
  } else {
    startGameplay();
  }

  function mountStage() {
    if (container) container.innerHTML = '';
    let cleanedUp = false;
    let finished = false;
    let exitDispatched = false;
    let phase = 'ready'; // 'ready' | 'playing' | 'won' | 'lost'
    let timeLeft = DURATION;
    let stars = 0;
    let hp = MAX_HP;
    let elapsed = 0;
    let playElapsed = 0;
    let invulnTimer = 0;
    let shakeTimer = 0;
    let beatTimer = 0;
    let beatPulse = 0;

    // Mirror-Impulse state
    let nextMirrorAt = MIRROR_FIRST_AT;
    let mirrorWarnTimer = 0;
    let mirrorActiveTimer = 0;
    let bannerText = '';
    let bannerColor = '#fde047';
    let bannerTimer = 0;

    // Player hoverboard state
    let px = CW / 2;
    let py = CH / 2 + 12;
    let pvx = 0;
    let pvy = 0;
    const trail = [];

    // Particles & expanding bass rings
    let rings = [{ r: 24, alpha: 0.65 }];
    let particles = [];

    // Target Clarity Crystal Star
    let starX = CW * 0.72;
    let starY = CH * 0.34;
    const spawnStar = () => {
      let bestX = CW * 0.5;
      let bestY = CH * 0.35;
      let bestDist = 0;
      for (let i = 0; i < 16; i++) {
        const cx = STAGE_BOUNDS.minX + 36 + Math.random() * (STAGE_BOUNDS.maxX - STAGE_BOUNDS.minX - 72);
        const cy = STAGE_BOUNDS.minY + 26 + Math.random() * (STAGE_BOUNDS.maxY - STAGE_BOUNDS.minY - 52);
        const dPlayer = Math.hypot(cx - px, cy - py);
        if (dPlayer > 140 && dPlayer > bestDist) {
          bestDist = dPlayer;
          bestX = cx;
          bestY = cy;
        }
      }
      starX = bestX;
      starY = bestY;
    };

    // 4 expressive purple Shadow-Ghosts
    const ghosts = [
      { x: 185, y: 155, vx: 78, vy: 58, radius: 22, phase: 0.0 },
      { x: CW - 185, y: 165, vx: -84, vy: 62, radius: 22, phase: 1.7 },
      { x: 220, y: CH - 125, vx: 82, vy: -56, radius: 21, phase: 3.1 },
      { x: CW - 220, y: CH - 120, vx: -76, vy: -64, radius: 23, phase: 4.6 },
    ];

    const keys = new Set();
    let pointerTarget = null;
    let pointerDown = false;
    let dpadDir = { dx: 0, dy: 0 };

    const hasHostAbort = Boolean(
      deps?.hasHostAbort ??
        container?.closest?.('.modal-card')?.querySelector?.('.minigame-abort-bar') ??
        container?.classList?.contains?.('minigame-stage-host')
    );

    const buildBadges = () => {
      const mirrorBadge =
        mirrorActiveTimer > 0
          ? { icon: '🌀', label: `Spiegel ${mirrorActiveTimer.toFixed(1)}s`, tone: 'cyan' }
          : mirrorWarnTimer > 0
            ? { icon: '⚠️', label: 'Spiegel gleich!', tone: 'amber' }
            : { icon: '🌈', label: 'Steuerung OK', tone: 'emerald' };
      return [
        { icon: '⭐', label: `${stars} / ${STAR_GOAL}`, tone: 'amber' },
        { icon: '⏱️', label: `${timeLeft.toFixed(1)}s`, tone: 'cyan' },
        { icon: '💖', label: `${'♥'.repeat(Math.max(0, hp))}${'♡'.repeat(Math.max(0, MAX_HP - hp))}`, tone: hp === 1 ? 'rose' : 'emerald' },
        mirrorBadge,
        { icon: '🏆', label: 'Sieg: +8 Ch · +260 € · +235 ❤️', tone: 'amber' },
      ];
    };

    const shell = mountComicStageShell(container, {
      title: '🍄 WILDER NEON-RAVE-TRIP V2',
      subtitle: `26s · ${STAR_GOAL} Klarheits-Sterne · Sieg: ${WIN_REWARD_LABEL} · Trostpreis: ${LOSS_REWARD_LABEL}`,
      badges: buildBadges(),
      controlsHint: 'WASD / Pfeiltasten oder Maus/Touch · Weiche 4 Schatten-Geistern aus · Spiegel-Impuls beachten!',
      accent: '#f472b6',
      hasHostAbort,
      onAbort: () => dispatchFinish(buildPayload(false)),
    });

    const stageHost = document.createElement('div');
    stageHost.className = 'nt-v2-stage-host';
    stageHost.style.cssText =
      'position:relative; width:100%; max-width:820px; border:3px solid #090d16; box-shadow:5px 5px 0 #090d16; border-radius:12px; overflow:hidden; background:#09071a; line-height:0;';

    const canvas = document.createElement('canvas');
    canvas.id = 'nt-v2-canvas';
    canvas.style.cssText = 'display:block; width:100%; height:auto; touch-action:none; cursor:crosshair;';
    stageHost.appendChild(canvas);

    const dpadRow = document.createElement('div');
    dpadRow.style.cssText =
      'display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px; width:100%; max-width:820px; margin-top:8px;';
    dpadRow.innerHTML = `
      <span id="nt-v2-reward-strip" style="font-size:12px; font-weight:800; color:#fde047; background:rgba(15,23,42,0.92); border:2px solid #090d16; box-shadow:2px 2px 0 #090d16; border-radius:999px; padding:4px 12px;">
        🏆 Sieg: ${WIN_REWARD_LABEL} · Trostpreis: ${LOSS_REWARD_LABEL}
      </span>
      <div style="display:flex; gap:5px;">
        <button type="button" id="nt-up" class="btn" aria-label="Hoch" style="padding:5px 12px; font-weight:900;">↑</button>
        <button type="button" id="nt-down" class="btn" aria-label="Runter" style="padding:5px 12px; font-weight:900;">↓</button>
        <button type="button" id="nt-left" class="btn" aria-label="Links" style="padding:5px 12px; font-weight:900;">←</button>
        <button type="button" id="nt-right" class="btn" aria-label="Rechts" style="padding:5px 12px; font-weight:900;">→</button>
      </div>
    `;

    shell.stageEl.appendChild(stageHost);
    shell.stageEl.appendChild(dpadRow);

    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
    canvas.width = Math.round(CW * dpr);
    canvas.height = Math.round(CH * dpr);
    const ctx = canvas.getContext('2d');

    const toLogicalPoint = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return { x: px, y: py };
      return {
        x: ((clientX - rect.left) / rect.width) * CW,
        y: ((clientY - rect.top) / rect.height) * CH,
      };
    };

    const spawnParticles = (x, y, color, count = 14, speed = 150) => {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const sp = speed * (0.45 + Math.random() * 0.7);
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp,
          size: 3 + Math.random() * 4.5,
          life: 0.45 + Math.random() * 0.3,
          maxLife: 0.75,
          color,
        });
      }
    };

    const buildPayload = (won) => {
      const scoreRatio = won
        ? clamp(0.65 + (hp / MAX_HP) * 0.2 + (timeLeft / DURATION) * 0.15, 0.55, 1)
        : clamp(stars / STAR_GOAL, 0, 0.48);
      const rewards = won ? { ...WIN_REWARDS } : { ...CONSOLATION_REWARDS };
      const summary = won
        ? `Festival-Erleuchtung! Alle ${STAR_GOAL} Klarheits-Sterne in ${(DURATION - timeLeft).toFixed(1)}s gesammelt! (${WIN_REWARD_LABEL})`
        : `Neon-Rave beendet (${stars}/${STAR_GOAL} Klarheits-Sterne). Du erhältst ${LOSS_REWARD_LABEL}!`;
      return {
        won,
        scoreRatio: Number(scoreRatio.toFixed(2)),
        perfect: won && hp === MAX_HP,
        stars,
        rewards,
        summary,
      };
    };

    let lastBadgeSync = 0;
    const syncHud = (force = false) => {
      if (cleanedUp) return;
      const now = performance.now();
      if (!force && now - lastBadgeSync < 100) return;
      lastBadgeSync = now;
      shell.setBadges(buildBadges());
    };

    let readyOverlay = mountReadyOverlay(stageHost, {
      badge: 'READY · 26s FESTIVAL-TRIP',
      title: 'WILDER NEON-RAVE-TRIP V2',
      playerColor: isMausi ? '#f472b6' : '#84cc16',
      playerLabel: isMausi ? 'DU BIST ANNI (Pinkes Hoverboard)' : 'DU BIST TOBI (Neon-Hoverboard)',
      rewardText: `Sieg: ${WIN_REWARD_LABEL} · Trostpreis: ${LOSS_REWARD_LABEL}`,
      controls: ['WASD / Pfeiltasten', 'Maus / Touch', `${STAR_GOAL} Sterne`, 'Spiegel-Impuls beachten'],
      accentColor: '#f472b6',
      onStart: () => {
        if (cleanedUp || finished) return;
        phase = 'playing';
        sound?.tone?.(520, 0.08, 'triangle', 0.1, 780);
        syncHud(true);
      },
    });

    const dispatchFinish = (payload) => {
      if (exitDispatched || cleanedUp) return;
      exitDispatched = true;
      cleanup();
      try {
        onFinish(payload);
      } catch {
        // Keep host safe
      }
    };

    const finishMatch = (outcome = 'won') => {
      if (finished || cleanedUp) return;
      finished = true;
      const won = outcome === 'won';
      phase = won ? 'won' : 'lost';
      keys.clear();
      pointerTarget = null;
      pointerDown = false;
      dpadDir = { dx: 0, dy: 0 };
      if (readyOverlay) {
        readyOverlay.destroy();
        readyOverlay = null;
      }

      if (won) {
        sound?.loveFanfare?.();
        spawnParticles(px, py, '#fde047', 26, 210);
        spawnParticles(px, py, '#f472b6', 18, 170);
      } else {
        sound?.bump?.();
        spawnParticles(px, py, '#c084fc', 18, 160);
      }

      const payload = buildPayload(won);
      syncHud(true);

      shell.showResult({
        won,
        stampText: won ? 'SIEG!' : 'VORBEI',
        summary: won
          ? `Alle ${STAR_GOAL} Klarheits-Sterne gesammelt! (${stars}/${STAR_GOAL})`
          : `${stars} von ${STAR_GOAL} Klarheits-Sternen gesammelt`,
        details: won
          ? `Belohnung: ${WIN_REWARD_LABEL}${payload.perfect ? ' · Perfekter Lauf (3/3 Fokus)!' : ''}`
          : `Belohnung: ${LOSS_REWARD_LABEL}`,
        exitLabel: '🚪 EXIT / Weiter [ENTER]',
        onExit: () => dispatchFinish(payload),
      });

      const exitBtn = shell.endBarEl.querySelector('[data-plf-finish-exit="1"]');
      if (exitBtn) {
        exitBtn.id = 'nt-exit-btn';
        exitBtn.setAttribute('data-plf-finish-exit', '1');
      }
    };

    const onKeyDown = (e) => {
      if (cleanedUp) return;
      if (typeof document !== 'undefined' && document.getElementById('plf-keybind-overlay')) return;
      const k = e.key.toLowerCase();
      if (k === 'escape' && !hasHostAbort && !finished) {
        e.preventDefault();
        e.stopPropagation();
        dispatchFinish(buildPayload(false));
        return;
      }
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        e.preventDefault();
        keys.add(k);
        pointerTarget = null;
      }
    };

    const onKeyUp = (e) => {
      keys.delete(e.key.toLowerCase());
    };

    const onPointerDown = (e) => {
      if (phase !== 'playing' || finished || cleanedUp) return;
      pointerDown = true;
      pointerTarget = toLogicalPoint(e.clientX, e.clientY);
    };

    const onPointerMove = (e) => {
      if (!pointerDown || phase !== 'playing' || finished || cleanedUp) return;
      pointerTarget = toLogicalPoint(e.clientX, e.clientY);
    };

    const onPointerUp = () => {
      pointerDown = false;
    };

    const bindDpadBtn = (id, dx, dy) => {
      const btn = dpadRow.querySelector(`#${id}`);
      if (!btn) return () => {};
      const nudge = () => {
        if (phase !== 'playing' || finished || cleanedUp) return;
        const mult = mirrorActiveTimer > 0 ? -1 : 1;
        px = clamp(px + dx * 38 * mult, STAGE_BOUNDS.minX, STAGE_BOUNDS.maxX);
        py = clamp(py + dy * 38 * mult, STAGE_BOUNDS.minY, STAGE_BOUNDS.maxY);
        pvx = dx * 180 * mult;
        pvy = dy * 180 * mult;
      };
      const down = (e) => {
        e.preventDefault();
        dpadDir = { dx, dy };
        pointerTarget = null;
        nudge();
      };
      const up = () => {
        if (dpadDir.dx === dx && dpadDir.dy === dy) dpadDir = { dx: 0, dy: 0 };
      };
      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointerleave', up);
      btn.addEventListener('pointercancel', up);
      return () => {
        btn.removeEventListener('pointerdown', down);
        btn.removeEventListener('pointerup', up);
        btn.removeEventListener('pointerleave', up);
        btn.removeEventListener('pointercancel', up);
      };
    };

    const dpadCleanups = [
      bindDpadBtn('nt-up', 0, -1),
      bindDpadBtn('nt-down', 0, 1),
      bindDpadBtn('nt-left', -1, 0),
      bindDpadBtn('nt-right', 1, 0),
    ];

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let rafId = 0;
    let lastTs = performance.now();

    const update = (dt) => {
      elapsed += dt;

      // Ambient beat pulse & bass rings (always active so stage feels alive under Ready Overlay)
      beatTimer -= dt;
      if (beatTimer <= 0) {
        beatTimer = 0.56;
        beatPulse = 1;
        rings.push({ r: 22, alpha: 0.62 });
      }
      beatPulse = Math.max(0, beatPulse - dt * 2.8);
      for (const r of rings) {
        r.r += 235 * dt;
        r.alpha -= 0.44 * dt;
      }
      rings = rings.filter((r) => r.alpha > 0.02);

      // Particles update
      for (const p of particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.life -= dt;
      }
      particles = particles.filter((p) => p.life > 0);

      if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
      if (bannerTimer > 0) bannerTimer = Math.max(0, bannerTimer - dt);

      // Gently animate ghosts during ready preview without hurting player
      if (phase !== 'playing') {
        if (phase === 'ready') {
          for (const g of ghosts) {
            g.x += Math.sin(elapsed * 1.1 + g.phase) * 18 * dt;
            g.y += Math.cos(elapsed * 0.95 + g.phase) * 12 * dt;
          }
        }
        return;
      }

      // Active gameplay timer
      playElapsed += dt;
      timeLeft -= dt;
      if (timeLeft <= 0) {
        timeLeft = 0;
        finishMatch('lost');
        return;
      }

      if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);

      // Mirror-Impulse schedule
      if (playElapsed >= nextMirrorAt && mirrorWarnTimer <= 0 && mirrorActiveTimer <= 0) {
        mirrorWarnTimer = MIRROR_WARN_DURATION;
        nextMirrorAt = playElapsed + MIRROR_REPEAT_INTERVAL;
        sound?.tone?.(620, 0.1, 'sine', 0.09, 880);
      }
      if (mirrorWarnTimer > 0) {
        mirrorWarnTimer -= dt;
        if (mirrorWarnTimer <= 0) {
          mirrorWarnTimer = 0;
          mirrorActiveTimer = MIRROR_ACTIVE_DURATION;
          bannerText = '🌀 SPIEGEL-IMPULS AKTIV!';
          bannerColor = '#22d3ee';
          bannerTimer = 1.25;
          sound?.pummeluffLullaby?.();
        }
      } else if (mirrorActiveTimer > 0) {
        mirrorActiveTimer = Math.max(0, mirrorActiveTimer - dt);
        if (mirrorActiveTimer === 0) {
          bannerText = '🌈 STEUERUNG WIEDER NORMAL';
          bannerColor = '#34d399';
          bannerTimer = 0.95;
        }
      }

      // Movement input
      const mult = mirrorActiveTimer > 0 ? -1 : 1;
      let ix = dpadDir.dx;
      let iy = dpadDir.dy;
      if (keys.has('w') || keys.has('arrowup')) iy -= 1;
      if (keys.has('s') || keys.has('arrowdown')) iy += 1;
      if (keys.has('a') || keys.has('arrowleft')) ix -= 1;
      if (keys.has('d') || keys.has('arrowright')) ix += 1;

      const speed = 278;
      if (ix !== 0 || iy !== 0) {
        const len = Math.hypot(ix, iy);
        pvx = (ix / len) * speed * mult;
        pvy = (iy / len) * speed * mult;
        px = clamp(px + pvx * dt, STAGE_BOUNDS.minX, STAGE_BOUNDS.maxX);
        py = clamp(py + pvy * dt, STAGE_BOUNDS.minY, STAGE_BOUNDS.maxY);
      } else if (pointerTarget) {
        const dx = (pointerTarget.x - px) * mult;
        const dy = (pointerTarget.y - py) * mult;
        const dist = Math.hypot(dx, dy);
        if (dist > 7) {
          const pSpeed = 260;
          pvx = (dx / dist) * pSpeed;
          pvy = (dy / dist) * pSpeed;
          px = clamp(px + pvx * dt, STAGE_BOUNDS.minX, STAGE_BOUNDS.maxX);
          py = clamp(py + pvy * dt, STAGE_BOUNDS.minY, STAGE_BOUNDS.maxY);
        } else {
          pvx *= 0.8;
          pvy *= 0.8;
        }
      } else {
        pvx *= 0.84;
        pvy *= 0.84;
      }

      // Smooth ribbon trail
      trail.push({ x: px, y: py + 12, hue: (elapsed * 190) % 360 });
      if (trail.length > 20) trail.shift();

      // Clarity Crystal Star collection
      if (Math.hypot(px - starX, py - starY) < 38) {
        stars++;
        spawnParticles(starX, starY, '#fde047', 16, 175);
        spawnParticles(starX, starY, '#ffffff', 8, 125);
        sound?.shinySparkle?.();
        syncHud(true);
        if (stars >= STAR_GOAL) {
          finishMatch('won');
          return;
        }
        spawnStar();
      }

      // 4 expressive purple Shadow-Ghosts movement + collision
      for (const g of ghosts) {
        g.x += g.vx * dt + Math.sin(elapsed * 2.3 + g.phase) * 32 * dt;
        g.y += g.vy * dt + Math.cos(elapsed * 2.0 + g.phase) * 28 * dt;

        if (g.x < STAGE_BOUNDS.minX + 6 || g.x > STAGE_BOUNDS.maxX - 6) g.vx = -g.vx;
        if (g.y < STAGE_BOUNDS.minY + 6 || g.y > STAGE_BOUNDS.maxY - 6) g.vy = -g.vy;
        g.x = clamp(g.x, STAGE_BOUNDS.minX + 4, STAGE_BOUNDS.maxX - 4);
        g.y = clamp(g.y, STAGE_BOUNDS.minY + 4, STAGE_BOUNDS.maxY - 4);

        if (invulnTimer <= 0 && Math.hypot(px - g.x, py - g.y) < g.radius + 17) {
          hp--;
          invulnTimer = 1.2;
          shakeTimer = 0.28;
          spawnParticles(px, py, '#c084fc', 16, 170);
          bannerText = '👻 LILA SCHATTEN-GEIST!';
          bannerColor = '#c084fc';
          bannerTimer = 0.9;
          sound?.stealthAlert?.();
          syncHud(true);
          if (hp <= 0) {
            finishMatch('lost');
            return;
          }
        }
      }

      syncHud(false);
    };

    const render = () => {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (shakeTimer > 0) {
        const amp = shakeTimer * 18;
        ctx.translate((Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp);
      }

      // Rich Pop-Art twilight neon backdrop
      const baseHue = (elapsed * 40) % 360;
      const bg = ctx.createRadialGradient(CW / 2, CH * 0.48, 30, CW / 2, CH * 0.48, CW * 0.72);
      bg.addColorStop(0, `hsl(${baseHue}, 76%, 22%)`);
      bg.addColorStop(0.55, `hsl(${(baseHue + 120) % 360}, 70%, 13%)`);
      bg.addColorStop(1, '#070614');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, CW, CH);

      // Subtle Pop-Art halftone dot matrix in upper sky
      ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
      for (let hx = 40; hx < CW - 40; hx += 28) {
        for (let hy = 58; hy < CH - 90; hy += 28) {
          ctx.beginPath();
          ctx.arc(hx, hy, 2 + beatPulse * 0.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Overhead steel truss & sweeping spotlight beams
      drawStageTrussAndLights(ctx, elapsed, beatPulse);

      // Undulating Pop-Art kaleidoscope bass waves
      for (let w = 0; w < 4; w++) {
        const hue = (baseHue + w * 78) % 360;
        ctx.beginPath();
        for (let x = 34; x <= CW - 34; x += 18) {
          const y =
            CH * 0.5 +
            Math.sin(x * 0.011 + elapsed * 2.5 + w * 1.35) * (58 + w * 18) +
            Math.cos(x * 0.022 - elapsed * 1.8 + w) * 20;
          if (x === 34) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `hsla(${hue}, 96%, 62%, ${0.22 + beatPulse * 0.1})`;
        ctx.lineWidth = 9;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      // Perspective stage deck
      drawDancefloorDeck(ctx, elapsed, beatPulse);

      // Expanding bass pulse rings from center stage
      for (const r of rings) {
        ctx.beginPath();
        ctx.arc(CW / 2, CH * 0.5, r.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(244, 114, 182, ${Math.max(0, r.alpha)})`;
        ctx.lineWidth = 3.2;
        ctx.stroke();
      }

      // Left & right pulsing subwoofer speaker towers
      drawSubwooferTower(ctx, 20, 128, 66, 286, beatPulse, '#f472b6', 'left');
      drawSubwooferTower(ctx, CW - 86, 128, 66, 286, beatPulse, '#22d3ee', 'right');

      // Glowing neon mushrooms along foreground & sides
      drawNeonMushroom(ctx, 118, CH - 24, 0.92, '#ec4899', '#f472b6', elapsed, 0.2);
      drawNeonMushroom(ctx, 160, CH - 18, 0.62, '#22d3ee', '#67e8f9', elapsed, 1.4);
      drawNeonMushroom(ctx, CW - 118, CH - 24, 0.95, '#a855f7', '#c084fc', elapsed, 2.3);
      drawNeonMushroom(ctx, CW - 164, CH - 18, 0.6, '#facc15', '#fde047', elapsed, 0.9);

      // Clarity Crystal Star
      if (phase !== 'won') {
        drawCrystalStar(ctx, starX, starY, elapsed);
      }

      // Expressive purple Shadow-Ghosts
      for (const g of ghosts) {
        drawShadowGhost(ctx, g.x, g.y, g.radius, elapsed, g.phase);
      }

      // Colorful translucent ribbon trail behind hoverboard
      if (trail.length > 1) {
        for (let i = 1; i < trail.length; i++) {
          const prev = trail[i - 1];
          const curr = trail[i];
          const ratio = i / trail.length;
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(curr.x, curr.y);
          ctx.strokeStyle = `hsla(${curr.hue}, 96%, 64%, ${ratio * 0.62})`;
          ctx.lineWidth = ratio * 16;
          ctx.lineCap = 'round';
          ctx.stroke();
        }
      }

      // Detailed Pop-Art Hoverboard Surfer
      const visible = invulnTimer <= 0 || Math.floor(elapsed * 16) % 2 === 0;
      if (visible) {
        drawHoverboardSurfer(ctx, px, py, pvx, pvy, isMausi, elapsed, mirrorActiveTimer);
      }

      // Particles
      for (const p of particles) {
        const a = clamp(p.life / p.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Top-center warning / status pills (clean, no comic onomatopoeia!)
      if (phase === 'playing') {
        if (mirrorWarnTimer > 0) {
          drawStatusPill(ctx, '⚠️ GLEICH: SPIEGEL-IMPULS!', 74, '#fde047', '#f59e0b');
        } else if (mirrorActiveTimer > 0) {
          drawStatusPill(ctx, `🌀 SPIEGEL-IMPULS AKTIV! (${mirrorActiveTimer.toFixed(1)}s)`, 74, '#22d3ee', '#06b6d4');
        } else if (bannerTimer > 0 && bannerText) {
          drawStatusPill(ctx, bannerText, 74, bannerColor, bannerColor);
        }
      } else if (phase === 'won' || phase === 'lost') {
        ctx.save();
        ctx.fillStyle = phase === 'won' ? 'rgba(6, 78, 59, 0.24)' : 'rgba(15, 23, 42, 0.42)';
        ctx.fillRect(0, 0, CW, CH);
        drawStatusPill(
          ctx,
          phase === 'won'
            ? `🌟 ALLE ${STAR_GOAL} KLARHEITS-STERNE GESAMMELT!`
            : `🍄 ${stars} / ${STAR_GOAL} KLARHEITS-STERNE GESAMMELT`,
          78,
          phase === 'won' ? '#fde047' : '#f472b6',
          phase === 'won' ? '#34d399' : '#c084fc'
        );
        ctx.restore();
      }

      ctx.restore();
    };

    const tick = (now) => {
      if (cleanedUp) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      update(dt);
      render();
      if (!cleanedUp) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const cleanup = () => {
      if (cleanedUp) return;
      cleanedUp = true;
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      for (const fn of dpadCleanups) fn();
      if (readyOverlay) {
        readyOverlay.destroy();
        readyOverlay = null;
      }
      if (typeof window !== 'undefined' && window.__PLF_NEON_TRIP_STATE__) {
        try {
          delete window.__PLF_NEON_TRIP_STATE__;
        } catch {
          window.__PLF_NEON_TRIP_STATE__ = undefined;
        }
      }
      shell.destroy();
    };

    if (typeof window !== 'undefined') {
      window.__PLF_NEON_TRIP_STATE__ = () => ({
        finished,
        phase,
        duration: DURATION,
        starGoal: STAR_GOAL,
        stars,
        timeLeft: Number(timeLeft.toFixed(2)),
        hp,
        readyWaiting: readyOverlay ? readyOverlay.isWaiting() : false,
        hasExitBtn: Boolean(container?.querySelector?.('#nt-exit-btn')),
        forceFinish: (w = true) => finishMatch(w ? 'won' : 'lost'),
      });
    }

    render();
    rafId = requestAnimationFrame(tick);

    return cleanup;
  }

  return () => {
    destroyed = true;
    if (typeof closeBrief === 'function') {
      try {
        closeBrief();
      } catch {
        // Ignore
      }
      closeBrief = null;
    }
    if (typeof innerCleanup === 'function') {
      innerCleanup();
      innerCleanup = null;
    }
  };
}
