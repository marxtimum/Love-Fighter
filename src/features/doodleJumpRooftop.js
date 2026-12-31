// Project Love Fighter v4.0 – Balkon-Kletter-Sprint 2.0 (HiDPI Pop-Art 30s Time-Attack)
// Wide 820x500 Retina/HiDPI canvas, warm Honey-Dusk Munich Altbau courtyard & skyline,
// 30-second vertical time-attack with 7 custom vector collectibles + rare hidden Pokéball.

import { mountComicStageShell } from '../ui/comicStageShell.js';
import { mountReadyOverlay } from '../ui/readyOverlay.js';
import { showCenteredResultOverlay } from '../ui/centeredResultOverlay.js';
import {
  shouldSpawnRarePokeball,
  pickRarePokeballKind,
  getRarePokeballLabel,
  drawPopArtPokeballPickup,
} from './rarePokeballHelper.js';

const CW = 820;
const CH = 500;
const WALL_W = 64;
const PLAY_L = WALL_W + 10;
const PLAY_R = CW - WALL_W - 10;
const ALT_SCALE = 0.65;
const TIME_LIMIT_SEC = 30.0;
const WIN_ALTITUDE_M = 320;
const WIN_SCORE = 700;
const BOOST_METERS = 260;
const BOOST_PX = BOOST_METERS / ALT_SCALE;
const INK = '#090d16';

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function rr(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

const ITEM_SPECS = {
  rose: { label: 'Rote Rose', points: 70, bonusSec: 0, color: '#fb7185' },
  letter: { label: 'Liebesbrief', points: 110, bonusSec: 0, color: '#f472b6' },
  breze: { label: 'Goldene Breze', points: 85, bonusSec: 2.0, color: '#f59e0b' },
  vinyl: { label: 'Bahnwärter-Vinyl', points: 140, bonusSec: 0, color: '#38bdf8' },
  pasteis: { label: 'Pastéis de Nata', points: 120, bonusSec: 0, color: '#facc15' },
};
const ITEM_KEYS = Object.keys(ITEM_SPECS);

function drawCollectibleVector(ctx, item, sy, animTime) {
  const bob = Math.sin(animTime * 5.2 + item.phase) * 3.2;
  const x = item.x;
  const y = sy + bob;

  if (item.kind === 'pokeball') {
    drawPopArtPokeballPickup(ctx, x, y, 14, item.pokeballKind || 'pokeball', animTime);
    return;
  }

  ctx.save();
  ctx.translate(x, y);

  // Soft golden Pop-Art aura
  const spec = ITEM_SPECS[item.kind] || ITEM_SPECS.rose;
  ctx.fillStyle = 'rgba(254, 240, 138, 0.28)';
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;

  if (item.kind === 'rose') {
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 3);
    ctx.quadraticCurveTo(-2, 10, 0, 15);
    ctx.stroke();
    ctx.fillStyle = '#22c55e';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(-5, 9, 4.5, 2.3, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.arc(-3.5, -3, 5, 0, Math.PI * 2);
    ctx.arc(3.5, -3, 5, 0, Math.PI * 2);
    ctx.arc(0, -6.5, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fda4af';
    ctx.beginPath();
    ctx.arc(-1.5, -5, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.kind === 'letter') {
    // Crisp love envelope with crimson heart wax seal
    rr(ctx, -13, -9, 26, 18, 3.5);
    ctx.fillStyle = '#fff1f2';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-12, -8);
    ctx.lineTo(0, 2);
    ctx.lineTo(12, -8);
    ctx.stroke();
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.arc(0, 2, 4.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (item.kind === 'breze') {
    // Bavarian pretzel (+2s time bonus!)
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.arc(-5, -2, 6.5, 0, Math.PI * 2);
    ctx.arc(5, -2, 6.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 3.4;
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    for (const [sx, sy2] of [[-7, -6], [6, -6], [0, 3]]) {
      ctx.fillRect(sx - 1, sy2 - 1, 2.2, 2.2);
    }
  } else if (item.kind === 'vinyl') {
    // Glossy vinyl record with neon label
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 8.8, 0.3, 2.3);
    ctx.stroke();
    ctx.fillStyle = '#ec4899';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(0, 0, 1.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.kind === 'pasteis') {
    // Golden fluted Pastéis de Nata tart
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.moveTo(-11, -1);
    ctx.lineTo(11, -1);
    ctx.lineTo(8, 8);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.ellipse(0, -2, 10.5, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.ellipse(-2, -2.5, 3.6, 1.8, 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = spec.color;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawPowerupVector(ctx, pw, sy, animTime) {
  const bob = Math.sin(animTime * 6 + pw.x * 0.04) * 3;
  ctx.save();
  ctx.translate(pw.x, sy + bob);

  const isRocket = pw.kind === 'jetpack' || pw.kind === 'espresso';
  ctx.fillStyle = isRocket ? 'rgba(250, 204, 21, 0.3)' : 'rgba(244, 114, 182, 0.3)';
  ctx.beginPath();
  ctx.arc(0, 0, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = isRocket ? '#fde047' : '#f472b6';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(0, 0, 17, animTime * 1.6, animTime * 1.6 + Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;

  if (pw.kind === 'espresso') {
    // Steaming Chrome Espresso Rocket Cup
    rr(ctx, -9, -6, 18, 14, 4);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-7, -4, 14, 4);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(9, 1, 4.5, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(-6, 8);
    ctx.lineTo(0, 17);
    ctx.lineTo(6, 8);
    ctx.closePath();
    ctx.fill();
  } else if (pw.kind === 'jetpack') {
    // Twin golden Champagne Jetpack
    rr(ctx, -9, -8, 18, 16, 5);
    ctx.fillStyle = '#facc15';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(-8, -2, 16, 5);
    rr(ctx, -4, -14, 8, 7, 2);
    ctx.fillStyle = '#fef08a';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(-8, 8);
    ctx.lineTo(-5, 16);
    ctx.lineTo(-2, 8);
    ctx.moveTo(2, 8);
    ctx.lineTo(5, 16);
    ctx.lineTo(8, 8);
    ctx.fill();
  } else {
    // Herz-Sprungfeder
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-8, 12);
    ctx.lineTo(8, 9);
    ctx.lineTo(-7, 6);
    ctx.lineTo(7, 3);
    ctx.stroke();
    ctx.fillStyle = '#ec4899';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 5);
    ctx.bezierCurveTo(-14, -2, -13, -13, 0, -6);
    ctx.bezierCurveTo(13, -13, 14, -2, 0, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawPigeonVector(ctx, x, y, vx, animTime, phase = 0) {
  const dir = vx >= 0 ? 1 : -1;
  const flap = Math.sin(animTime * 15 + phase);
  ctx.save();
  ctx.translate(x, y + Math.sin(animTime * 6 + phase) * 2);
  ctx.scale(dir, 1);

  ctx.fillStyle = '#94a3b8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, 1, 13, 8, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#14b8a6';
  ctx.beginPath();
  ctx.arc(9.5, -5, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.moveTo(15, -6);
  ctx.lineTo(22, -4);
  ctx.lineTo(15, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(11.5, -6.2, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(12, -6.2, 1, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.rotate(0.2 - flap * 0.65);
  ctx.fillStyle = '#64748b';
  ctx.beginPath();
  ctx.moveTo(3, 0);
  ctx.quadraticCurveTo(-6, -15, -17, -9);
  ctx.quadraticCurveTo(-11, 2, 1, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function drawClimberHero(ctx, x, y, facing, isAnni, mode, animTime, squashX, squashY) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing * squashX, squashY);

  if (mode === 'boost') {
    const flick = Math.sin(animTime * 42) * 5;
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(-16, 8);
    ctx.lineTo(-11, 34 + flick);
    ctx.lineTo(-5, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(-14, 8);
    ctx.lineTo(-11, 23 + flick * 0.6);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    rr(ctx, -17, -12, 10, 20, 4);
    ctx.fillStyle = '#facc15';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  const isUp = mode === 'jump' || mode === 'boost';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.3;

  // Legs
  for (const [lx, rot] of [[-5, isUp ? -0.32 : 0.24], [5, isUp ? 0.28 : -0.2]]) {
    ctx.save();
    ctx.translate(lx, 7);
    ctx.rotate(rot);
    rr(ctx, -4, 0, 8, 14, 3.5);
    ctx.fillStyle = isAnni ? '#64748b' : '#1d4ed8';
    ctx.fill();
    ctx.stroke();
    rr(ctx, -4.5, 11.5, 11.5, 5.5, 2.5);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Shoulder-length chestnut hair back layer for Anni
  if (isAnni) {
    ctx.fillStyle = '#5c3317';
    ctx.beginPath();
    ctx.moveTo(-10, -21);
    ctx.quadraticCurveTo(-15, -11, -11, -4);
    ctx.lineTo(8, -4);
    ctx.quadraticCurveTo(12, -12, 8, -21);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Torso
  rr(ctx, -9, -12, 18, 20, 5);
  ctx.fillStyle = isAnni ? '#f43f5e' : '#f59e0b';
  ctx.fill();
  ctx.stroke();

  // Front stripe / jacket detail
  ctx.fillStyle = isAnni ? '#fda4af' : '#fef08a';
  ctx.fillRect(-3, -10, 6, 16);

  // Raised climbing arm
  ctx.save();
  ctx.translate(8, -8);
  ctx.rotate(isUp ? -2.2 : -0.7);
  rr(ctx, -3, 0, 6, 13, 3);
  ctx.fillStyle = '#f5cba7';
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Head
  ctx.fillStyle = '#f5cba7';
  ctx.beginPath();
  ctx.arc(0, -21, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair / Cap
  if (isAnni) {
    ctx.fillStyle = '#6b3a19';
    ctx.beginPath();
    ctx.arc(-1, -23, 9.8, Math.PI * 0.92, Math.PI * 2.1);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(0, -23.5, 9.8, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(2, -25, 11, 3.2);
    ctx.strokeRect(2, -25, 11, 3.2);
  }

  // Expressive eyes
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(3.8, -21, 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(4.3, -21.6, 0.7, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function launchDoodleJumpRooftop(container, options, deps, onFinish) {
  const { showBriefing, sound } = deps || {};
  let destroyed = false;
  let innerCleanup = null;

  const startInner = () => {
    if (!destroyed) innerCleanup = startGame();
  };

  const closeBrief =
    typeof showBriefing === 'function'
      ? showBriefing(
          container,
          {
            title: '🪜 Balkon-Kletter-Sprint',
            subtitle: '30-Sekunden-Time-Attack im Pop-Art-Abendlicht an der Bleriotstr. 45!',
            icon: '🪜',
            goal: `Klettere in <strong>30 Sekunden</strong> so hoch wie möglich über Balkone, Café-Markisen und Aufzuggondeln! Sammle <strong>Rosen, Liebesbriefe, Vinyl, Pastéis, Goldene Brezen (+2s Zeit!)</strong> sowie <strong>Espresso- &amp; Champagner-Raketen</strong>!`,
            controls: [
              '<strong>A / D</strong> oder <strong>◀ / ▶</strong> (oder Maus): Links / rechts lenken',
              '<strong>LEERTASTE / Klick:</strong> Rose nach oben werfen (verscheucht Tauben)',
              '<strong>ESC:</strong> Abbrechen',
            ],
            risk: `Erreiche mindestens <strong>${WIN_ALTITUDE_M} m Höhe</strong> oder <strong>${WIN_SCORE} Punkte</strong> für <strong>+2 Kraft, ❤️ &amp; Schepperlinge-Buff</strong>!`,
            accentColor: '#f59e0b',
          },
          startInner
        )
      : (startInner(), () => {});

  function startGame() {
    const isPlayingAnni = options?.playerId === 'mausi';
    const hasHostAbort = Boolean(container.closest?.('.modal-card')?.querySelector?.('.minigame-abort-bar'));

    let finished = false;
    let exitDispatched = false;
    let finishPayload = null;
    let resultOverlay = null;
    let readyOverlay = null;
    let cleanedUp = false;
    let rafId = 0;
    let lastT = performance.now();
    let animTime = 0;

    let timeLeft = TIME_LIMIT_SEC;
    let score = 0;
    let itemsCollected = 0;
    let roses = 0;
    let gotPokeball = null;
    let safetyBounces = 0;

    const keys = new Set();
    let mouseTargetX = null;

    const player = {
      x: CW / 2,
      y: CH - 84,
      vx: 0,
      vy: -620,
      facing: 1,
      squashX: 1,
      squashY: 1,
      label: isPlayingAnni ? 'Anni' : 'Tobi',
    };

    let cameraY = 0;
    let maxHeight = 0;
    let jetpackTimer = 0;
    let jetpackKind = 'jetpack';
    let shakeTimer = 0;

    const platforms = [];
    const collectibles = [];
    const powerups = [];
    const pigeons = [];
    const shots = [];
    const particles = [];
    const floatingTexts = [];

    const wantPokeball = shouldSpawnRarePokeball(0.24);
    const pokeballKind = pickRarePokeballKind(0.3);
    let pokeballSpawned = false;

    // Seed wide safe starting balcony
    platforms.push({
      x: CW / 2 - 80,
      y: CH - 38,
      w: 160,
      type: 'solid',
      broken: false,
      vx: 0,
      springPop: 0,
    });

    let highestSeededY = CH - 38;

    function seedPlatformsUpTo(targetY) {
      while (highestSeededY > targetY) {
        const stepY = 54 + Math.random() * 28;
        highestSeededY -= stepY;
        const altitudeEst = Math.max(0, (CH - 84 - highestSeededY) * ALT_SCALE);
        const w = clamp(122 - altitudeEst * 0.015 + (Math.random() - 0.5) * 20, 82, 134);
        const x = PLAY_L + 10 + Math.random() * (PLAY_R - PLAY_L - w - 20);

        const roll = Math.random();
        let type = 'solid';
        if (roll < 0.22) type = 'awning'; // bouncy café awning!
        else if (roll < 0.42) type = 'moving';
        else if (roll < 0.54 && altitudeEst > 120) type = 'fragile';

        const plat = {
          x,
          y: highestSeededY,
          w,
          type,
          broken: false,
          vx: type === 'moving' ? (Math.random() < 0.5 ? -1 : 1) * (88 + Math.random() * 55) : 0,
          springPop: 0,
        };
        platforms.push(plat);

        // Rich collectible density for 30s time-attack fun!
        if (type !== 'fragile') {
          if (wantPokeball && !pokeballSpawned && altitudeEst >= 220) {
            pokeballSpawned = true;
            collectibles.push({
              x: x + w * 0.5,
              y: highestSeededY - 26,
              kind: 'pokeball',
              pokeballKind,
              taken: false,
              phase: Math.random() * 6.28,
            });
          } else if (Math.random() < 0.62) {
            const kind = ITEM_KEYS[Math.floor(Math.random() * ITEM_KEYS.length)];
            collectibles.push({
              x: x + w * (0.25 + Math.random() * 0.5),
              y: highestSeededY - 24,
              kind,
              taken: false,
              phase: Math.random() * 6.28,
            });
          } else if (Math.random() < 0.17) {
            const pRoll = Math.random();
            powerups.push({
              x: x + w * 0.5,
              y: highestSeededY - 24,
              kind: pRoll < 0.38 ? 'espresso' : pRoll < 0.72 ? 'jetpack' : 'heartSpring',
              taken: false,
            });
          }
        }

        // Occasional fluttering Munich pigeon
        if (altitudeEst > 140 && Math.random() < 0.11) {
          pigeons.push({
            x: PLAY_L + 40 + Math.random() * (PLAY_R - PLAY_L - 80),
            y: highestSeededY - 34,
            vx: (Math.random() < 0.5 ? -1 : 1) * (75 + Math.random() * 45),
            alive: true,
            phase: Math.random() * 6.28,
          });
        }
      }
    }

    seedPlatformsUpTo(-2200);

    function buildBadges() {
      const badges = [
        { icon: '⏱️', label: `${Math.max(0, timeLeft).toFixed(1)}s`, tone: timeLeft <= 7 ? 'coral' : 'amber' },
        { icon: '📏', label: `${maxHeight} m`, tone: maxHeight >= WIN_ALTITUDE_M ? 'emerald' : 'ocean' },
        { icon: '⭐', label: `${score} Pkt.`, tone: score >= WIN_SCORE ? 'emerald' : 'amber' },
      ];
      if (gotPokeball) {
        badges.push({ icon: '🔴', label: '+1 BALL', tone: 'coral' });
      }
      return badges;
    }

    container.innerHTML = '';
    const shell = mountComicStageShell(container, {
      title: '🪜 BALKON-KLETTER-SPRINT',
      subtitle: `Bleriotstr. 45 · 30s-Time-Attack im Honey-Abendrot mit ${player.label}`,
      badges: buildBadges(),
      controlsHint: 'A / D oder ◀ / ▶ (bzw. Maus) · [SPACE]/Klick: Rose werfen · Brezen geben +2s Bonuszeit!',
      accent: '#f59e0b',
      hasHostAbort,
      onAbort: () =>
        completeOnce({
          won: maxHeight >= WIN_ALTITUDE_M || score >= WIN_SCORE,
          altitude: maxHeight,
          score,
          roses,
          gotPokeball: null,
          summary: 'Balkon-Kletter-Sprint abgebrochen.',
        }),
    });

    shell.stageEl.style.cssText =
      'padding:8px 12px; background:#090d16; display:flex; flex-direction:column; align-items:center; gap:6px;';
    shell.stageEl.innerHTML = `
      <div id="dj-stage" style="position:relative; width:100%; max-width:${CW}px; display:flex; justify-content:center;">
        <canvas
          id="dj-canvas"
          class="minigame-canvas"
          style="width:100%; max-width:${CW}px; height:auto; aspect-ratio:${CW} / ${CH}; border:3.5px solid ${INK}; box-shadow:6px 6px 0 ${INK}; border-radius:12px; display:block; background:#1e1b4b;"
        ></canvas>
      </div>
    `;

    const stageEl = shell.stageEl.querySelector('#dj-stage');
    const canvas = shell.stageEl.querySelector('#dj-canvas');
    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2.5);
    canvas.width = Math.round(CW * dpr);
    canvas.height = Math.round(CH * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    readyOverlay = mountReadyOverlay(stageEl, {
      title: 'Balkon-Kletter-Sprint',
      badge: '30s TIME-ATTACK',
      playerColor: isPlayingAnni ? '#f43f5e' : '#f59e0b',
      playerLabel: `${player.label.toUpperCase()} · SO HOCH WIE MÖGLICH IN 30 SEKUNDEN`,
      rewardText: `Ab ${WIN_ALTITUDE_M} m oder ${WIN_SCORE} Pkt.: +2 Kraft & ❤️`,
      accentColor: '#f59e0b',
      controls: [
        'A / D oder ◀ / ▶ (oder Maus): Steuern',
        'LEERTASTE / Klick: Rose werfen',
        'Goldene Brezen = +2s Bonuszeit!',
      ],
      onStart: () => {
        lastT = performance.now();
      },
    });

    function spawnBurst(x, y, colors = ['#fde047', '#fb7185'], count = 10) {
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.5;
        const spd = 60 + Math.random() * 130;
        particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 35,
          r: 2.5 + Math.random() * 3,
          color: colors[i % colors.length],
          life: 0.48,
          maxLife: 0.48,
        });
      }
    }

    function addFloatText(x, y, text, color = '#fde047') {
      floatingTexts.push({ x, y, text, color, life: 0.85 });
    }

    function completeOnce(override = null) {
      if (exitDispatched || destroyed) return;
      exitDispatched = true;
      const payload = override ||
        finishPayload || {
          won: maxHeight >= WIN_ALTITUDE_M || score >= WIN_SCORE,
          altitude: maxHeight,
          score,
          roses,
          itemsCollected,
          gotPokeball,
          summary: `${maxHeight} m Höhe & ${score} Punkte erreicht!`,
        };
      cleanup();
      onFinish?.(payload);
    }

    function finish(won, msg) {
      if (finished) return;
      finished = true;
      readyOverlay?.destroy();
      finishPayload = {
        won,
        altitude: maxHeight,
        score,
        roses,
        itemsCollected,
        gotPokeball: won ? gotPokeball : null,
        summary: msg,
      };
      won ? sound?.loveFanfare?.() : sound?.bump?.();
      resultOverlay = showCenteredResultOverlay(stageEl, {
        won,
        stampText: won ? 'ROOFTOP-REKORD!' : 'KNAPP DRAN',
        summaryHtml: msg,
        exitBtnId: 'dj-exit-btn',
        onExit: () => completeOnce(),
      });
    }

    function shootRose() {
      if (finished || readyOverlay?.isWaiting()) return;
      shots.push({ x: player.x, y: player.y - 22, vy: -700, alive: true });
      sound?.tone?.(720, 0.05, 'sine', 0.06, 940);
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
        completeOnce({
          won: maxHeight >= WIN_ALTITUDE_M || score >= WIN_SCORE,
          altitude: maxHeight,
          score,
          roses,
          gotPokeball: null,
          summary: 'Balkon-Kletter-Sprint beendet.',
        });
        return;
      }
      if (readyOverlay?.isWaiting()) return;
      keys.add(k);
      mouseTargetX = null;
      if (k === ' ' && !e.repeat) shootRose();
    };

    const onKeyUp = (e) => keys.delete(e.key.toLowerCase());

    const onPointerMove = (e) => {
      if (finished || readyOverlay?.isWaiting()) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0) {
        mouseTargetX = clamp(((e.clientX - rect.left) / rect.width) * CW, PLAY_L + 16, PLAY_R - 16);
      }
    };

    const onPointerDown = (e) => {
      onPointerMove(e);
      shootRose();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);

    let lastBadgeKey = '';
    function syncBadges() {
      const key = `${Math.ceil(timeLeft * 2)}:${maxHeight}:${score}:${gotPokeball || ''}`;
      if (key !== lastBadgeKey) {
        lastBadgeKey = key;
        shell.setBadges(buildBadges());
      }
    }

    function step(dt) {
      animTime += dt;
      if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);

      // Decay particles & floating texts
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
        else {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 240 * dt;
        }
      }
      for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const ft = floatingTexts[i];
        ft.life -= dt;
        ft.y -= 36 * dt;
        if (ft.life <= 0) floatingTexts.splice(i, 1);
      }

      if (finished || readyOverlay?.isWaiting()) return;

      timeLeft = Math.max(0, timeLeft - dt);
      if (timeLeft <= 0) {
        const won = maxHeight >= WIN_ALTITUDE_M || score >= WIN_SCORE;
        const ballText = won && gotPokeball ? ` · +1 ${getRarePokeballLabel(gotPokeball)}!` : '';
        finish(
          won,
          won
            ? `🪜 <strong>${maxHeight} m Höhe</strong> &amp; <strong>${score} Punkte</strong> (${itemsCollected} Schätze gesammelt${ballText})!`
            : `⏱️ 30s vorbei bei <strong>${maxHeight} m</strong> (${score} Pkt.) — Ziel: ${WIN_ALTITUDE_M} m oder ${WIN_SCORE} Pkt.!`
        );
        return;
      }

      // Horizontal movement
      let dir = 0;
      if (keys.has('a') || keys.has('arrowleft')) dir -= 1;
      if (keys.has('d') || keys.has('arrowright')) dir += 1;

      if (dir !== 0) {
        player.vx = lerp(player.vx, dir * 430, Math.min(1, dt * 13));
        player.facing = dir;
      } else if (mouseTargetX !== null) {
        const dx = mouseTargetX - player.x;
        player.vx = clamp(dx * 8.5, -440, 440);
        if (Math.abs(dx) > 6) player.facing = dx >= 0 ? 1 : -1;
      } else {
        player.vx *= Math.exp(-10 * dt);
      }

      player.x += player.vx * dt;
      if (player.x < PLAY_L) player.x = PLAY_R;
      else if (player.x > PLAY_R) player.x = PLAY_L;

      // Vertical physics / Jetpack boost
      const prevY = player.y;
      if (jetpackTimer > 0) {
        jetpackTimer = Math.max(0, jetpackTimer - dt);
        player.vy = -880;
        if (Math.random() < 0.55) {
          particles.push({
            x: player.x - player.facing * 10,
            y: player.y + 18,
            vx: (Math.random() - 0.5) * 60,
            vy: 140 + Math.random() * 80,
            r: 3.5,
            color: Math.random() < 0.5 ? '#fde047' : '#fb923c',
            life: 0.28,
            maxLife: 0.28,
          });
        }
      } else {
        player.vy += 1260 * dt;
      }
      player.y += player.vy * dt;

      // Recover squash/stretch
      player.squashX = lerp(player.squashX, 1, Math.min(1, dt * 12));
      player.squashY = lerp(player.squashY, 1, Math.min(1, dt * 12));

      // Platform updates & landing detection
      for (const pl of platforms) {
        if (pl.springPop > 0) pl.springPop = Math.max(0, pl.springPop - dt * 4);
        if (pl.type === 'moving' && !pl.broken) {
          pl.x += pl.vx * dt;
          if (pl.x <= PLAY_L + 6) {
            pl.x = PLAY_L + 6;
            pl.vx = Math.abs(pl.vx);
          } else if (pl.x + pl.w >= PLAY_R - 6) {
            pl.x = PLAY_R - 6 - pl.w;
            pl.vx = -Math.abs(pl.vx);
          }
        }

        if (
          !pl.broken &&
          player.vy > 0 &&
          prevY + 20 <= pl.y + 10 &&
          player.y + 20 >= pl.y &&
          player.x >= pl.x - 14 &&
          player.x <= pl.x + pl.w + 14
        ) {
          if (pl.type === 'fragile') {
            pl.broken = true;
            player.vy = -440;
            spawnBurst(pl.x + pl.w * 0.5, pl.y, ['#b45309', '#d97706'], 8);
            sound?.tone?.(210, 0.06, 'sawtooth', 0.06, 130);
          } else if (pl.type === 'awning') {
            player.y = pl.y - 20;
            player.vy = -860;
            pl.springPop = 1;
            player.squashX = 1.24;
            player.squashY = 0.78;
            score += 25;
            spawnBurst(player.x, pl.y, ['#fb7185', '#fef08a'], 10);
            sound?.tone?.(480, 0.08, 'triangle', 0.09, 860);
          } else {
            player.y = pl.y - 20;
            player.vy = -645;
            player.squashX = 1.16;
            player.squashY = 0.84;
            sound?.tone?.(360, 0.05, 'triangle', 0.06, 520);
          }
        }
      }

      // Camera tracks highest ascent smoothly
      const targetCamY = Math.min(cameraY, player.y - CH * 0.44);
      cameraY = lerp(cameraY, targetCamY, Math.min(1, dt * 11));

      const altNow = Math.max(0, Math.round((CH - 84 - player.y) * ALT_SCALE));
      if (altNow > maxHeight) {
        score += (altNow - maxHeight) * 2;
        maxHeight = altNow;
      }

      seedPlatformsUpTo(cameraY - 900);

      // Collectibles
      for (const item of collectibles) {
        if (item.taken) continue;
        if (Math.hypot(player.x - item.x, player.y - item.y) < 32) {
          item.taken = true;
          itemsCollected++;
          if (item.kind === 'pokeball') {
            gotPokeball = item.pokeballKind || 'pokeball';
            score += 250;
            addFloatText(item.x, item.y, `+1 ${getRarePokeballLabel(gotPokeball)}!`, '#fde047');
            spawnBurst(item.x, item.y, ['#ef4444', '#fde047', '#ffffff'], 16);
            sound?.shinySparkle?.();
          } else {
            const spec = ITEM_SPECS[item.kind] || ITEM_SPECS.rose;
            score += spec.points;
            if (item.kind === 'rose') roses++;
            if (spec.bonusSec > 0) {
              timeLeft = Math.min(36, timeLeft + spec.bonusSec);
              addFloatText(item.x, item.y, `+${spec.points} · +${spec.bonusSec}s!`, '#fde047');
            } else {
              addFloatText(item.x, item.y, `+${spec.points}`, spec.color);
            }
            spawnBurst(item.x, item.y, [spec.color, '#fef08a'], 10);
            sound?.tone?.(660, 0.06, 'triangle', 0.08, 980);
          }
        }
      }

      // Powerups
      for (const pw of powerups) {
        if (pw.taken) continue;
        if (Math.hypot(player.x - pw.x, player.y - pw.y) < 34) {
          pw.taken = true;
          jetpackKind = pw.kind;
          jetpackTimer = pw.kind === 'heartSpring' ? 0.52 : BOOST_PX / 880;
          score += 130;
          addFloatText(pw.x, pw.y, pw.kind === 'espresso' ? 'ESPRESSO-TURBO!' : 'JETPACK-BOOST!', '#fde047');
          spawnBurst(pw.x, pw.y, ['#fde047', '#f472b6', '#38bdf8'], 16);
          sound?.shinySparkle?.();
        }
      }

      // Rose shots vs Pigeons
      for (const sh of shots) {
        if (!sh.alive) continue;
        sh.y += sh.vy * dt;
        if (sh.y < cameraY - 60) sh.alive = false;
      }

      for (const pg of pigeons) {
        if (!pg.alive) continue;
        pg.x += pg.vx * dt;
        if (pg.x < PLAY_L + 22 || pg.x > PLAY_R - 22) pg.vx = -pg.vx;

        for (const sh of shots) {
          if (sh.alive && Math.hypot(sh.x - pg.x, sh.y - pg.y) < 26) {
            sh.alive = false;
            pg.alive = false;
            score += 90;
            addFloatText(pg.x, pg.y, '+90', '#38bdf8');
            spawnBurst(pg.x, pg.y, ['#cbd5e1', '#38bdf8'], 12);
            sound?.tone?.(540, 0.07, 'triangle', 0.08, 820);
          }
        }

        if (pg.alive && jetpackTimer <= 0 && Math.hypot(player.x - pg.x, player.y - pg.y) < 26) {
          if (player.vy > 0 && player.y < pg.y) {
            pg.alive = false;
            player.vy = -680;
            score += 100;
            addFloatText(pg.x, pg.y, '+100', '#34d399');
            spawnBurst(pg.x, pg.y, ['#34d399', '#fde047'], 10);
          } else {
            pg.alive = false;
            player.vy = Math.max(player.vy, 240);
            shakeTimer = 0.22;
            sound?.bump?.();
          }
        }
      }

      // Safety Café Awning Bounce at bottom of viewport (keeps 30s time-attack flowing!)
      if (player.y > cameraY + CH + 26) {
        safetyBounces++;
        player.y = cameraY + CH - 36;
        player.vy = -820;
        score = Math.max(0, score - 80);
        shakeTimer = 0.18;
        addFloatText(player.x, cameraY + CH - 62, 'MARKISEN-RETTUNG!', '#fb7185');
        spawnBurst(player.x, cameraY + CH - 24, ['#ef4444', '#f8fafc'], 14);
        sound?.tone?.(280, 0.09, 'triangle', 0.09, 620);
      }

      syncBadges();
    }

    function render() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.save();
      if (shakeTimer > 0) {
        ctx.translate((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7);
      }

      // 1. Warm Honey-After-Rain Munich Dusk Sky Gradient
      const sky = ctx.createLinearGradient(0, 0, 0, CH);
      sky.addColorStop(0, '#1e1b4b');
      sky.addColorStop(0.45, '#7c2d12');
      sky.addColorStop(0.82, '#d97706');
      sky.addColorStop(1, '#fde68a');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, CW, CH);

      // Glowing golden evening sun disc
      const sunY = clamp(160 + cameraY * 0.02, 75, 210);
      const sunGrad = ctx.createRadialGradient(CW * 0.5, sunY, 12, CW * 0.5, sunY, 130);
      sunGrad.addColorStop(0, 'rgba(254, 249, 195, 0.85)');
      sunGrad.addColorStop(0.45, 'rgba(251, 191, 36, 0.35)');
      sunGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(CW * 0.5, sunY, 130, 0, Math.PI * 2);
      ctx.fill();

      // Parallax Munich Skyline Silhouette (Frauenkirche Twin Domes + Olympiaturm)
      const skyBaseY = clamp(CH - 30 + cameraY * 0.035, 290, CH + 40);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.52)';
      ctx.beginPath();
      ctx.moveTo(WALL_W, CH);
      ctx.lineTo(WALL_W, skyBaseY - 40);
      ctx.lineTo(150, skyBaseY - 40);
      ctx.lineTo(150, skyBaseY - 92);
      ctx.arc(164, skyBaseY - 92, 14, Math.PI, 0);
      ctx.lineTo(178, skyBaseY - 40);
      ctx.lineTo(192, skyBaseY - 92);
      ctx.arc(206, skyBaseY - 92, 14, Math.PI, 0);
      ctx.lineTo(220, skyBaseY - 40);
      ctx.lineTo(560, skyBaseY - 36);
      ctx.lineTo(582, skyBaseY - 148);
      ctx.lineTo(570, skyBaseY - 156);
      ctx.lineTo(598, skyBaseY - 156);
      ctx.lineTo(588, skyBaseY - 148);
      ctx.lineTo(592, skyBaseY - 36);
      ctx.lineTo(CW - WALL_W, skyBaseY - 44);
      ctx.lineTo(CW - WALL_W, CH);
      ctx.closePath();
      ctx.fill();

      // Warm fairy-light garlands strung across courtyard every 260 px
      const firstGarland = Math.floor((cameraY - 80) / 260) * 260;
      for (let gy = firstGarland; gy < cameraY + CH + 120; gy += 260) {
        const sy = gy - cameraY;
        ctx.strokeStyle = 'rgba(9, 13, 22, 0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(WALL_W, sy);
        ctx.quadraticCurveTo(CW * 0.5, sy + 28, CW - WALL_W, sy);
        ctx.stroke();
        for (let i = 1; i <= 9; i++) {
          const t = i / 10;
          const lx = lerp(WALL_W, CW - WALL_W, t);
          const ly = sy + 4 * t * (1 - t) * 28;
          ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#fb7185';
          ctx.beginPath();
          ctx.arc(lx, ly + 3, 3.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 2. Platforms (Altbau Wrought-Iron Balconies, Striped Café Awnings, Brass Dumbwaiters, Wooden Crates)
      for (const pl of platforms) {
        if (pl.broken) continue;
        const sy = pl.y - cameraY;
        if (sy < -50 || sy > CH + 50) continue;

        ctx.save();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.5;

        if (pl.type === 'awning') {
          const pop = pl.springPop * 6;
          rr(ctx, pl.x, sy - pop, pl.w, 18 + pop * 0.4, 6);
          ctx.fillStyle = '#e11d48';
          ctx.fill();
          ctx.save();
          ctx.clip();
          ctx.fillStyle = '#fff1f2';
          for (let sx = pl.x; sx < pl.x + pl.w; sx += 22) {
            ctx.fillRect(sx, sy - pop, 11, 22);
          }
          ctx.restore();
          rr(ctx, pl.x, sy - pop, pl.w, 18 + pop * 0.4, 6);
          ctx.stroke();
        } else if (pl.type === 'moving') {
          rr(ctx, pl.x, sy, pl.w, 15, 5);
          ctx.fillStyle = '#0284c7';
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#bae6fd';
          ctx.fillRect(pl.x + 10, sy + 4, pl.w - 20, 4);
        } else if (pl.type === 'fragile') {
          rr(ctx, pl.x, sy, pl.w, 14, 4);
          ctx.fillStyle = '#92400e';
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(pl.x + pl.w * 0.45, sy);
          ctx.lineTo(pl.x + pl.w * 0.52, sy + 7);
          ctx.lineTo(pl.x + pl.w * 0.48, sy + 14);
          ctx.stroke();
        } else {
          // Classic Munich sandstone & wrought-iron flower balcony
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 2;
          for (let rx = pl.x + 8; rx <= pl.x + pl.w - 8; rx += 14) {
            ctx.beginPath();
            ctx.moveTo(rx, sy - 8);
            ctx.lineTo(rx, sy + 2);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.moveTo(pl.x + 4, sy - 8);
          ctx.lineTo(pl.x + pl.w - 4, sy - 8);
          ctx.stroke();

          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.5;
          rr(ctx, pl.x, sy, pl.w, 15, 5);
          ctx.fillStyle = '#10b981';
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#a7f3d0';
          ctx.fillRect(pl.x + 8, sy + 3, pl.w - 16, 3.5);
        }
        ctx.restore();
      }

      // 3. Collectibles, Powerups, Shots & Pigeons
      for (const item of collectibles) {
        if (item.taken) continue;
        const sy = item.y - cameraY;
        if (sy > -35 && sy < CH + 35) drawCollectibleVector(ctx, item, sy, animTime);
      }

      for (const pw of powerups) {
        if (pw.taken) continue;
        const sy = pw.y - cameraY;
        if (sy > -35 && sy < CH + 35) drawPowerupVector(ctx, pw, sy, animTime);
      }

      for (const pg of pigeons) {
        if (!pg.alive) continue;
        const sy = pg.y - cameraY;
        if (sy > -40 && sy < CH + 40) drawPigeonVector(ctx, pg.x, sy, pg.vx, animTime, pg.phase);
      }

      for (const sh of shots) {
        if (!sh.alive) continue;
        const sy = sh.y - cameraY;
        ctx.fillStyle = '#e11d48';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sh.x, sy, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // 4. Particles & Floating Score Popups
      for (const p of particles) {
        const sy = p.y - cameraY;
        ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, sy, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      for (const ft of floatingTexts) {
        const sy = ft.y - cameraY;
        ctx.save();
        ctx.globalAlpha = clamp(ft.life * 1.3, 0, 1);
        ctx.font = '900 13px "Space Grotesk", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = INK;
        ctx.strokeText(ft.text, ft.x, sy);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, sy);
        ctx.restore();
      }

      // 5. Pop-Art Climber Hero
      const charMode = jetpackTimer > 0 ? 'boost' : player.vy < 0 ? 'jump' : 'fall';
      drawClimberHero(
        ctx,
        player.x,
        player.y - cameraY,
        player.facing,
        isPlayingAnni,
        charMode,
        animTime,
        player.squashX,
        player.squashY
      );

      // 6. Crisp Munich Altbau Left & Right Stucco Side Walls with Warm Lit Windows
      for (const wx of [0, CW - WALL_W]) {
        const isLeft = wx === 0;
        ctx.fillStyle = isLeft ? '#f59e0b' : '#ea580c';
        ctx.fillRect(wx, 0, WALL_W, CH);
        ctx.fillStyle = 'rgba(255, 247, 237, 0.22)';
        ctx.fillRect(isLeft ? WALL_W - 10 : wx, 0, 10, CH);

        const firstWin = Math.floor((cameraY - 60) / 110) * 110;
        for (let wy = firstWin; wy < cameraY + CH + 90; wy += 110) {
          const sy = wy - cameraY;
          rr(ctx, wx + 15, sy, 34, 48, 5);
          ctx.fillStyle = Math.abs(Math.round(wy / 110)) % 3 === 0 ? '#1e293b' : '#fef08a';
          ctx.fill();
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.4;
          ctx.stroke();
          // Window panes
          ctx.beginPath();
          ctx.moveTo(wx + 32, sy);
          ctx.lineTo(wx + 32, sy + 48);
          ctx.moveTo(wx + 15, sy + 24);
          ctx.lineTo(wx + 49, sy + 24);
          ctx.stroke();
        }

        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(isLeft ? WALL_W : wx, 0);
        ctx.lineTo(isLeft ? WALL_W : wx, CH);
        ctx.stroke();
      }

      // 7. Bottom Striped Safety Awning Trim + Top Time-Attack Progress Bar
      const timeRatio = clamp(timeLeft / TIME_LIMIT_SEC, 0, 1);
      rr(ctx, WALL_W + 16, 10, CW - WALL_W * 2 - 32, 12, 6);
      ctx.fillStyle = 'rgba(9, 13, 22, 0.72)';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();

      rr(ctx, WALL_W + 18, 12, Math.max(8, (CW - WALL_W * 2 - 36) * timeRatio), 8, 4);
      ctx.fillStyle = timeLeft <= 7 ? '#ef4444' : '#facc15';
      ctx.fill();

      ctx.restore();
    }

    function loop(now) {
      if (cleanedUp || destroyed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
      lastT = now;
      step(dt);
      render();
      rafId = requestAnimationFrame(loop);
    }

    render();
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
      timeLeft,
      maxHeight,
      score,
      roses,
      itemsCollected,
      gotPokeball,
      safetyBounces,
      canvasPixelWidth: canvas.width,
      canvasPixelHeight: canvas.height,
      readyWaiting: Boolean(readyOverlay?.isWaiting()),
      hasExitBtn: Boolean(container.querySelector('#dj-exit-btn')),
      boostActive: jetpackTimer > 0,
      forceFinish: (w = true) => {
        if (w && maxHeight < WIN_ALTITUDE_M) {
          maxHeight = 460;
          score = Math.max(score, 1120);
        }
        finish(w, w ? `🪜 ${maxHeight} m & ${score} Pkt. erreicht!` : 'Zeit abgelaufen!');
      },
    });

    return cleanup;
  }

  return () => {
    destroyed = true;
    closeBrief?.();
    innerCleanup?.();
  };
}
