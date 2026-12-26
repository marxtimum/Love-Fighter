// Project Love Fighter v2.9.0 – Fassaden-Kletter-Sprint (Pop-Art V2 Upgrade)
// Neo-Retro Pop-Art Munich facade climber using comicStageShell + readyOverlay + centeredResultOverlay.
// Zero comic onomatopoeia words and zero edge speech bubbles.

import { mountComicStageShell } from '../ui/comicStageShell.js';
import { mountReadyOverlay } from '../ui/readyOverlay.js';
import { showCenteredResultOverlay } from '../ui/centeredResultOverlay.js';

const CW = 540;
const CH = 560;
const WALL_W = 46;
const PLAY_L = WALL_W;
const PLAY_R = CW - WALL_W;
const GOAL_ALTITUDE = 1500;
const ALT_SCALE = 0.72;
const GOAL_Y = CH - 90 - GOAL_ALTITUDE / ALT_SCALE;
const BOOST_METERS = 280;
const BOOST_PX = BOOST_METERS / ALT_SCALE;
const INK = '#090d16';

const LOVE_FIGHTER_TITLE = 'Fassaden-Kletter-Sprint zum Rooftop-Date mit deinem Schatz!';

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerpHex(c1, c2, t) {
  const k = clamp(t, 0, 1);
  const n1 = parseInt(c1.slice(1), 16);
  const n2 = parseInt(c2.slice(1), 16);
  const r = Math.round(lerp((n1 >> 16) & 255, (n2 >> 16) & 255, k));
  const g = Math.round(lerp((n1 >> 8) & 255, (n2 >> 8) & 255, k));
  const b = Math.round(lerp(n1 & 255, n2 & 255, k));
  return `rgb(${r},${g},${b})`;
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

function drawHalftoneBand(ctx, x, y, w, h, color, dotR = 1.6, step = 12) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = color;
  let row = 0;
  for (let py = y + dotR; py < y + h + step; py += step) {
    const offset = row % 2 === 0 ? 0 : step * 0.5;
    for (let px = x + offset; px < x + w + step; px += step) {
      ctx.beginPath();
      ctx.arc(px, py, dotR, 0, Math.PI * 2);
      ctx.fill();
    }
    row++;
  }
  ctx.restore();
}

function drawPopRose(ctx, x, y, scale = 1, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Subtle sparkle aura
  ctx.fillStyle = 'rgba(254, 240, 138, 0.35)';
  ctx.beginPath();
  ctx.arc(0, -4, 13, 0, Math.PI * 2);
  ctx.fill();

  // Stem
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.quadraticCurveTo(-2, 10, 0, 17);
  ctx.stroke();
  ctx.strokeStyle = '#16a34a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.quadraticCurveTo(-2, 10, 0, 17);
  ctx.stroke();

  // Left & right leaves
  ctx.fillStyle = '#22c55e';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(-6, 10, 5.5, 2.8, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(6, 8, 5, 2.5, 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Outer crimson petals
  ctx.fillStyle = '#e11d48';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.arc(-4.2, -3.5, 5.6, 0, Math.PI * 2);
  ctx.arc(4.2, -3.5, 5.6, 0, Math.PI * 2);
  ctx.arc(0, -7, 5.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cup base
  ctx.fillStyle = '#be123c';
  ctx.beginPath();
  ctx.arc(0, -2, 6.8, 0, Math.PI);
  ctx.fill();
  ctx.stroke();

  // Inner bright petal swirl
  ctx.fillStyle = '#fb7185';
  ctx.beginPath();
  ctx.arc(0, -4.8, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#881337';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, -4.8, 2.5, 0.2, Math.PI * 1.65);
  ctx.stroke();

  // Tiny glint dot
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-2.5, -7, 1.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawPigeon(ctx, x, y, vx, animTime, phase = 0) {
  const dir = vx >= 0 ? 1 : -1;
  const flap = Math.sin(animTime * 15 + phase);
  const bob = Math.sin(animTime * 7 + phase) * 1.6;

  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(dir, 1);

  // Back wing
  ctx.save();
  ctx.translate(-2, -3);
  ctx.rotate(-0.45 + flap * 0.65);
  ctx.fillStyle = '#475569';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-8, -14, -18, -8);
  ctx.quadraticCurveTo(-12, 0, -1, 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Tail feathers
  ctx.fillStyle = '#475569';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-10, 2);
  ctx.lineTo(-22, 6);
  ctx.lineTo(-20, -2);
  ctx.lineTo(-10, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tucked orange feet
  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-3, 8);
  ctx.lineTo(-6, 11);
  ctx.moveTo(2, 8);
  ctx.lineTo(0, 11);
  ctx.stroke();

  // Plump grey body
  ctx.fillStyle = '#94a3b8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, 1, 13, 8.5, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Belly halftone shading
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.ellipse(1, 3.5, 9, 4.2, -0.05, 0, Math.PI);
  ctx.fill();

  // Iridescent teal-purple neck band
  const neckGrad = ctx.createLinearGradient(5, -10, 14, 2);
  neckGrad.addColorStop(0, '#a855f7');
  neckGrad.addColorStop(0.55, '#06b6d4');
  neckGrad.addColorStop(1, '#22c55e');
  ctx.fillStyle = neckGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(9.5, -5.5, 6.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Upper grey head cap
  ctx.fillStyle = '#64748b';
  ctx.beginPath();
  ctx.arc(10, -6.8, 5.2, Math.PI * 0.9, Math.PI * 2.15);
  ctx.fill();

  // Orange beak
  ctx.fillStyle = '#f97316';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(15, -6.5);
  ctx.lineTo(22.5, -4.5);
  ctx.lineTo(15, -2.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Eye
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(12.2, -7.2, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(12.7, -7.2, 1.1, 0, Math.PI * 2);
  ctx.fill();

  // Front flapping wing with dark wingbars
  ctx.save();
  ctx.translate(-1, -1);
  ctx.rotate(0.25 - flap * 0.72);
  ctx.fillStyle = '#64748b';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(4, 0);
  ctx.quadraticCurveTo(-5, -16, -18, -10);
  ctx.quadraticCurveTo(-13, 2, 1, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Dark pigeon wingbars
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-4, -3);
  ctx.lineTo(-10, -6);
  ctx.moveTo(-1, 1);
  ctx.lineTo(-7, -2);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function drawJetpackPowerup(ctx, x, y, kind, animTime) {
  const bob = Math.sin(animTime * 5 + x * 0.05) * 3;
  const pulse = 1 + Math.sin(animTime * 7) * 0.08;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(pulse, pulse);

  // Halo ring
  ctx.fillStyle = kind === 'jetpack' ? 'rgba(250, 204, 21, 0.28)' : 'rgba(244, 114, 182, 0.3)';
  ctx.beginPath();
  ctx.arc(0, 0, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = kind === 'jetpack' ? '#fde047' : '#f472b6';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(0, 0, 17, animTime * 1.4, animTime * 1.4 + Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  if (kind === 'jetpack') {
    // Twin brass jetpack nozzles
    ctx.fillStyle = '#d97706';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    roundRectPath(ctx, -10, 6, 6, 8, 2);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, 4, 6, 6, 8, 2);
    ctx.fill();
    ctx.stroke();

    // Champagne bottle body (twin gold silhouette)
    ctx.fillStyle = '#facc15';
    roundRectPath(ctx, -9, -7, 18, 16, 5);
    ctx.fill();
    ctx.stroke();

    // Crimson label band
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(-8, -1, 16, 6);
    ctx.strokeRect(-8, -1, 16, 6);

    // Corked foil neck
    ctx.fillStyle = '#fef08a';
    roundRectPath(ctx, -4, -14, 8, 8, 2);
    ctx.fill();
    ctx.stroke();

    // Highlight streak
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(-6, -5, 2.5, 11);

    // Tiny golden flame tips
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(-9, 14); ctx.lineTo(-7, 19); ctx.lineTo(-5, 14); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(5, 14); ctx.lineTo(7, 19); ctx.lineTo(9, 14); ctx.fill();
  } else {
    // Herz-Feder boost pad (brass coil + bold crimson heart)
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, 13); ctx.lineTo(8, 10); ctx.lineTo(-7, 7); ctx.lineTo(7, 4);
    ctx.stroke();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, 13); ctx.lineTo(8, 10); ctx.lineTo(-7, 7); ctx.lineTo(7, 4);
    ctx.stroke();

    // Heart cushion
    ctx.fillStyle = '#ec4899';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.bezierCurveTo(-15, -2, -14, -14, 0, -6);
    ctx.bezierCurveTo(14, -14, 15, -2, 0, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gloss highlight
    ctx.fillStyle = '#fbcfe8';
    ctx.beginPath();
    ctx.ellipse(-4.5, -5, 3, 1.8, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Draws a detailed Pop-Art character sprite for either Tobi (`!isAnni`) or Anni (`isAnni`).
 */
function drawPopCharacter(ctx, x, y, facing, isAnni, opts = {}) {
  const {
    mode = 'jump', // 'jump' | 'fall' | 'boost' | 'wave'
    animTime = 0,
    scale = 1,
    squashX = 1,
    squashY = 1,
    jetpackKind = null,
  } = opts;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing * scale * squashX, scale * squashY);

  // If boosting, draw Champagner-Jetpack or Herz-Feder pack behind the character
  if (mode === 'boost') {
    const flick = Math.sin(animTime * 42) * 5;
    ctx.save();
    ctx.translate(-12, -4);
    // Exhaust flame plume
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(-6, 12);
    ctx.lineTo(-1, 34 + flick);
    ctx.lineTo(4, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(-3.5, 12);
    ctx.lineTo(-1, 24 + flick * 0.6);
    ctx.lineTo(1.5, 12);
    ctx.closePath();
    ctx.fill();

    // Pack body
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.fillStyle = jetpackKind === 'heartSpring' ? '#ec4899' : '#facc15';
    roundRectPath(ctx, -6, -10, 10, 22, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(-5, -2, 8, 5);
    ctx.restore();
  }

  const isUp = mode === 'jump' || mode === 'boost';
  const isWave = mode === 'wave';

  // Animated legs pose
  const leftLegRot = isWave ? 0.04 : isUp ? -0.35 : 0.28;
  const rightLegRot = isWave ? -0.04 : isUp ? 0.3 : -0.22;

  const legColor = isAnni ? '#f5cba7' : '#1d4ed8';
  const shoeMain = '#f8fafc';
  const shoeStripe = isAnni ? '#111827' : '#f59e0b';
  const torsoOffsetY = isAnni ? -5 : 0;

  const drawLeg = (ox, rot) => {
    ctx.save();
    ctx.translate(ox, isAnni ? 4 : 7);
    ctx.rotate(rot);
    if (isAnni) {
      // Longer, slender athletic legs (1.75 m / 58 kg)
      ctx.fillStyle = legColor;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.1;
      roundRectPath(ctx, -3.4, 0, 6.8, 17, 3.2);
      ctx.fill();
      ctx.stroke();
      // Subtle knee/shin highlight
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(1.2, 4);
      ctx.lineTo(1.2, 13);
      ctx.stroke();
      // Black ankle sock
      ctx.fillStyle = '#111827';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      roundRectPath(ctx, -3.6, 12, 7.2, 4.5, 1.5);
      ctx.fill();
      ctx.stroke();
      // Clean white/black sneaker
      ctx.fillStyle = shoeMain;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.9;
      roundRectPath(ctx, -4.6, 15.5, 12.2, 5.8, 2.8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = shoeStripe;
      ctx.fillRect(-1.8, 17.2, 6.5, 1.9);
      ctx.fillStyle = INK;
      ctx.fillRect(-4.0, 20.0, 11.2, 1.6);
    } else {
      ctx.fillStyle = legColor;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.3;
      roundRectPath(ctx, -4.5, 0, 9, 13, 3.5);
      ctx.fill();
      ctx.stroke();
      // Jeans seam highlight
      ctx.strokeStyle = 'rgba(147, 197, 253, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(1.5, 2);
      ctx.lineTo(1.5, 10);
      ctx.stroke();
      // Sneaker
      ctx.fillStyle = shoeMain;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      roundRectPath(ctx, -5, 10, 13, 6.5, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = shoeStripe;
      ctx.fillRect(-2, 12, 7, 2);
      ctx.fillStyle = INK;
      ctx.fillRect(-4.5, 15, 12, 1.8);
    }
    ctx.restore();
  };

  // Back leg & back arm
  drawLeg(isAnni ? -4.2 : -5, leftLegRot);

  // Back arm
  ctx.save();
  ctx.translate(isAnni ? -7.8 : -9, (isAnni ? -8 : -6) + torsoOffsetY);
  ctx.rotate(isWave ? -0.25 : isUp ? -2.25 : -0.65);
  ctx.fillStyle = isAnni ? '#f5cba7' : '#d6a57a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = isAnni ? 2.0 : 2.2;
  roundRectPath(ctx, isAnni ? -2.8 : -3.5, 0, isAnni ? 5.6 : 7, isAnni ? 13 : 12, 3.0);
  ctx.fill();
  ctx.stroke();
  // Hand
  ctx.fillStyle = '#f5cba7';
  ctx.beginPath();
  ctx.arc(0, isAnni ? 13.8 : 13, isAnni ? 3.2 : 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Subtle pink accent on back of Tobi's hand
  if (!isAnni) {
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.arc(-1, 13, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Front leg
  drawLeg(isAnni ? 4.2 : 5, rightLegRot);

  // Back hair layer for Anni (wavy chestnut-brown hair flowing behind shoulders)
  if (isAnni) {
    ctx.fillStyle = '#5c3317';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-10, -18 + torsoOffsetY);
    ctx.quadraticCurveTo(-16, -6 + torsoOffsetY, -12, 5 + torsoOffsetY);
    ctx.quadraticCurveTo(-6, 3 + torsoOffsetY, -5, -8 + torsoOffsetY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Torso
  if (isAnni) {
    // Slim exposed toned midriff & upper torso
    ctx.fillStyle = '#f5cba7';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.1;
    roundRectPath(ctx, -8.2, -10.5 + torsoOffsetY, 16.4, 16.5, 4.8);
    ctx.fill();
    ctx.stroke();

    // Subtle delicate silver underbust/waist chain (#cbd5e1)
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-7.2, -1.6 + torsoOffsetY);
    ctx.quadraticCurveTo(0, 1.2 + torsoOffsetY, 7.2, -1.6 + torsoOffsetY);
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(0, 0.9 + torsoOffsetY, 1.2, 0, Math.PI * 2);
    ctx.fill();

    // Subtle navel piercing glint
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(1.2, 3.6 + torsoOffsetY, 0.9, 0, Math.PI * 2);
    ctx.fill();

    // Black V-neck sports bra / bralette (#111827)
    ctx.fillStyle = '#111827';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-8.8, -10.5 + torsoOffsetY);
    ctx.lineTo(-4.8, -10.5 + torsoOffsetY);
    ctx.lineTo(0.8, -4.8 + torsoOffsetY);
    ctx.lineTo(5.8, -10.5 + torsoOffsetY);
    ctx.lineTo(8.8, -10.5 + torsoOffsetY);
    ctx.lineTo(8.6, -2.5 + torsoOffsetY);
    ctx.lineTo(-8.6, -2.5 + torsoOffsetY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Subtle bralette highlight
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.35)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-6.2, -5.0 + torsoOffsetY);
    ctx.lineTo(-2.4, -4.2 + torsoOffsetY);
    ctx.stroke();

    // Medium-blue high-waisted denim cargo mini skirt (#3b6ea5)
    ctx.fillStyle = '#3b6ea5';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-9.0, 4.2 + torsoOffsetY);
    ctx.lineTo(9.0, 4.2 + torsoOffsetY);
    ctx.lineTo(10.8, 15.2 + torsoOffsetY);
    ctx.lineTo(-10.8, 15.2 + torsoOffsetY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Center seam & belt loops
    ctx.strokeStyle = '#1e3a5f';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0.8, 4.4 + torsoOffsetY);
    ctx.lineTo(0.8, 15.0 + torsoOffsetY);
    ctx.stroke();
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(0.8, 6.2 + torsoOffsetY, 1.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#60a5fa';
    ctx.fillRect(-5.2, 4.4 + torsoOffsetY, 1.8, 2.8);
    ctx.fillRect(4.8, 4.4 + torsoOffsetY, 1.8, 2.8);

    // Prominent side flap cargo pockets (#2b5482)
    ctx.fillStyle = '#2b5482';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    roundRectPath(ctx, -11.4, 7.6 + torsoOffsetY, 4.6, 6.4, 1.4);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, 6.8, 7.6 + torsoOffsetY, 4.6, 6.4, 1.4);
    ctx.fill();
    ctx.stroke();
    // Flap lines & drawstring accent
    ctx.strokeStyle = '#1e3a5f';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-11.4, 9.6 + torsoOffsetY);
    ctx.lineTo(-6.8, 9.6 + torsoOffsetY);
    ctx.moveTo(6.8, 9.6 + torsoOffsetY);
    ctx.lineTo(11.4, 9.6 + torsoOffsetY);
    ctx.stroke();
  } else {
    // Tobi: brown tanktop
    ctx.fillStyle = '#78350f';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    roundRectPath(ctx, -10.5, -10, 21, 19, 5.5);
    ctx.fill();
    ctx.stroke();
    // Warm sunlit chest highlight
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.roundRect(-7, -7, 14, 12, 3);
    ctx.fill();
    // Tanktop neckline scoop
    ctx.fillStyle = '#f5cba7';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -10.5, 5.2, 0, Math.PI);
    ctx.fill();
    ctx.stroke();
    // Belt accent
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-10, 6.5, 20, 3);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 6.5, 4.5, 3);
  }

  // Head
  const headCenterY = -19.5 + torsoOffsetY;
  ctx.fillStyle = '#f5cba7';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, headCenterY, isAnni ? 10.2 : 10.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Warm cheek blush
  ctx.fillStyle = 'rgba(244, 114, 182, 0.35)';
  ctx.beginPath();
  ctx.ellipse(5.5, headCenterY + 2.7, 2.5, 1.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(4.4, headCenterY - 1.0, 1.7, 2.1, 0, 0, Math.PI * 2);
  ctx.ellipse(-1.2, headCenterY - 1.0, 1.5, 1.9, 0, 0, Math.PI * 2);
  ctx.fill();
  // Eye shine
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(4.9, headCenterY - 1.7, 0.8, 0, Math.PI * 2);
  ctx.arc(-0.7, headCenterY - 1.7, 0.7, 0, Math.PI * 2);
  ctx.fill();

  if (isAnni) {
    // Smile
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(2.5, headCenterY + 2.7, 3.0, 0.15, Math.PI - 0.15);
    ctx.stroke();

    // Wavy chestnut-brown side bangs
    ctx.fillStyle = '#6d3b1a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-9.8, headCenterY - 1.5);
    ctx.quadraticCurveTo(-11.4, headCenterY + 6.5, -7.6, headCenterY + 11.5);
    ctx.quadraticCurveTo(-3.8, headCenterY + 5.5, -4.8, headCenterY - 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pink snapback cap
    ctx.fillStyle = '#ec4899';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, headCenterY - 3.0, 10.6, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Cap highlight
    ctx.fillStyle = '#f9a8d4';
    ctx.beginPath();
    ctx.ellipse(-2.3, headCenterY - 8.6, 4.2, 1.9, -0.35, 0, Math.PI * 2);
    ctx.fill();
    // Button on top
    ctx.fillStyle = '#7e22ce';
    ctx.beginPath();
    ctx.arc(0, headCenterY - 13.6, 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Purple brim pointing forward
    ctx.fillStyle = '#7e22ce';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.1;
    roundRectPath(ctx, -1, headCenterY - 4.8, 15.8, 4.5, 2.2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Tobi's dark curls
    ctx.fillStyle = '#1f2937';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.1;
    const curls = [
      [-8.5, -26.5, 4.6],
      [-4.2, -30.5, 5.2],
      [1.8, -31, 5.0],
      [7.2, -28, 4.5],
      [-10.2, -22, 3.8],
    ];
    ctx.beginPath();
    for (const [cx, cy, cr] of curls) {
      ctx.moveTo(cx + cr, cy);
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();
    // Curl sheen
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(-3.5, -31.5, 2, 0, Math.PI * 2);
    ctx.arc(2, -32, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Mustache
    ctx.fillStyle = '#1f2937';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-2, -15.6);
    ctx.quadraticCurveTo(2.4, -18, 6.8, -15.6);
    ctx.quadraticCurveTo(4.2, -13.6, 2.4, -14.8);
    ctx.quadraticCurveTo(0.4, -13.6, -2, -15.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Grin below mustache
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(2.5, -14.2, 2.4, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }

  // Front arm (with wave animation or sunflower wristband for Tobi)
  ctx.save();
  ctx.translate(isAnni ? 7.4 : 8.5, (isAnni ? -8 : -6) + torsoOffsetY);
  const armRot = isWave
    ? -2.3 + Math.sin(animTime * 8) * 0.42
    : isUp
      ? -1.85
      : 0.42;
  ctx.rotate(armRot);
  ctx.fillStyle = isAnni ? '#f5cba7' : '#e0b185';
  ctx.strokeStyle = INK;
  ctx.lineWidth = isAnni ? 2.0 : 2.2;
  roundRectPath(ctx, isAnni ? -2.8 : -3.5, 0, isAnni ? 5.6 : 7, isAnni ? 13.5 : 12.5, 3.0);
  ctx.fill();
  ctx.stroke();

  // Tobi's sunflower wristband accent
  if (!isAnni) {
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.fillRect(-4, 7.5, 8, 3.5);
    ctx.strokeRect(-4, 7.5, 8, 3.5);
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.arc(0, 9.2, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hand + small back-of-hand pink accent for Tobi
  ctx.fillStyle = '#f5cba7';
  ctx.strokeStyle = INK;
  ctx.lineWidth = isAnni ? 1.85 : 2;
  ctx.beginPath();
  ctx.arc(0, isAnni ? 14.2 : 13.5, isAnni ? 3.2 : 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (!isAnni) {
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.arc(1.2, 13.2, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.restore();
}

export function launchDoodleJumpRooftop(container, options, deps, onFinish) {
  const { showBriefing, sound } = deps;
  let destroyed = false;
  let innerCleanup = null;

  const closeBrief = showBriefing(
    container,
    {
      title: `🪜 ${LOVE_FIGHTER_TITLE}`,
      subtitle: 'Pop-Art Fassaden-Sprint auf die Münchner Rooftop-Date-Lounge!',
      icon: '🪜',
      goal: `Hüpfe an der Münchner Fassade von Balkon zu Markise bis auf <strong>${GOAL_ALTITUDE} m Höhe</strong> zur Rooftop-Lounge! Sammle <strong>Rosen</strong>, schnapp dir den <strong>Champagner-Jetpack</strong> oder die <strong>Herz-Feder</strong> (+${BOOST_METERS} m!) und verscheuche neugierige Tauben!`,
      controls: [
        '<strong>A / D</strong> oder <strong>◀ / ▶</strong>: Links / rechts steuern (inkl. Rand-Wrap!)',
        '<strong>Maus bewegen:</strong> Optional einfach mit der Maus lenken',
        '<strong>LEERTASTE / Klick:</strong> Rose nach oben werfen (verscheucht Tauben!)',
        '<strong>ESC:</strong> Abbrechen',
      ],
      risk: 'Grüne Balkone sind fest, blaue Gondeln bewegen sich, braune Holzkisten brechen sofort weg, rot-weiße Markisen haben Sprungfedern!',
      accentColor: '#f472b6',
    },
    () => {
      if (!destroyed) innerCleanup = startGame();
    }
  );

  function startGame() {
    const isPlayingAnni = options?.playerId === 'mausi';
    let finished = false;
    let exitDispatched = false;
    let finishPayload = null;
    let resultOverlay = null;
    let cleanedUp = false;
    let rafId = 0;
    let lastT = performance.now();
    let animTime = 0;
    let keys = new Set();
    let mouseTargetX = null;
    let readyOverlay = null;
    const hasHostAbort = Boolean(container.closest('.modal-card')?.querySelector('.minigame-abort-bar'));

    const player = {
      x: CW / 2,
      y: CH - 90,
      vx: 0,
      vy: -590,
      facing: 1,
      squashX: 1,
      squashY: 1,
      label: isPlayingAnni ? 'Anni' : 'Tobi',
    };
    let cameraY = 0;
    let maxHeight = 0;
    let roses = 0;
    let jetpackTimer = 0;
    let jetpackKind = 'jetpack';
    let jetpackTargetY = 0;
    let lastBubbleT = 0;
    let shakeTimer = 0;

    let platforms = [];
    let collectibles = [];
    let powerups = [];
    let pigeons = [];
    let shots = [];
    let particles = [];
    let clouds = [];

    // Seed drifting parallax clouds
    for (let i = 0; i < 8; i++) {
      clouds.push({
        x: Math.random() * CW,
        y: 65 + i * 62 + (Math.random() - 0.5) * 28,
        scale: 0.65 + Math.random() * 0.65,
        speed: 8 + Math.random() * 14,
      });
    }

    // Seed guaranteed safe starting balcony
    platforms.push({
      x: CW / 2 - 58,
      y: CH - 40,
      w: 116,
      type: 'solid',
      broken: false,
      vx: 0,
      springPop: 0,
    });

    // Seed reachable platforms all the way to the Rooftop-Date-Lounge (no fragile-only streaks!)
    let fragileStreak = 0;
    let lastPowerupY = CH - 240;
    let py = CH - 108;
    while (py > GOAL_Y + 62) {
      const r = Math.random();
      let type = 'solid';
      if (r < 0.14) {
        type = 'spring';
      } else if (r < 0.34) {
        type = 'moving';
      } else if (r < 0.48 && fragileStreak === 0) {
        type = 'fragile';
      }

      if (type === 'fragile') {
        fragileStreak++;
      } else {
        fragileStreak = 0;
      }

      const w = type === 'spring' ? 84 : 82;
      const x = PLAY_L + 10 + Math.random() * (PLAY_R - PLAY_L - w - 20);
      const vx =
        type === 'moving'
          ? (Math.random() < 0.5 ? 1 : -1) * (54 + Math.random() * 52)
          : 0;

      platforms.push({ x, y: py, w, type, broken: false, vx, springPop: 0 });

      // Occasional Champagner-Jetpack / Herz-Feder on solid balconies
      if (
        type === 'solid' &&
        py < CH - 280 &&
        py > GOAL_Y + 340 &&
        lastPowerupY - py > 340 &&
        Math.random() < 0.18
      ) {
        powerups.push({
          x: x + w / 2,
          y: py - 22,
          kind: Math.random() < 0.55 ? 'jetpack' : 'heartSpring',
          taken: false,
        });
        lastPowerupY = py;
      } else if (Math.random() < 0.28 && py < CH - 190 && py > GOAL_Y + 80) {
        collectibles.push({ x: x + w / 2, y: py - 30, taken: false, phase: Math.random() * Math.PI * 2 });
      }

      if (Math.random() < 0.085 && py < CH - 400 && py > GOAL_Y + 180) {
        pigeons.push({
          x: PLAY_L + 36 + Math.random() * (PLAY_R - PLAY_L - 72),
          y: py - 26,
          vx: (Math.random() < 0.5 ? 1 : -1) * (66 + Math.random() * 24),
          alive: true,
          phase: Math.random() * Math.PI * 2,
        });
      }

      // Guaranteed reachable vertical step (<= 74 px, well below normal apex ~172 px)
      py -= 60 + Math.random() * 14;
    }

    // Final solid launch balcony right below the Rooftop-Date-Lounge
    platforms.push({
      x: CW / 2 - 52,
      y: GOAL_Y + 56,
      w: 104,
      type: 'solid',
      broken: false,
      vx: 0,
      springPop: 0,
    });

    function completeOnce(override = null) {
      if (exitDispatched || destroyed) return;
      exitDispatched = true;
      const p =
        override ||
        finishPayload || {
          won: maxHeight >= GOAL_ALTITUDE,
          altitude: maxHeight,
          roses,
          summary: 'Balkon-Sprung-Sprint beendet.',
        };
      cleanup();
      onFinish(p);
    }

    function buildBadges() {
      const badges = [
        { icon: '📏', label: `${Math.min(GOAL_ALTITUDE, maxHeight)} / ${GOAL_ALTITUDE} m`, tone: 'amber' },
        { icon: '🌹', label: `${roses}`, tone: 'coral' },
      ];
      if (jetpackTimer > 0) {
        badges.push({
          icon: jetpackKind === 'heartSpring' ? '💗' : '🥂',
          label: `BOOST +${BOOST_METERS}m`,
          tone: 'emerald',
        });
      } else {
        badges.push({ icon: '🎯', label: `ZIEL: ${GOAL_ALTITUDE} m`, tone: 'ocean' });
      }
      return badges;
    }

    container.innerHTML = '';
    const shell = mountComicStageShell(container, {
      title: LOVE_FIGHTER_TITLE,
      subtitle: `München · Bleriotstr. 45 (Kuschelheim) · ${player.label} klettert zur Rooftop-Date-Lounge`,
      badges: buildBadges(),
      controlsHint: 'A / D oder ◀ / ▶ (bzw. Maus) · LEERTASTE / Klick: Rose werfen · Champagner-Jetpack & Herz-Feder = +280 m!',
      accent: '#f472b6',
      hasHostAbort,
      onAbort: () =>
        completeOnce({
          won: false,
          altitude: maxHeight,
          roses,
          summary: 'Balkon-Sprung-Sprint abgebrochen.',
        }),
    });

    const abortBtn = shell.headerEl.querySelector('[data-plf-abort="1"]');
    if (!hasHostAbort && abortBtn) {
      abortBtn.id = 'dj-abort-btn';
    }

    shell.stageEl.innerHTML = `
      <div id="dj-stage" style="position:relative; width:100%; display:flex; justify-content:center;">
        <canvas id="dj-canvas" class="minigame-canvas" width="${CW}" height="${CH}" style="aspect-ratio:${CW} / ${CH}; max-height:66vh; border:3.5px solid ${INK}; box-shadow:5px 5px 0 ${INK}; border-radius:10px; background:#0b1026;"></canvas>
      </div>
    `;

    const stageEl = shell.stageEl.querySelector('#dj-stage');
    const canvas = shell.stageEl.querySelector('#dj-canvas');
    const ctx = canvas.getContext('2d');

    let lastBadgeHeight = -1;
    let lastBadgeRoses = -1;
    let lastBadgeBoost = false;
    function syncBadges() {
      const h = Math.min(GOAL_ALTITUDE, maxHeight);
      const boosting = jetpackTimer > 0;
      if (h !== lastBadgeHeight || roses !== lastBadgeRoses || boosting !== lastBadgeBoost) {
        lastBadgeHeight = h;
        lastBadgeRoses = roses;
        lastBadgeBoost = boosting;
        shell.setBadges(buildBadges());
      }
    }

    readyOverlay = mountReadyOverlay(stageEl, {
      title: 'Fassaden-Kletter-Sprint',
      badge: `ZIEL: ${GOAL_ALTITUDE} m`,
      playerColor: isPlayingAnni ? '#f472b6' : '#facc15',
      playerLabel: `${player.label.toUpperCase()}: UNTEN MITTE`,
      accentColor: '#f472b6',
      controls: [
        'A / D oder ◀ / ▶ (oder Maus): Steuern',
        'LEERTASTE / Klick: Rose werfen',
        'Champagner-Jetpack & Herz-Feder: +280 m Boost!',
      ],
      onStart: () => {
        lastT = performance.now();
      },
    });

    function spawnParticles(x, y, count, opts = {}) {
      const {
        colors = ['#fef08a', '#facc15'],
        speedMin = 40,
        speedMax = 140,
        sizeMin = 2.5,
        sizeMax = 5,
        life = 0.45,
        gravity = 220,
        shape = 'circle',
      } = opts;
      for (let i = 0; i < count; i++) {
        const ang = opts.dir != null ? opts.dir + (Math.random() - 0.5) * (opts.spread ?? 1.2) : Math.random() * Math.PI * 2;
        const spd = speedMin + Math.random() * (speedMax - speedMin);
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: sizeMin + Math.random() * (sizeMax - sizeMin),
          color: colors[i % colors.length],
          life,
          maxLife: life,
          gravity,
          shape,
        });
      }
    }

    function finish(won, msg) {
      if (finished) return;
      finished = true;
      readyOverlay?.destroy();
      finishPayload = { won, altitude: maxHeight, roses, summary: msg };
      won ? sound?.loveFanfare?.() : sound?.bump?.();
      resultOverlay = showCenteredResultOverlay(stageEl, {
        won,
        stampText: won ? 'SIEG!' : 'NIEDERLAGE',
        summaryHtml: msg,
        exitBtnId: 'dj-exit-btn',
        onExit: () => completeOnce(),
      });
    }

    function shootRose() {
      if (finished || readyOverlay?.isWaiting()) return;
      shots.push({ x: player.x, y: player.y - 20, vy: -660, alive: true, rot: 0 });
      sound?.tone?.(680, 0.05, 'sine', 0.06);
    }

    const onKeyDown = (e) => {
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (finished) {
        if (k === 'enter' || k === ' ' || k === 'escape') {
          e.preventDefault();
          e.stopPropagation();
          completeOnce();
        }
        return;
      }
      if (k === 'escape' && !hasHostAbort) {
        e.preventDefault();
        e.stopPropagation();
        completeOnce({ won: false, altitude: maxHeight, roses, summary: 'Balkon-Sprung-Sprint abgebrochen.' });
        return;
      }
      if (readyOverlay?.isWaiting()) return;
      keys.add(k);
      if (k === ' ') shootRose();
    };
    const onKeyUp = (e) => keys.delete(e.key.toLowerCase());
    const onPointerMove = (e) => {
      if (readyOverlay?.isWaiting()) return;
      const r = canvas.getBoundingClientRect();
      mouseTargetX = ((e.clientX - r.left) / r.width) * CW;
    };
    const onPointerDown = () => shootRose();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);

    function drawBackground(tProg) {
      // Layer 0: Munich dusk-to-starlight sky gradient
      const topCol = tProg < 0.5 ? lerpHex('#0ea5e9', '#312e81', tProg * 2) : lerpHex('#312e81', '#090d2a', (tProg - 0.5) * 2);
      const midCol = tProg < 0.5 ? lerpHex('#38bdf8', '#86198f', tProg * 2) : lerpHex('#86198f', '#3b0764', (tProg - 0.5) * 2);
      const botCol = tProg < 0.5 ? lerpHex('#fde68a', '#f472b6', tProg * 2) : lerpHex('#f472b6', '#9d174d', (tProg - 0.5) * 2);

      const sky = ctx.createLinearGradient(0, 0, 0, CH);
      sky.addColorStop(0, topCol);
      sky.addColorStop(0.62, midCol);
      sky.addColorStop(1, botCol);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, CW, CH);

      // Pop-Art Ben-Day halftone dot accents in sky corners
      drawHalftoneBand(ctx, PLAY_L, 0, PLAY_R - PLAY_L, 120, 'rgba(9, 13, 22, 0.14)', 1.7, 14);
      drawHalftoneBand(ctx, PLAY_L, CH - 135, PLAY_R - PLAY_L, 135, 'rgba(255, 255, 255, 0.08)', 1.9, 16);

      // Twinkling stars & crescent moon at higher altitudes
      if (tProg > 0.22) {
        const starAlpha = clamp((tProg - 0.22) * 1.45, 0, 0.92);
        for (let i = 0; i < 34; i++) {
          const sx = PLAY_L + ((i * 89) % (PLAY_R - PLAY_L));
          const sy = (i * 53 + Math.floor(i * 1.7)) % (CH * 0.72);
          const twinkle = 0.55 + 0.45 * Math.sin(animTime * 3.5 + i);
          ctx.fillStyle = `rgba(254, 249, 195, ${starAlpha * twinkle})`;
          const r = i % 5 === 0 ? 2.2 : 1.3;
          ctx.beginPath();
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
          ctx.fill();
        }
        // Stylized crescent moon
        ctx.save();
        ctx.globalAlpha = clamp((tProg - 0.35) * 1.8, 0, 0.95);
        ctx.translate(PLAY_L + 64, 74);
        ctx.fillStyle = '#fef08a';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = topCol;
        ctx.beginPath();
        ctx.arc(9, -6, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        // Warm dusk sun sinking behind horizon
        const sunY = CH - 110 + tProg * 280;
        ctx.save();
        ctx.fillStyle = 'rgba(254, 240, 138, 0.32)';
        ctx.beginPath();
        ctx.arc(CW / 2, sunY, 74, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(CW / 2, sunY, 46, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Layer 1: Distant Alps silhouette (slowest parallax)
      const alpsOff = Math.min(110, maxHeight * 0.04);
      const alpsBase = CH + alpsOff;
      ctx.save();
      ctx.fillStyle = lerpHex('#64748b', '#1e293b', tProg);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(PLAY_L - 4, alpsBase);
      ctx.lineTo(PLAY_L + 34, alpsBase - 140);
      ctx.lineTo(PLAY_L + 98, alpsBase - 98);
      ctx.lineTo(PLAY_L + 162, alpsBase - 168);
      ctx.lineTo(PLAY_L + 236, alpsBase - 108);
      ctx.lineTo(PLAY_L + 298, alpsBase - 156);
      ctx.lineTo(PLAY_L + 368, alpsBase - 112);
      ctx.lineTo(PLAY_L + 422, alpsBase - 148);
      ctx.lineTo(PLAY_R + 4, alpsBase - 110);
      ctx.lineTo(PLAY_R + 4, alpsBase);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Snow caps
      ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
      for (const [px, py, pw, ph] of [
        [PLAY_L + 34, alpsBase - 140, 22, 32],
        [PLAY_L + 162, alpsBase - 168, 28, 42],
        [PLAY_L + 298, alpsBase - 156, 26, 36],
        [PLAY_L + 422, alpsBase - 148, 22, 30],
      ]) {
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - pw, py + ph);
        ctx.lineTo(px - 6, py + ph - 8);
        ctx.lineTo(px + 2, py + ph);
        ctx.lineTo(px + pw, py + ph - 4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Layer 2: Drifting Pop-Art comic clouds
      ctx.save();
      for (const cl of clouds) {
        const cy = ((cl.y + maxHeight * 0.08) % (CH + 120)) - 40;
        ctx.save();
        ctx.translate(cl.x, cy);
        ctx.scale(cl.scale, cl.scale);
        ctx.fillStyle = tProg > 0.55 ? 'rgba(244, 114, 182, 0.25)' : 'rgba(255, 251, 235, 0.78)';
        ctx.strokeStyle = tProg > 0.55 ? 'rgba(9, 13, 22, 0.5)' : 'rgba(9, 13, 22, 0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(-18, 4, 12, Math.PI * 0.5, Math.PI * 1.5);
        ctx.arc(-4, -5, 16, Math.PI * 0.9, Math.PI * 1.9);
        ctx.arc(14, -2, 13, Math.PI * 1.1, Math.PI * 0.15);
        ctx.arc(20, 6, 10, Math.PI * 1.5, Math.PI * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // Layer 3: Munich Skyline (Frauenkirche onion domes, Olympiaturm, glowing rooftops)
      ctx.save();
      const skyOff = Math.min(180, maxHeight * 0.1);
      const baseLine = CH + skyOff;
      const cityCol = lerpHex('#1e293b', '#0f172a', tProg);
      ctx.fillStyle = cityCol;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;

      // Base city block silhouette
      ctx.beginPath();
      ctx.rect(PLAY_L - 2, baseLine - 62, PLAY_R - PLAY_L + 4, 80);
      ctx.fill();

      // Gabled houses
      const roofs = [
        [PLAY_L + 8, 56, 86],
        [PLAY_L + 150, 68, 106],
        [PLAY_L + 228, 54, 92],
        [PLAY_L + 368, 72, 104],
      ];
      for (const [rx, rw, rh] of roofs) {
        ctx.fillStyle = cityCol;
        ctx.fillRect(rx, baseLine - rh, rw, rh);
        ctx.strokeRect(rx, baseLine - rh, rw, rh);
        // Tiny warm lit attic windows
        ctx.fillStyle = '#fde047';
        for (let wx = rx + 10; wx < rx + rw - 12; wx += 18) {
          for (let wy = baseLine - rh + 12; wy < baseLine - 48; wy += 18) {
            if (((wx + wy) % 3) !== 0) {
              ctx.fillRect(wx, wy, 7, 9);
            }
          }
        }
      }

      // Frauenkirche twin towers + onion domes
      ctx.fillStyle = cityCol;
      const fkX = PLAY_L + 72;
      for (const dx of [0, 32]) {
        ctx.fillRect(fkX + dx, baseLine - 156, 24, 98);
        ctx.strokeRect(fkX + dx, baseLine - 156, 24, 98);
        // Copper-tinted onion domes
        ctx.fillStyle = lerpHex('#0d9488', '#115e59', tProg);
        ctx.beginPath();
        ctx.arc(fkX + dx + 12, baseLine - 158, 13.5, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Finial tip
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(fkX + dx + 12, baseLine - 171);
        ctx.lineTo(fkX + dx + 12, baseLine - 179);
        ctx.stroke();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        ctx.fillStyle = cityCol;
      }

      // Olympiaturm
      const otX = PLAY_R - 118;
      ctx.fillStyle = '#334155';
      ctx.fillRect(otX, baseLine - 224, 9, 168);
      ctx.strokeRect(otX, baseLine - 224, 9, 168);
      // Needle spire
      ctx.beginPath();
      ctx.moveTo(otX + 4.5, baseLine - 224);
      ctx.lineTo(otX + 4.5, baseLine - 252);
      ctx.stroke();
      // Blinking red beacon
      ctx.fillStyle = Math.sin(animTime * 5) > 0 ? '#ef4444' : '#7f1d1d';
      ctx.beginPath();
      ctx.arc(otX + 4.5, baseLine - 252, 2.5, 0, Math.PI * 2);
      ctx.fill();
      // Observation pod
      ctx.fillStyle = '#475569';
      roundRectPath(ctx, otX - 17, baseLine - 190, 43, 19, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(otX - 12, baseLine - 183, 33, 5);
      ctx.restore();
    }

    function drawSideFacades() {
      const masonryShift = ((-cameraY) % 24 + 24) % 24;
      const winPeriod = 152;
      const winStart = Math.floor((cameraY - winPeriod) / winPeriod) * winPeriod;

      for (const isLeft of [true, false]) {
        const wallX = isLeft ? 0 : PLAY_R;

        // Warm stucco / brick base
        const wallGrad = ctx.createLinearGradient(wallX, 0, wallX + WALL_W, 0);
        wallGrad.addColorStop(0, isLeft ? '#9a3412' : '#7c2d12');
        wallGrad.addColorStop(0.5, '#b45309');
        wallGrad.addColorStop(1, isLeft ? '#c2410c' : '#9a3412');
        ctx.fillStyle = wallGrad;
        ctx.fillRect(wallX, 0, WALL_W, CH);

        // Brick course lines
        ctx.strokeStyle = 'rgba(69, 26, 3, 0.55)';
        ctx.lineWidth = 1.2;
        let rowIdx = Math.floor((-cameraY) / 24);
        for (let wy = masonryShift - 24; wy < CH + 24; wy += 24) {
          ctx.beginPath();
          ctx.moveTo(wallX, wy);
          ctx.lineTo(wallX + WALL_W, wy);
          ctx.stroke();
          const stagger = rowIdx % 2 === 0 ? 12 : 26;
          ctx.beginPath();
          ctx.moveTo(wallX + stagger, wy);
          ctx.lineTo(wallX + stagger, wy + 24);
          ctx.stroke();
          rowIdx++;
        }

        // Cream stone quoins along inner edge
        const quoinX = isLeft ? WALL_W - 10 : wallX;
        for (let qy = masonryShift - 24; qy < CH + 24; qy += 48) {
          ctx.fillStyle = '#fde68a';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.6;
          ctx.fillRect(quoinX, qy, 10, 22);
          ctx.strokeRect(quoinX, qy, 10, 22);
        }

        // Warm lit apartment windows, shutters & flower boxes
        ctx.save();
        ctx.beginPath();
        ctx.rect(wallX, 0, WALL_W, CH);
        ctx.clip();
        for (let worldY = winStart; worldY < cameraY + CH + winPeriod; worldY += winPeriod) {
          const sy = worldY - cameraY;
          const wx = isLeft ? 10 : wallX + 12;
          const ww = 20;
          const wh = 28;
          const lit = ((Math.abs(Math.round(worldY / winPeriod)) + (isLeft ? 0 : 1)) % 3) !== 2;

          // Wooden shutters
          ctx.fillStyle = '#15803d';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.4;
          ctx.fillRect(wx - 5, sy, 5, wh);
          ctx.strokeRect(wx - 5, sy, 5, wh);
          ctx.fillRect(wx + ww, sy, 5, wh);
          ctx.strokeRect(wx + ww, sy, 5, wh);

          // Window frame & glowing panes
          ctx.fillStyle = lit ? '#fde047' : '#1e293b';
          ctx.fillRect(wx, sy, ww, wh);
          if (lit) {
            ctx.fillStyle = '#fef9c3';
            ctx.fillRect(wx + 2, sy + 2, ww - 4, 8);
          }
          ctx.strokeStyle = '#fef3c7';
          ctx.lineWidth = 1.6;
          ctx.strokeRect(wx, sy, ww, wh);
          ctx.beginPath();
          ctx.moveTo(wx + ww / 2, sy); ctx.lineTo(wx + ww / 2, sy + wh);
          ctx.moveTo(wx, sy + wh * 0.48); ctx.lineTo(wx + ww, sy + wh * 0.48);
          ctx.stroke();

          // Tiny terracotta flower box + geraniums
          ctx.fillStyle = '#dc2626';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.4;
          ctx.fillRect(wx - 2, sy + wh + 1, ww + 4, 5.5);
          ctx.strokeRect(wx - 2, sy + wh + 1, ww + 4, 5.5);
          ctx.fillStyle = '#16a34a';
          ctx.beginPath();
          ctx.arc(wx + 4, sy + wh, 3.2, 0, Math.PI * 2);
          ctx.arc(wx + 11, sy + wh - 1, 3.4, 0, Math.PI * 2);
          ctx.arc(wx + 16, sy + wh, 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#f43f5e';
          ctx.beginPath();
          ctx.arc(wx + 5, sy + wh - 1, 1.8, 0, Math.PI * 2);
          ctx.arc(wx + 14, sy + wh - 1.5, 1.9, 0, Math.PI * 2);
          ctx.fill();
        }

        // Creeping ivy vine along inner facade edge
        const ivyX = isLeft ? WALL_W - 12 : wallX + 12;
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let iy = -10; iy < CH + 20; iy += 16) {
          const worldIY = iy + cameraY;
          const sway = Math.sin(worldIY * 0.045) * 4;
          if (iy === -10) ctx.moveTo(ivyX + sway, iy);
          else ctx.lineTo(ivyX + sway, iy);
        }
        ctx.stroke();
        for (let iy = ((-cameraY) % 34 + 34) % 34 - 34; iy < CH + 34; iy += 34) {
          const sway = Math.sin((iy + cameraY) * 0.045) * 4;
          ctx.fillStyle = '#22c55e';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(ivyX + sway + (isLeft ? -4 : 4), iy, 4.2, 2.6, isLeft ? -0.5 : 0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();

        // Bold ink inner border line
        ctx.fillStyle = INK;
        ctx.fillRect(isLeft ? PLAY_L - 3 : PLAY_R, 0, 3, CH);
      }
    }

    function drawRooftopLounge() {
      if (GOAL_Y > cameraY + CH + 180 || GOAL_Y < cameraY - 260) return;

      const deckW = PLAY_R - PLAY_L;
      const deckX = PLAY_L;

      ctx.save();
      // Warm glowing terrace aura
      const glow = ctx.createLinearGradient(0, GOAL_Y - 120, 0, GOAL_Y + 26);
      glow.addColorStop(0, 'rgba(250, 204, 21, 0)');
      glow.addColorStop(1, 'rgba(250, 204, 21, 0.24)');
      ctx.fillStyle = glow;
      ctx.fillRect(deckX, GOAL_Y - 120, deckW, 146);

      // Rooftop terrace timber deck
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.fillRect(deckX, GOAL_Y, deckW, 24);
      ctx.strokeRect(deckX, GOAL_Y, deckW, 24);
      // Plank highlights
      ctx.fillStyle = '#b45309';
      ctx.fillRect(deckX + 2, GOAL_Y + 2, deckW - 4, 6);

      // Back wrought-iron parapet railing
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(deckX, GOAL_Y - 26);
      ctx.lineTo(deckX + deckW, GOAL_Y - 26);
      ctx.stroke();
      ctx.lineWidth = 1.8;
      for (let rx = deckX + 20; rx < deckX + deckW; rx += 22) {
        ctx.beginPath();
        ctx.moveTo(rx, GOAL_Y - 26);
        ctx.lineTo(rx, GOAL_Y);
        ctx.stroke();
      }

      // Potted lounge palms on each corner
      for (const px of [deckX + 34, deckX + deckW - 34]) {
        ctx.fillStyle = '#c2410c';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        roundRectPath(ctx, px - 10, GOAL_Y - 16, 20, 16, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#16a34a';
        for (const a of [-0.9, -0.35, 0.35, 0.9]) {
          ctx.save();
          ctx.translate(px, GOAL_Y - 16);
          ctx.rotate(a);
          ctx.beginPath();
          ctx.ellipse(0, -13, 5, 13, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      // String light poles + warm festoon lights
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(deckX + 18, GOAL_Y);
      ctx.lineTo(deckX + 18, GOAL_Y - 94);
      ctx.moveTo(deckX + deckW - 18, GOAL_Y);
      ctx.lineTo(deckX + deckW - 18, GOAL_Y - 94);
      ctx.stroke();

      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(deckX + 18, GOAL_Y - 88);
      ctx.quadraticCurveTo(CW / 2, GOAL_Y - 62, deckX + deckW - 18, GOAL_Y - 88);
      ctx.stroke();

      for (let i = 0; i <= 8; i++) {
        const u = i / 8;
        const lx = lerp(deckX + 18, deckX + deckW - 18, u);
        const ly = (1 - u) * (1 - u) * (GOAL_Y - 88) + 2 * (1 - u) * u * (GOAL_Y - 62) + u * u * (GOAL_Y - 88);
        ctx.fillStyle = 'rgba(254, 240, 138, 0.38)';
        ctx.beginPath();
        ctx.arc(lx, ly + 4, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(lx, ly + 4, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Bistro cocktail table in center with two glowing glasses & candle
      const tx = CW / 2 - 22;
      ctx.fillStyle = INK;
      ctx.fillRect(tx - 2.5, GOAL_Y - 30, 5, 30);
      ctx.fillRect(tx - 14, GOAL_Y - 4, 28, 4);
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      roundRectPath(ctx, tx - 26, GOAL_Y - 34, 52, 9, 4);
      ctx.fill();
      ctx.stroke();
      // White tablecloth drape
      ctx.fillStyle = '#f1f5f9';
      ctx.beginPath();
      ctx.moveTo(tx - 24, GOAL_Y - 26);
      ctx.lineTo(tx - 20, GOAL_Y - 12);
      ctx.lineTo(tx + 20, GOAL_Y - 12);
      ctx.lineTo(tx + 24, GOAL_Y - 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Two glowing cocktail glasses
      for (const gx of [tx - 12, tx + 12]) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(gx, GOAL_Y - 34);
        ctx.lineTo(gx, GOAL_Y - 44);
        ctx.stroke();
        ctx.fillStyle = gx < tx ? '#f472b6' : '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(gx - 7, GOAL_Y - 52);
        ctx.lineTo(gx + 7, GOAL_Y - 52);
        ctx.lineTo(gx, GOAL_Y - 43);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Rim glint
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(gx - 3, GOAL_Y - 50, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
      // Small glowing candle between glasses
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(tx, GOAL_Y - 40 + Math.sin(animTime * 11) * 0.8, 2.8, 0, Math.PI * 2);
      ctx.fill();

      // Waving Partner waiting at the lounge!
      // (If playing Tobi / 'prollo', Anni waves; if playing Anni / 'mausi', Tobi waves!)
      const partnerIsAnni = !isPlayingAnni;
      drawPopCharacter(ctx, CW / 2 + 46, GOAL_Y - 26, -1, partnerIsAnni, {
        mode: 'wave',
        animTime,
        scale: 1.05,
      });

      // Sign ribbon on the front terrace fascia
      ctx.fillStyle = '#ec4899';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      roundRectPath(ctx, CW / 2 - 156, GOAL_Y + 2, 312, 20, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 13px Bangers, Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ROOFTOP-LOUNGE BLERIOTSTRASSE', CW / 2, GOAL_Y + 17);

      ctx.restore();
    }

    function drawPlatforms() {
      for (const pl of platforms) {
        if (pl.broken) continue;
        if (pl.y < cameraY - 60 || pl.y > cameraY + CH + 60) continue;

        ctx.save();
        if (pl.type === 'spring') {
          const pop = pl.springPop || 0;
          // Scalloped red/white French café awning
          ctx.fillStyle = '#dc2626';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.6;
          roundRectPath(ctx, pl.x, pl.y, pl.w, 16, 4);
          ctx.fill();
          ctx.stroke();
          // Cream stripes
          ctx.fillStyle = '#fef2f2';
          for (let sx = pl.x + 10; sx < pl.x + pl.w - 10; sx += 20) {
            ctx.fillRect(sx, pl.y + 1.5, 8, 13);
          }
          // Scalloped lower valance
          ctx.fillStyle = '#991b1b';
          for (let sx = pl.x + 7; sx < pl.x + pl.w - 3; sx += 14) {
            ctx.beginPath();
            ctx.arc(sx, pl.y + 16, 6, 0, Math.PI);
            ctx.fill();
            ctx.stroke();
          }
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.4;
          ctx.strokeRect(pl.x, pl.y, pl.w, 16);

          // Brass coil spring mounted on top
          const coilH = 9 + pop * 10;
          const cx = pl.x + pl.w / 2;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 4.6;
          ctx.beginPath();
          ctx.moveTo(cx - 10, pl.y);
          ctx.lineTo(cx + 10, pl.y - coilH * 0.35);
          ctx.lineTo(cx - 9, pl.y - coilH * 0.7);
          ctx.lineTo(cx + 9, pl.y - coilH);
          ctx.stroke();
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 2.2;
          ctx.stroke();
          // Yellow bounce cap
          ctx.fillStyle = '#fde047';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.2;
          roundRectPath(ctx, cx - 15, pl.y - coilH - 6, 30, 6.5, 3);
          ctx.fill();
          ctx.stroke();
        } else if (pl.type === 'moving') {
          // Faint vertical cables rising off-screen
          ctx.strokeStyle = 'rgba(226, 232, 240, 0.38)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(pl.x + 10, pl.y - 4);
          ctx.lineTo(pl.x + 10, Math.max(cameraY - 20, pl.y - 160));
          ctx.moveTo(pl.x + pl.w - 10, pl.y - 4);
          ctx.lineTo(pl.x + pl.w - 10, Math.max(cameraY - 20, pl.y - 160));
          ctx.stroke();

          // Sky-blue window-cleaner gondola
          ctx.fillStyle = '#0284c7';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.6;
          roundRectPath(ctx, pl.x, pl.y, pl.w, 16, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#bae6fd';
          ctx.fillRect(pl.x + 4, pl.y + 2, pl.w - 8, 4.5);
          // Caution chevron dots
          ctx.fillStyle = '#facc15';
          for (let dx = pl.x + 10; dx < pl.x + pl.w - 10; dx += 16) {
            ctx.fillRect(dx, pl.y + 9, 6, 4);
          }
          // Upper safety rail
          ctx.strokeStyle = INK;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(pl.x + 6, pl.y - 6);
          ctx.lineTo(pl.x + pl.w - 6, pl.y - 6);
          ctx.moveTo(pl.x + 10, pl.y);
          ctx.lineTo(pl.x + 10, pl.y - 6);
          ctx.moveTo(pl.x + pl.w - 10, pl.y);
          ctx.lineTo(pl.x + pl.w - 10, pl.y - 6);
          ctx.stroke();
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(pl.x + 6, pl.y - 6);
          ctx.lineTo(pl.x + pl.w - 6, pl.y - 6);
          ctx.stroke();
        } else if (pl.type === 'fragile') {
          // Cracked timber crate plank
          ctx.fillStyle = '#b45309';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.5;
          roundRectPath(ctx, pl.x, pl.y, pl.w, 14, 3);
          ctx.fill();
          ctx.stroke();
          // Wood grain streaks
          ctx.strokeStyle = '#92400e';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(pl.x + 6, pl.y + 5);
          ctx.lineTo(pl.x + pl.w - 8, pl.y + 5);
          ctx.moveTo(pl.x + 12, pl.y + 10);
          ctx.lineTo(pl.x + pl.w - 14, pl.y + 10);
          ctx.stroke();
          // Nail heads
          ctx.fillStyle = '#451a03';
          ctx.beginPath();
          ctx.arc(pl.x + 7, pl.y + 7, 1.8, 0, Math.PI * 2);
          ctx.arc(pl.x + pl.w - 7, pl.y + 7, 1.8, 0, Math.PI * 2);
          ctx.fill();
          // Jagged crack line down the center
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.1;
          ctx.beginPath();
          ctx.moveTo(pl.x + pl.w * 0.44, pl.y);
          ctx.lineTo(pl.x + pl.w * 0.51, pl.y + 6);
          ctx.lineTo(pl.x + pl.w * 0.46, pl.y + 9);
          ctx.lineTo(pl.x + pl.w * 0.56, pl.y + 14);
          ctx.stroke();
        } else {
          // Munich wrought-iron balcony with geranium flower boxes
          // Under-slab brackets
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(pl.x + 10, pl.y + 14); ctx.lineTo(pl.x + 18, pl.y + 22);
          ctx.moveTo(pl.x + pl.w - 10, pl.y + 14); ctx.lineTo(pl.x + pl.w - 18, pl.y + 22);
          ctx.stroke();

          // Slab
          ctx.fillStyle = '#15803d';
          roundRectPath(ctx, pl.x, pl.y, pl.w, 14, 4);
          ctx.fill();
          ctx.stroke();
          // Top moss/sunlit edge
          ctx.fillStyle = '#4ade80';
          ctx.fillRect(pl.x + 3, pl.y + 2, pl.w - 6, 4);
          // Wrought-iron railing pickets underneath
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.6;
          for (let rx = pl.x + 10; rx < pl.x + pl.w - 8; rx += 12) {
            ctx.beginPath();
            ctx.moveTo(rx, pl.y + 14);
            ctx.lineTo(rx, pl.y + 20);
            ctx.stroke();
          }
          // Terracotta geranium boxes on left & right corners
          for (const bx of [pl.x + 6, pl.x + pl.w - 22]) {
            ctx.fillStyle = '#c2410c';
            ctx.strokeStyle = INK;
            ctx.lineWidth = 1.4;
            ctx.fillRect(bx, pl.y - 4, 16, 6);
            ctx.strokeRect(bx, pl.y - 4, 16, 6);
            ctx.fillStyle = '#22c55e';
            ctx.beginPath();
            ctx.arc(bx + 4, pl.y - 5, 3, 0, Math.PI * 2);
            ctx.arc(bx + 11, pl.y - 5.5, 3.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#f43f5e';
            ctx.beginPath();
            ctx.arc(bx + 5, pl.y - 6, 2.2, 0, Math.PI * 2);
            ctx.arc(bx + 12, pl.y - 6.5, 2.1, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }

    function drawAltitudeBar() {
      const barW = 14;
      const barH = CH - 98;
      const barX = CW - WALL_W / 2 - barW / 2;
      const barY = 50;
      const prog = clamp(maxHeight / GOAL_ALTITUDE, 0, 1);

      ctx.save();
      // Backdrop pill behind meter labels
      ctx.fillStyle = 'rgba(9, 13, 22, 0.72)';
      roundRectPath(ctx, barX - 8, barY - 26, barW + 16, barH + 50, 12);
      ctx.fill();

      // Track
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      roundRectPath(ctx, barX, barY, barW, barH, 7);
      ctx.fill();
      ctx.stroke();

      // Progress fill
      if (prog > 0) {
        const fillH = Math.max(8, barH * prog);
        const fillG = ctx.createLinearGradient(0, barY + barH, 0, barY);
        fillG.addColorStop(0, '#f59e0b');
        fillG.addColorStop(0.55, '#f472b6');
        fillG.addColorStop(1, '#4ade80');
        ctx.fillStyle = fillG;
        roundRectPath(ctx, barX + 2, barY + barH - fillH + 2, barW - 4, fillH - 4, 5);
        ctx.fill();
      }

      // Tick marks (500m, 1000m)
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1.4;
      for (const m of [500, 1000]) {
        const ty = barY + barH * (1 - m / GOAL_ALTITUDE);
        ctx.beginPath();
        ctx.moveTo(barX + 1, ty);
        ctx.lineTo(barX + barW - 1, ty);
        ctx.stroke();
      }

      // Top rooftop icon (tiny striped awning triangle)
      ctx.fillStyle = '#ec4899';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(barX + barW / 2, barY - 20);
      ctx.lineTo(barX - 3, barY - 10);
      ctx.lineTo(barX + barW + 3, barY - 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Labels: 1500m top / 0m bottom
      ctx.fillStyle = '#fef08a';
      ctx.font = '800 8.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('1500m', barX + barW / 2, barY - 2);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText('0m', barX + barW / 2, barY + barH + 14);

      // Climber marker dot
      const dotY = barY + barH * (1 - prog);
      ctx.fillStyle = jetpackTimer > 0 ? '#fde047' : isPlayingAnni ? '#f472b6' : '#facc15';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(barX + barW / 2, dotY, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(barX + barW / 2 - 1.5, dotY - 1.5, 1.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    function loop(now) {
      if (destroyed) return;
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      animTime += dt;

      // Drift clouds continuously
      for (const cl of clouds) {
        cl.x += cl.speed * dt;
        if (cl.x > PLAY_R + 60) cl.x = PLAY_L - 60;
      }

      if (!finished && !readyOverlay?.isWaiting()) {
        const moveDir =
          (keys.has('d') || keys.has('arrowright') ? 1 : 0) -
          (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
        if (moveDir !== 0) {
          player.vx = moveDir * 338;
          player.facing = moveDir;
          mouseTargetX = null;
        } else if (mouseTargetX !== null) {
          const diff = mouseTargetX - player.x;
          player.vx = clamp(diff * 6.5, -338, 338);
          if (Math.abs(diff) > 6) player.facing = Math.sign(diff);
        } else {
          player.vx *= Math.pow(0.04, dt);
        }

        const prevY = player.y;
        player.x += player.vx * dt;
        // Horizontal screen wrap inside playable facade opening
        if (player.x < PLAY_L - 18) player.x = PLAY_R + 18;
        if (player.x > PLAY_R + 18) player.x = PLAY_L - 18;

        // Recover squash & stretch smoothly
        player.squashX = lerp(player.squashX, 1, Math.min(1, dt * 10));
        player.squashY = lerp(player.squashY, 1, Math.min(1, dt * 10));

        if (jetpackTimer > 0) {
          jetpackTimer = Math.max(0, jetpackTimer - dt);
          player.vy = -780;
          player.y += player.vy * dt;
          if (animTime - lastBubbleT > 0.03) {
            lastBubbleT = animTime;
            spawnParticles(player.x - player.facing * 12, player.y + 18, 2, {
              colors: jetpackKind === 'heartSpring' ? ['#f472b6', '#fbcfe8', '#fde047'] : ['#fef08a', '#facc15', '#ffffff'],
              speedMin: 20,
              speedMax: 75,
              sizeMin: 3,
              sizeMax: 6.5,
              life: 0.55,
              gravity: -40,
              dir: Math.PI * 0.5,
              spread: 0.9,
              shape: jetpackKind === 'heartSpring' ? 'heart' : 'bubble',
            });
          }
          if (player.y <= jetpackTargetY || jetpackTimer <= 0) {
            jetpackTimer = 0;
            player.vy = -480;
          }
        } else {
          player.vy += 1080 * dt;
          player.y += player.vy * dt;
        }

        if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);

        // Moving platforms & spring bounce decay
        for (const pl of platforms) {
          if (pl.type === 'moving') {
            pl.x += pl.vx * dt;
            if (pl.x < PLAY_L + 6) {
              pl.x = PLAY_L + 6;
              pl.vx = Math.abs(pl.vx);
            } else if (pl.x + pl.w > PLAY_R - 6) {
              pl.x = PLAY_R - 6 - pl.w;
              pl.vx = -Math.abs(pl.vx);
            }
          }
          if (pl.springPop > 0) pl.springPop = Math.max(0, pl.springPop - dt * 3.5);
        }

        // Landing check (only when falling and not jetpack boosting)
        if (player.vy > 0 && jetpackTimer <= 0) {
          for (const pl of platforms) {
            if (pl.broken) continue;
            if (
              player.x > pl.x - 14 &&
              player.x < pl.x + pl.w + 14 &&
              prevY + 20 <= pl.y + 8 &&
              player.y + 20 >= pl.y - 4
            ) {
              if (pl.type === 'fragile') {
                pl.broken = true;
                player.vy = -520;
                player.squashX = 1.2;
                player.squashY = 0.84;
                spawnParticles(pl.x + pl.w / 2, pl.y + 6, 8, {
                  colors: ['#b45309', '#78350f', '#fde68a'],
                  speedMin: 55,
                  speedMax: 155,
                  sizeMin: 3,
                  sizeMax: 6,
                  life: 0.55,
                  gravity: 420,
                  shape: 'rect',
                });
                sound?.tone?.(210, 0.06, 'sawtooth', 0.05);
              } else if (pl.type === 'spring') {
                player.vy = -900;
                pl.springPop = 1;
                player.squashX = 0.78;
                player.squashY = 1.28;
                spawnParticles(pl.x + pl.w / 2, pl.y - 8, 12, {
                  colors: ['#fde047', '#fb923c', '#ffffff'],
                  speedMin: 60,
                  speedMax: 170,
                  life: 0.45,
                  gravity: 160,
                });
                sound?.shinySparkle?.();
              } else {
                player.vy = -610;
                player.squashX = 1.18;
                player.squashY = 0.86;
                spawnParticles(player.x, pl.y, 5, {
                  colors: pl.type === 'moving' ? ['#bae6fd', '#38bdf8'] : ['#bbf7d0', '#fef08a'],
                  speedMin: 30,
                  speedMax: 90,
                  life: 0.35,
                  gravity: 120,
                });
                sound?.tone?.(420, 0.05, 'triangle', 0.06);
              }
              break;
            }
          }
        }

        // Powerups (Champagner-Jetpack / Herz-Feder = +280 m invulnerable launch!)
        for (const pu of powerups) {
          if (!pu.taken && Math.hypot(player.x - pu.x, player.y - pu.y) < 32) {
            pu.taken = true;
            jetpackKind = pu.kind;
            jetpackTargetY = Math.max(GOAL_Y - 12, player.y - BOOST_PX);
            jetpackTimer = 0.72;
            player.vy = -780;
            player.squashX = 0.82;
            player.squashY = 1.24;
            shakeTimer = 0.18;
            spawnParticles(pu.x, pu.y, 16, {
              colors: pu.kind === 'heartSpring' ? ['#ec4899', '#fbcfe8', '#fde047'] : ['#fde047', '#facc15', '#ffffff'],
              speedMin: 70,
              speedMax: 210,
              sizeMin: 3.5,
              sizeMax: 6.5,
              life: 0.6,
              gravity: 100,
              shape: pu.kind === 'heartSpring' ? 'heart' : 'bubble',
            });
            sound?.shinySparkle?.();
          }
        }

        // Collectible roses
        for (const col of collectibles) {
          if (!col.taken && Math.hypot(player.x - col.x, player.y - col.y) < 30) {
            col.taken = true;
            roses++;
            spawnParticles(col.x, col.y, 10, {
              colors: ['#f43f5e', '#fb7185', '#fef08a'],
              speedMin: 40,
              speedMax: 130,
              life: 0.48,
              gravity: 110,
            });
            sound?.cashRegister?.();
          }
        }

        // Thrown roses
        for (const s of shots) {
          s.y += s.vy * dt;
          s.rot += dt * 7;
          for (const pig of pigeons) {
            if (pig.alive && Math.hypot(s.x - pig.x, s.y - pig.y) < 30) {
              pig.alive = false;
              s.alive = false;
              roses++;
              spawnParticles(pig.x, pig.y, 12, {
                colors: ['#cbd5e1', '#94a3b8', '#fb7185', '#fef08a'],
                speedMin: 55,
                speedMax: 165,
                life: 0.5,
                gravity: 180,
              });
              sound?.tone?.(580, 0.07, 'square', 0.06);
            }
          }
        }
        shots = shots.filter((s) => s.alive && s.y > cameraY - 40);

        // City pigeons
        for (const pig of pigeons) {
          if (!pig.alive) continue;
          pig.x += pig.vx * dt;
          if (pig.x < PLAY_L + 26) {
            pig.x = PLAY_L + 26;
            pig.vx = Math.abs(pig.vx);
          } else if (pig.x > PLAY_R - 26) {
            pig.x = PLAY_R - 26;
            pig.vx = -Math.abs(pig.vx);
          }
          if (Math.hypot(player.x - pig.x, player.y - pig.y) < 25) {
            if (jetpackTimer > 0) {
              // Invulnerable while boosting: scatter pigeon away with bonus feathers!
              pig.alive = false;
              spawnParticles(pig.x, pig.y, 10, {
                colors: ['#cbd5e1', '#fde047', '#06b6d4'],
                speedMin: 60,
                speedMax: 160,
                life: 0.5,
                gravity: 150,
              });
              sound?.tone?.(620, 0.05, 'triangle', 0.05);
            } else if (player.vy < 0) {
              player.vy = 260;
              shakeTimer = 0.14;
              spawnParticles(player.x, player.y - 10, 8, {
                colors: ['#cbd5e1', '#fca5a5', '#fef08a'],
                speedMin: 40,
                speedMax: 120,
                life: 0.4,
                gravity: 180,
              });
              sound?.bump?.();
            }
          }
        }

        // Scroll camera upward
        if (player.y < cameraY + CH * 0.44) {
          cameraY = player.y - CH * 0.44;
        }
        maxHeight = Math.max(maxHeight, Math.round((CH - 90 - player.y) * ALT_SCALE));
        syncBadges();

        if (maxHeight >= GOAL_ALTITUDE) {
          finish(true, `Bleriotstr. 45 (Kuschelheim) erreicht (${GOAL_ALTITUDE} m, ${roses} 🌹)!`);
        } else if (player.y - cameraY > CH + 64) {
          finish(false, `Bei ${maxHeight} m abgestürzt – knapp an der Dachterrasse vorbei!`);
        }
      }

      // Update particles
      for (const pt of particles) {
        pt.vy += pt.gravity * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
      }
      particles = particles.filter((pt) => pt.life > 0);

      // ===== RENDER =====
      const tProg = clamp(maxHeight / GOAL_ALTITUDE, 0, 1);

      ctx.save();
      if (shakeTimer > 0) {
        const amp = shakeTimer * 18;
        ctx.translate((Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp);
      }

      drawBackground(tProg);

      // World-space entities
      ctx.save();
      ctx.translate(0, -cameraY);

      drawRooftopLounge();
      drawPlatforms();

      // Powerups
      for (const pu of powerups) {
        if (!pu.taken && pu.y > cameraY - 40 && pu.y < cameraY + CH + 40) {
          drawJetpackPowerup(ctx, pu.x, pu.y, pu.kind, animTime);
        }
      }

      // Pop-Art Vector Roses
      for (const col of collectibles) {
        if (!col.taken && col.y > cameraY - 36 && col.y < cameraY + CH + 36) {
          const bob = Math.sin(animTime * 4 + col.phase) * 3;
          drawPopRose(ctx, col.x, col.y + bob, 1, Math.sin(animTime * 2.6 + col.phase) * 0.14);
        }
      }

      // Animated City Pigeons
      for (const pig of pigeons) {
        if (pig.alive && pig.y > cameraY - 40 && pig.y < cameraY + CH + 40) {
          drawPigeon(ctx, pig.x, pig.y, pig.vx, animTime, pig.phase);
        }
      }

      // Thrown Roses
      for (const s of shots) {
        drawPopRose(ctx, s.x, s.y, 0.85, s.rot);
      }

      // Particles
      for (const pt of particles) {
        const alpha = clamp(pt.life / pt.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        if (pt.shape === 'rect') {
          ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size * 0.7);
          ctx.strokeStyle = INK;
          ctx.lineWidth = 0.8;
          ctx.strokeRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size * 0.7);
        } else if (pt.shape === 'heart') {
          const r = pt.size * 0.75;
          ctx.beginPath();
          ctx.moveTo(pt.x, pt.y + r * 0.8);
          ctx.bezierCurveTo(pt.x - r * 1.4, pt.y - r * 0.2, pt.x - r * 1.2, pt.y - r * 1.4, pt.x, pt.y - r * 0.4);
          ctx.bezierCurveTo(pt.x + r * 1.2, pt.y - r * 1.4, pt.x + r * 1.4, pt.y - r * 0.2, pt.x, pt.y + r * 0.8);
          ctx.fill();
        } else if (pt.shape === 'bubble') {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(pt.x - pt.size * 0.3, pt.y - pt.size * 0.3, pt.size * 0.28, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Detailed Pop-Art Climber
      const charMode = jetpackTimer > 0 ? 'boost' : player.vy < 0 ? 'jump' : 'fall';
      drawPopCharacter(ctx, player.x, player.y, player.facing, isPlayingAnni, {
        mode: charMode,
        animTime,
        scale: 1,
        squashX: player.squashX,
        squashY: player.squashY,
        jetpackKind,
      });

      ctx.restore();

      // Foreground masonry side walls & Altitude progress bar
      drawSideFacades();
      drawAltitudeBar();

      ctx.restore();

      // NOTE: No duplicate canvas-drawn result box when `finished === true` — ONLY showCenteredResultOverlay renders!

      rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);

    function cleanup() {
      if (cleanedUp) return;
      cleanedUp = true;
      readyOverlay?.destroy();
      resultOverlay?.destroy();
      resultOverlay = null;
      shell?.destroy();
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
    }

    window.__PLF_DOODLE_STATE__ = () => ({
      finished,
      maxHeight,
      roses,
      readyWaiting: Boolean(readyOverlay?.isWaiting()),
      hasExitBtn: Boolean(container.querySelector('#dj-exit-btn')),
      boostActive: jetpackTimer > 0,
      forceFinish: (w = true) => finish(w, w ? 'Test-Sieg auf der Dachterrasse!' : 'Test-Absturz!'),
    });

    return cleanup;
  }

  return () => {
    destroyed = true;
    closeBrief?.();
    innerCleanup?.();
  };
}
