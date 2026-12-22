// Project Love Fighter V2 – Retreat Ice Bath & 3 Munich Expansion Minigames
// 1. launchIceBathMini       (#ib-canvas, 760x400)
// 2. launchPfandbonMini      (#pf-thiel-canvas, 760x400)
// 3. launchHandstandMini     (#hs-canvas, 760x400)
// 4. launchThermeSpannerMini (#te-canvas, 760x400)
//
// All minigames use mountComicStageShell, mountReadyOverlay, centered shell.showResult
// (no auto-close timers), full keyboard + mouse support, and return clean cleanup() functions.
// Zero comic onomatopoeia words and zero edge speech bubbles.

import { mountComicStageShell } from '../ui/comicStageShell.js';
import { mountReadyOverlay } from '../ui/readyOverlay.js';

const INK = '#090d16';
const CW = 760;
const CH = 400;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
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

function safeSound(deps, method, ...args) {
  try {
    const fn = deps?.sound?.[method];
    if (typeof fn === 'function') fn.call(deps.sound, ...args);
  } catch {
    // Sound errors must never break minigames
  }
}

function getPlayerMeta(player) {
  const id = player?.id || player?.playerId || 'prollo';
  const isMausi = id === 'mausi';
  return {
    isMausi,
    label: player?.name || (isMausi ? 'Mausi' : 'Tobi'),
    color: player?.color || (isMausi ? '#ec4899' : '#facc15'),
    hair: isMausi ? '#78350f' : '#1e293b',
    outfit: isMausi ? '#db2777' : '#2563eb',
    skin: '#f5cba7',
  };
}

function hasHostAbortFor(container) {
  return Boolean(container?.closest?.('.modal-card')?.querySelector?.('.minigame-abort-bar'));
}

function mountStageCanvas(shell, canvasId, bg = '#0f172a') {
  const body = shell.stageEl || shell.bodyEl;
  body.style.cssText = 'display:flex; flex-direction:column; align-items:center; justify-content:center; padding:8px; background:#0f172a;';

  const stageWrap = document.createElement('div');
  stageWrap.style.cssText = [
    'position:relative',
    'width:100%',
    `max-width:${CW}px`,
    `border:3.5px solid ${INK}`,
    'border-radius:14px',
    'overflow:hidden',
    `box-shadow:5px 5px 0 ${INK}`,
    `background:${bg}`,
  ].join(';');

  const canvas = document.createElement('canvas');
  canvas.id = canvasId;
  canvas.width = CW;
  canvas.height = CH;
  canvas.style.cssText = `display:block; width:100%; height:auto; aspect-ratio:${CW} / ${CH}; user-select:none; touch-action:none;`;
  stageWrap.appendChild(canvas);
  body.appendChild(stageWrap);

  return { stageWrap, canvas, ctx: canvas.getContext('2d') };
}

function getCanvasPointer(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return { x: CW / 2, y: CH / 2 };
  return {
    x: clamp(((clientX - rect.left) / rect.width) * CW, 0, CW),
    y: clamp(((clientY - rect.top) / rect.height) * CH, 0, CH),
  };
}

function showCenteredShellResult(shell, opts) {
  shell.showResult(opts);
  if (shell.endBarEl) {
    shell.endBarEl.style.display = 'flex';
    shell.endBarEl.style.justifyContent = 'center';
    shell.endBarEl.style.alignItems = 'center';
    shell.endBarEl.style.padding = '14px 16px';
    shell.endBarEl.style.textAlign = 'center';
  }
  const resultCard = shell.endBarEl?.querySelector?.('.comic-shell-result');
  if (resultCard) {
    resultCard.style.cssText += ';display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; gap:10px; max-width:560px; width:100%; margin:0 auto; border:3px solid #090d16; box-shadow:4px 4px 0 #090d16; border-radius:12px; padding:14px 18px;';
  }
  const info = shell.endBarEl?.querySelector?.('.comic-shell-result-info');
  if (info) {
    info.style.cssText += ';display:flex; flex-direction:column; align-items:center; text-align:center; gap:8px;';
  }
  const txt = shell.endBarEl?.querySelector?.('.comic-shell-result-text');
  if (txt) {
    txt.style.cssText += ';text-align:center;';
  }
}

function drawCanvasCharHead(ctx, cx, cy, r, meta, calmExpr = true) {
  ctx.fillStyle = meta.skin;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair cap
  ctx.fillStyle = meta.hair;
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.18, r * 1.03, Math.PI * 1.05, Math.PI * 1.95);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (meta.isMausi) {
    // Ponytail / side hair
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.9, cy + r * 0.25, r * 0.34, r * 0.56, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx + r * 0.9, cy + r * 0.25, r * 0.34, r * 0.56, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Eyes
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineWidth = 2;
  if (calmExpr) {
    ctx.beginPath();
    ctx.arc(cx - r * 0.34, cy + r * 0.04, r * 0.16, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + r * 0.34, cy + r * 0.04, r * 0.16, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(cx - r * 0.34, cy, 2.5, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.34, cy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mouth
  ctx.beginPath();
  if (calmExpr) {
    ctx.arc(cx, cy + r * 0.34, r * 0.22, 0.2, Math.PI - 0.2);
  } else {
    ctx.moveTo(cx - r * 0.22, cy + r * 0.42);
    ctx.quadraticCurveTo(cx, cy + r * 0.26, cx + r * 0.22, cy + r * 0.42);
  }
  ctx.stroke();
}

function drawPalmTree(ctx, bx, by, scale = 1, lean = 0, sway = 0) {
  ctx.save();
  ctx.translate(bx, by);
  ctx.scale(scale, scale);

  const tx = lean * 36 + Math.sin(sway) * 5;
  const ty = -108;

  ctx.strokeStyle = INK;
  ctx.lineWidth = 17;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(tx * 0.45, -54, tx, ty);
  ctx.stroke();

  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 11;
  ctx.stroke();

  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 4;
  ctx.setLineDash([6, 8]);
  ctx.stroke();
  ctx.setLineDash([]);

  const angles = [-2.75, -2.25, -1.75, -1.25, -0.75, -0.25, 0.18];
  for (let i = 0; i < angles.length; i++) {
    const a = angles[i] + Math.sin(sway + i * 0.7) * 0.05;
    const len = i % 2 === 0 ? 58 : 48;
    const fx = tx + Math.cos(a) * len;
    const fy = ty + Math.sin(a) * len + 18;
    const mx = tx + Math.cos(a) * len * 0.55;
    const my = ty + Math.sin(a) * len * 0.55 - 12;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(mx, my, fx, fy);
    ctx.stroke();

    ctx.strokeStyle = i % 2 === 0 ? '#16a34a' : '#22c55e';
    ctx.lineWidth = 6.5;
    ctx.stroke();
  }

  ctx.restore();
}

// ===========================================================================
// 1. ICE BATH BREATHWORK MINIGAME (Algarve / Barranco Retreat)
// ===========================================================================

export function launchIceBathMini(container, player, deps, onFinish) {
  const meta = getPlayerMeta(player);
  const DURATION = 22;
  let destroyed = false;
  let ended = false;
  let exitDispatched = false;
  let rafId = 0;
  let lastT = performance.now();
  let readyOverlay = null;

  let elapsed = 0;
  let calm = 38;
  let needlePos = 0.5;
  let needleVel = 0;
  let zoneCenter = 0.52;
  let zoneHalf = 0.14;
  let holdingBreath = false;
  let shiverTimer = 3.2;
  let shiverFlash = 0;
  let breathRings = [];
  let steamPuffs = Array.from({ length: 14 }, (_, i) => ({
    x: 280 + ((i * 31) % 200),
    y: 235 + (i % 4) * 10,
    r: 10 + (i % 5) * 4,
    vy: 14 + (i % 3) * 5,
    phase: i * 0.7,
  }));
  let iceCubes = Array.from({ length: 8 }, (_, i) => ({
    ox: -72 + i * 20,
    oy: (i % 3) * 4 - 4,
    rot: i * 0.55,
    s: 9 + (i % 3) * 2.5,
  }));

  const hasHostAbort = hasHostAbortFor(container);

  const shell = mountComicStageShell(container, {
    title: '🧊 Eisbad-Atemprobe beim Schamanen',
    subtitle: 'Barranco-Palm-Sanctuary · Ruhig atmen & Kälteschauer meistern',
    badges: [
      { text: '⏱ 22.0s', tone: 'ocean' },
      { text: '🧘 Ruhe 38%', tone: 'emerald' },
    ],
    controlsHint: '[SPACE] oder Maus gedrückt halten: Einatmen (Nadel nach rechts) · Loslassen: Ausatmen · [ESC] Abbrechen',
    accent: '#06b6d4',
    onAbort: () => handleAbort(),
    hasHostAbort,
  });

  const { stageWrap, canvas, ctx } = mountStageCanvas(shell, 'ib-canvas', '#0c4a6e');

  const hook = {
    get timer() { return Math.max(0, DURATION - elapsed); },
    get calm() { return Math.round(calm); },
    get ended() { return ended; },
    get readyWaiting() { return Boolean(readyOverlay?.isWaiting?.()); },
    forceFinish(won = true) {
      if (ended || destroyed) return;
      readyOverlay?.destroy?.();
      if (won) calm = Math.max(calm, 100);
      else calm = Math.min(calm, 20);
      finishGame(Boolean(won));
    },
  };
  if (typeof window !== 'undefined') window.__PLF_ICEBATH_STATE__ = hook;

  function dispatchFinishOnce(payload) {
    if (exitDispatched || destroyed) return;
    exitDispatched = true;
    cleanup();
    if (typeof onFinish === 'function') onFinish(payload);
  }

  function handleAbort() {
    if (ended || destroyed) return;
    ended = true;
    dispatchFinishOnce({ won: false, aborted: true, calm: Math.round(calm), duration: elapsed, bonusStrength: 0, bonusHp: 0 });
  }

  function finishGame(won) {
    if (ended || destroyed) return;
    ended = true;
    safeSound(deps, won ? 'playWin' : 'playLose');
    const finalCalm = Math.round(calm);
    shell.setBadges([
      { text: `⏱ ${Math.max(0, DURATION - elapsed).toFixed(1)}s`, tone: 'ocean' },
      { text: `🧘 Ruhe ${finalCalm}%`, tone: won ? 'emerald' : 'rose' },
    ]);
    showCenteredShellResult(shell, {
      won,
      stampText: won ? 'EISSTARK!' : 'VERFROREN',
      summary: won
        ? `Atmung gemeistert! ${finalCalm}% Ruhe im Eisbad gehalten.`
        : `Der Kälteschauer war stärker (${finalCalm}% Ruhe).`,
      details: won ? 'Belohnung: 💪 +14 Kraft & 🩺 +20 HP' : 'Tipp: Halte die goldene Nadel ruhig in der türkisen Atemzone!',
      exitLabel: '🚪 EXIT / Weiter [ENTER]',
      onExit: () => dispatchFinishOnce({
        won,
        aborted: false,
        calm: finalCalm,
        duration: Number(elapsed.toFixed(1)),
        bonusStrength: won ? 14 : 0,
        bonusHp: won ? 20 : 0,
      }),
    });
  }

  readyOverlay = mountReadyOverlay(stageWrap, {
    title: 'Eisbad-Atemprobe',
    badge: 'BARRANCO RETREAT · 22 SEK',
    playerColor: meta.color,
    playerLabel: `${meta.label}: IM ZEDERNHOLZ-EISFASS`,
    rewardText: 'Sieg: 💪 +14 Kraft & 🩺 +20 HP',
    accentColor: '#22d3ee',
    controls: [
      'LEERTASTE / Maus halten: Einatmen (rechts)',
      'Loslassen: Ausatmen (links)',
      '100 % Ruhe oder 22 s über 40 % gewinnt!',
    ],
    onStart: () => { lastT = performance.now(); },
  });

  function onKeyDown(e) {
    if (ended || destroyed) return;
    if (readyOverlay?.isWaiting?.()) return;
    if (e.code === 'Space' || e.key === ' ') {
      e.preventDefault();
      if (!holdingBreath) {
        breathRings.push({ r: 10, alpha: 0.9 });
      }
      holdingBreath = true;
    } else if (e.key === 'Escape') {
      e.preventDefault();
      handleAbort();
    }
  }
  function onKeyUp(e) {
    if (e.code === 'Space' || e.key === ' ') holdingBreath = false;
  }
  function onPointerDown(e) {
    if (ended || destroyed || readyOverlay?.isWaiting?.()) return;
    e.preventDefault();
    if (!holdingBreath) breathRings.push({ r: 10, alpha: 0.9 });
    holdingBreath = true;
  }
  function onPointerUp() {
    holdingBreath = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);

  function update(dt, nowSec) {
    // Animate passive sanctuary steam & ice always
    for (const p of steamPuffs) {
      p.y -= p.vy * dt;
      if (p.y < 140) {
        p.y = 248 + Math.random() * 14;
        p.x = 275 + Math.random() * 210;
      }
    }
    for (const br of breathRings) {
      br.r += 58 * dt;
      br.alpha -= 0.72 * dt;
    }
    breathRings = breathRings.filter((b) => b.alpha > 0.02);
    shiverFlash = Math.max(0, shiverFlash - dt * 1.8);

    if (ended || readyOverlay?.isWaiting?.()) return;

    elapsed += dt;

    // Gentle sliding cyan comfort zone
    zoneCenter = 0.5 + Math.sin(elapsed * 0.72) * 0.24 + Math.cos(elapsed * 1.35) * 0.06;
    zoneCenter = clamp(zoneCenter, 0.2, 0.8);
    zoneHalf = 0.145 - Math.min(0.03, elapsed * 0.0012);

    // Cold shiver pulses nudge the needle
    shiverTimer -= dt;
    if (shiverTimer <= 0) {
      shiverTimer = 2.6 + Math.random() * 1.8;
      shiverFlash = 1.0;
      needleVel += (Math.random() < 0.5 ? -1 : 1) * 0.36;
    }

    // Golden breath needle physics
    const accel = holdingBreath ? 1.55 : -1.45;
    needleVel += accel * dt;
    needleVel *= Math.pow(0.28, dt);
    needlePos = clamp(needlePos + needleVel * dt, 0.03, 0.97);
    if (needlePos <= 0.03 || needlePos >= 0.97) needleVel *= -0.25;

    const inZone = Math.abs(needlePos - zoneCenter) <= zoneHalf;
    if (inZone) {
      calm = clamp(calm + 11.5 * dt, 0, 100);
      if (Math.floor(nowSec * 6) % 9 === 0 && breathRings.length < 3) {
        breathRings.push({ r: 14, alpha: 0.55 });
      }
    } else {
      calm = clamp(calm - 10.5 * dt, 0, 100);
    }

    shell.setBadges([
      { text: `⏱ ${Math.max(0, DURATION - elapsed).toFixed(1)}s`, tone: DURATION - elapsed < 5 ? 'rose' : 'ocean' },
      { text: `🧘 Ruhe ${Math.round(calm)}%`, tone: inZone ? 'emerald' : 'amber' },
    ]);

    if (calm >= 100) {
      finishGame(true);
    } else if (elapsed >= DURATION) {
      finishGame(calm >= 40);
    }
  }

  function render(nowSec) {
    // Sunset Barranco sky
    const sky = ctx.createLinearGradient(0, 0, 0, 270);
    sky.addColorStop(0, '#0f172a');
    sky.addColorStop(0.45, '#3b0764');
    sky.addColorStop(0.78, '#ea580c');
    sky.addColorStop(1, '#fde047');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, CW, CH);

    // Warm sun orb
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(380, 175, 58, 0, Math.PI * 2);
    ctx.fill();

    // Terracotta Algarve hills silhouette
    ctx.fillStyle = '#7c2d12';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 255);
    ctx.quadraticCurveTo(160, 185, 310, 240);
    ctx.quadraticCurveTo(490, 190, 620, 232);
    ctx.quadraticCurveTo(700, 195, CW, 238);
    ctx.lineTo(CW, 310);
    ctx.lineTo(0, 310);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sanctuary wooden deck floor
    ctx.fillStyle = '#92400e';
    ctx.fillRect(0, 265, CW, 135);
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 2;
    for (let y = 285; y < CH; y += 22) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CW, y);
      ctx.stroke();
    }

    // Lush flanking palms
    drawPalmTree(ctx, 88, 290, 1.05, 0.35, nowSec * 1.1);
    drawPalmTree(ctx, 672, 292, 1.08, -0.35, nowSec * 1.0 + 1.2);
    drawPalmTree(ctx, 182, 268, 0.72, 0.25, nowSec * 1.3 + 2.1);
    drawPalmTree(ctx, 585, 270, 0.72, -0.25, nowSec * 1.2 + 0.5);

    // Warm sanctuary lanterns
    for (const [lx, ly] of [[218, 230], [542, 230]]) {
      ctx.fillStyle = '#451a03';
      ctx.fillRect(lx - 4, ly, 8, 52);
      const glow = ctx.createRadialGradient(lx, ly, 4, lx, ly, 44);
      glow.addColorStop(0, 'rgba(253, 224, 71, 0.65)');
      glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, ly, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      rr(ctx, lx - 10, ly - 16, 20, 22, 5);
      ctx.fill();
      ctx.stroke();
    }

    // Cold shiver ambient tint pulse
    if (shiverFlash > 0.01) {
      ctx.fillStyle = `rgba(56, 189, 248, ${shiverFlash * 0.2})`;
      ctx.fillRect(0, 0, CW, CH);
    }

    // Subtle shiver shake on barrel & character
    const sx = shiverFlash > 0.2 ? Math.sin(nowSec * 65) * shiverFlash * 4 : 0;
    const cx = 380 + sx;

    // Barrel ground shadow
    ctx.fillStyle = 'rgba(9, 13, 22, 0.35)';
    ctx.beginPath();
    ctx.ellipse(380, 342, 118, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Character torso inside barrel back
    ctx.fillStyle = meta.outfit;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    rr(ctx, cx - 34, 214, 68, 44, 18);
    ctx.fill();
    ctx.stroke();

    // Head bobbing calmly with breath
    const headY = 190 - Math.sin(needlePos * Math.PI) * 5;
    drawCanvasCharHead(ctx, cx, headY, 27, meta, Math.abs(needlePos - zoneCenter) <= zoneHalf);

    // Breath vapor rings drifting out
    for (const br of breathRings) {
      ctx.strokeStyle = `rgba(224, 242, 254, ${Math.max(0, br.alpha)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, headY + 12, br.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Steaming icy water top ellipse
    const waterGrad = ctx.createRadialGradient(cx, 248, 12, cx, 248, 108);
    waterGrad.addColorStop(0, '#cffafe');
    waterGrad.addColorStop(0.65, '#22d3ee');
    waterGrad.addColorStop(1, '#0284c7');
    ctx.fillStyle = waterGrad;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, 250, 102, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Floating ice cubes
    for (const ic of iceCubes) {
      const ix = cx + ic.ox + Math.sin(nowSec * 1.4 + ic.rot) * 3;
      const iy = 250 + ic.oy + Math.cos(nowSec * 1.9 + ic.rot) * 2;
      ctx.save();
      ctx.translate(ix, iy);
      ctx.rotate(ic.rot + Math.sin(nowSec + ic.rot) * 0.12);
      ctx.fillStyle = '#e0f2fe';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      rr(ctx, -ic.s / 2, -ic.s / 2, ic.s, ic.s, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Rising gentle steam puffs
    for (const p of steamPuffs) {
      ctx.fillStyle = 'rgba(240, 249, 255, 0.22)';
      ctx.beginPath();
      ctx.arc(p.x + Math.sin(nowSec * 1.5 + p.phase) * 8, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cedarwood barrel front staves
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - 102, 250);
    ctx.lineTo(cx - 90, 336);
    ctx.quadraticCurveTo(cx, 354, cx + 90, 336);
    ctx.lineTo(cx + 102, 250);
    ctx.quadraticCurveTo(cx, 274, cx - 102, 250);
    ctx.closePath();
    ctx.fillStyle = '#b45309';
    ctx.fill();
    ctx.clip();

    // Wood vertical staves
    for (let i = -5; i <= 5; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#b45309' : '#c2410c';
      ctx.fillRect(cx + i * 20 - 10, 244, 20, 114);
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx + i * 20 - 10, 244);
      ctx.lineTo(cx + i * 20 - 10, 358);
      ctx.stroke();
    }

    // Two dark iron barrel hoops
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.fillRect(cx - 110, 276, 220, 10);
    ctx.strokeRect(cx - 110, 276, 220, 10);
    ctx.fillRect(cx - 110, 314, 220, 10);
    ctx.strokeRect(cx - 110, 314, 220, 10);
    ctx.restore();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - 102, 250);
    ctx.lineTo(cx - 90, 336);
    ctx.quadraticCurveTo(cx, 354, cx + 90, 336);
    ctx.lineTo(cx + 102, 250);
    ctx.quadraticCurveTo(cx, 274, cx - 102, 250);
    ctx.closePath();
    ctx.stroke();

    // Top Calm Meter
    const cmX = 200;
    const cmY = 20;
    const cmW = 360;
    const cmH = 22;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    rr(ctx, cmX, cmY, cmW, cmH, 11);
    ctx.fill();
    ctx.stroke();

    const calmGrad = ctx.createLinearGradient(cmX, 0, cmX + cmW, 0);
    calmGrad.addColorStop(0, '#f43f5e');
    calmGrad.addColorStop(0.4, '#facc15');
    calmGrad.addColorStop(1, '#10b981');
    ctx.fillStyle = calmGrad;
    const fillW = Math.max(8, (cmW - 6) * (calm / 100));
    rr(ctx, cmX + 3, cmY + 3, fillW, cmH - 6, 8);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 12px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`ATEM-RUHE: ${Math.round(calm)}%  ·  ZEIT: ${Math.max(0, DURATION - elapsed).toFixed(1)}s`, cmX + cmW / 2, cmY + cmH / 2 + 0.5);

    // Bottom Breath Zone Bar
    const bx = 130;
    const by = 354;
    const bw = 500;
    const bh = 28;
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    rr(ctx, bx, by, bw, bh, 14);
    ctx.fill();
    ctx.stroke();

    // Sliding cyan comfort zone
    const zx = bx + (zoneCenter - zoneHalf) * bw;
    const zw = zoneHalf * 2 * bw;
    const inZone = Math.abs(needlePos - zoneCenter) <= zoneHalf;
    ctx.fillStyle = inZone ? 'rgba(45, 212, 191, 0.92)' : 'rgba(56, 189, 248, 0.72)';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    rr(ctx, zx, by + 3, zw, bh - 6, 10);
    ctx.fill();
    ctx.stroke();

    // Golden breath needle
    const nx = bx + needlePos * bw;
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    rr(ctx, nx - 6, by - 5, 12, bh + 10, 5);
    ctx.fill();
    ctx.stroke();

    // Small directional labels
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '800 11px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Ausatmen', bx + 8, by - 11);
    ctx.textAlign = 'right';
    ctx.fillText('Einatmen (SPACE / Maus)', bx + bw - 8, by - 11);
  }

  function loop(ts) {
    if (destroyed) return;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastT) / 1000));
    lastT = ts;
    const nowSec = ts / 1000;
    update(dt, nowSec);
    render(nowSec);
    if (!ended) rafId = requestAnimationFrame(loop);
  }

  function cleanup() {
    if (destroyed) return;
    destroyed = true;
    cancelAnimationFrame(rafId);
    readyOverlay?.destroy?.();
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointerup', onPointerUp);
    if (typeof window !== 'undefined' && window.__PLF_ICEBATH_STATE__ === hook) {
      delete window.__PLF_ICEBATH_STATE__;
    }
    shell.destroy();
  }

  rafId = requestAnimationFrame(loop);
  return cleanup;
}

// ===========================================================================
// 2. PFANDBON & FLASCHEN HUNT (Bahnwärter Thiel)
// ===========================================================================

export function launchPfandbonMini(container, player, deps, onFinish) {
  const meta = getPlayerMeta(player);
  const DURATION = 25;
  let destroyed = false;
  let ended = false;
  let exitDispatched = false;
  let rafId = 0;
  let lastT = performance.now();
  let readyOverlay = null;

  let elapsed = 0;
  let collected = 0;
  let bottles = 0;
  let cans = 0;
  let receipts = 0;
  let euroDisplayed = 0;
  let stumbleTimer = 0;

  const keys = new Set();
  let pointerTarget = null;
  const collector = { x: 380, y: 295, r: 22, facing: 1 };

  const yardTop = 165;
  const yardBottom = 376;

  // Static slippery puddles
  const puddles = [
    { x: 210, y: 255, rx: 42, ry: 18 },
    { x: 540, y: 315, rx: 48, ry: 20 },
  ];

  // Rival collectors patrolling the courtyard
  const rivals = [
    { x: 160, y: 210, vx: 118, vy: 28, r: 20, shirt: '#475569' },
    { x: 600, y: 345, vx: -132, vy: -32, r: 20, shirt: '#7c2d12' },
  ];

  let items = [];
  let spawnTimer = 0.25;

  function calcCashPrize(won) {
    if (!won) return 0;
    return clamp(Math.round(160 + collected * 12 + receipts * 28), 160, 340);
  }

  function spawnItem(forcedKind = null) {
    const r = Math.random();
    const kind = forcedKind || (r < 0.5 ? 'bottle' : r < 0.8 ? 'can' : 'receipt');
    items.push({
      x: 56 + Math.random() * (CW - 112),
      y: yardTop + 26 + Math.random() * (yardBottom - yardTop - 48),
      kind,
      life: 9.5,
      bob: Math.random() * Math.PI * 2,
    });
  }

  // Seed initial courtyard pickups
  spawnItem('bottle');
  spawnItem('bottle');
  spawnItem('can');
  spawnItem('receipt');
  spawnItem('bottle');

  const hasHostAbort = hasHostAbortFor(container);

  const shell = mountComicStageShell(container, {
    title: '♻️ Pfandbons sammeln im Bahnwärter Thiel',
    subtitle: 'Schlachthofviertel · Schnapp Flaschen, Dosen & goldene Pfandbons!',
    badges: [
      { text: '⏱ 25.0s', tone: 'ocean' },
      { text: '♻️ 0 / 6 Stück', tone: 'emerald' },
      { text: '💶 0.00 €', tone: 'amber' },
    ],
    controlsHint: '[WASD / Pfeile] oder Maus bewegen: Sammeln · Weiche Pfützen & Sammlern aus · [ESC] Abbrechen',
    accent: '#14b8a6',
    onAbort: () => handleAbort(),
    hasHostAbort,
  });

  const { stageWrap, canvas, ctx } = mountStageCanvas(shell, 'pf-thiel-canvas', '#334155');

  const hook = {
    get timer() { return Math.max(0, DURATION - elapsed); },
    get collected() { return collected; },
    get cashPrize() { return calcCashPrize(collected >= 6 || euroDisplayed >= 120); },
    get ended() { return ended; },
    get readyWaiting() { return Boolean(readyOverlay?.isWaiting?.()); },
    forceFinish(won = true) {
      if (ended || destroyed) return;
      readyOverlay?.destroy?.();
      if (won) {
        collected = Math.max(collected, 8);
        receipts = Math.max(receipts, 2);
        euroDisplayed = Math.max(euroDisplayed, 125);
      }
      finishGame(Boolean(won));
    },
  };
  if (typeof window !== 'undefined') window.__PLF_PFANDBON_STATE__ = hook;

  function dispatchFinishOnce(payload) {
    if (exitDispatched || destroyed) return;
    exitDispatched = true;
    cleanup();
    if (typeof onFinish === 'function') onFinish(payload);
  }

  function handleAbort() {
    if (ended || destroyed) return;
    ended = true;
    dispatchFinishOnce({ won: false, aborted: true, collected, cashPrize: 0, bottles, cans, receipts });
  }

  function finishGame(won) {
    if (ended || destroyed) return;
    ended = true;
    const prize = calcCashPrize(won);
    safeSound(deps, won ? 'playWin' : 'playLose');
    shell.setBadges([
      { text: `⏱ ${Math.max(0, DURATION - elapsed).toFixed(1)}s`, tone: 'ocean' },
      { text: `♻️ ${collected} Stück`, tone: won ? 'emerald' : 'rose' },
      { text: won ? `💚 +${prize} €` : '0 €', tone: won ? 'emerald' : 'amber' },
    ]);
    showCenteredShellResult(shell, {
      won,
      stampText: won ? 'ABKASSIERT!' : 'ZU WENIG',
      summary: won
        ? `${collected} Funde (${bottles} Flaschen, ${cans} Dosen, ${receipts} Pfandbons) abgegeben!`
        : `Nur ${collected} Funde gesammelt – Ziel sind mind. 6 Stück oder 120 € Pfandwert.`,
      details: won ? `Auszahlung im Container-Kiosk: +${prize} € 💚` : 'Tipp: Goldene Pfandbons bringen direkt +25 € Bonus!',
      exitLabel: '🚪 EXIT / Weiter [ENTER]',
      onExit: () => dispatchFinishOnce({ won, aborted: false, collected, cashPrize: prize, bottles, cans, receipts }),
    });
  }

  readyOverlay = mountReadyOverlay(stageWrap, {
    title: 'Pfandbons im Bahnwärter Thiel',
    badge: 'FESTIVAL-HOF · 25 SEK',
    playerColor: meta.color,
    playerLabel: `${meta.label}: PFAND-JAGD`,
    rewardText: 'Sieg: +160–340 € 💚',
    accentColor: '#2dd4bf',
    controls: [
      'WASD / Pfeile oder Maus: Bewegen',
      'Flasche (+0,25 €) · Dose (+0,50 €) · Pfandbon (+25 €)',
      'Ziel: ≥ 6 Funde oder ≥ 120 €',
    ],
    onStart: () => { lastT = performance.now(); },
  });

  function onKeyDown(e) {
    if (ended || destroyed || readyOverlay?.isWaiting?.()) return;
    if (e.key === 'Escape') { e.preventDefault(); handleAbort(); return; }
    keys.add(e.key.toLowerCase());
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(e.key.toLowerCase())) {
      e.preventDefault();
      pointerTarget = null;
    }
  }
  function onKeyUp(e) { keys.delete(e.key.toLowerCase()); }
  function onPointerMove(e) {
    if (ended || destroyed || readyOverlay?.isWaiting?.()) return;
    pointerTarget = getCanvasPointer(canvas, e.clientX, e.clientY);
  }
  function onPointerDown(e) {
    if (ended || destroyed || readyOverlay?.isWaiting?.()) return;
    pointerTarget = getCanvasPointer(canvas, e.clientX, e.clientY);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);

  function update(dt) {
    if (ended || readyOverlay?.isWaiting?.()) return;
    elapsed += dt;
    stumbleTimer = Math.max(0, stumbleTimer - dt);

    // Move collector
    let dx = 0;
    let dy = 0;
    if (keys.has('w') || keys.has('arrowup')) dy -= 1;
    if (keys.has('s') || keys.has('arrowdown')) dy += 1;
    if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
    if (keys.has('d') || keys.has('arrowright')) dx += 1;

    let speed = 265;
    for (const pd of puddles) {
      const nx = (collector.x - pd.x) / pd.rx;
      const ny = (collector.y - pd.y) / pd.ry;
      if (nx * nx + ny * ny <= 1) speed = 135;
    }
    if (stumbleTimer > 0) speed *= 0.45;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      collector.x += (dx / len) * speed * dt;
      collector.y += (dy / len) * speed * dt;
      if (dx !== 0) collector.facing = dx > 0 ? 1 : -1;
    } else if (pointerTarget) {
      const tx = pointerTarget.x - collector.x;
      const ty = clamp(pointerTarget.y, yardTop, yardBottom) - collector.y;
      const d = Math.hypot(tx, ty);
      if (d > 6) {
        const step = Math.min(d, speed * dt);
        collector.x += (tx / d) * step;
        collector.y += (ty / d) * step;
        if (Math.abs(tx) > 2) collector.facing = tx > 0 ? 1 : -1;
      }
    }

    collector.x = clamp(collector.x, 30, CW - 30);
    collector.y = clamp(collector.y, yardTop, yardBottom);

    // Patrol rivals
    for (const rv of rivals) {
      rv.x += rv.vx * dt;
      rv.y += rv.vy * dt;
      if (rv.x < 42 || rv.x > CW - 42) rv.vx *= -1;
      if (rv.y < yardTop + 18 || rv.y > yardBottom - 16) rv.vy *= -1;
      rv.x = clamp(rv.x, 42, CW - 42);
      rv.y = clamp(rv.y, yardTop + 18, yardBottom - 16);

      if (stumbleTimer <= 0 && Math.hypot(collector.x - rv.x, collector.y - rv.y) < collector.r + rv.r - 4) {
        stumbleTimer = 0.85;
        safeSound(deps, 'playHit');
        const ang = Math.atan2(collector.y - rv.y, collector.x - rv.x);
        collector.x = clamp(collector.x + Math.cos(ang) * 32, 30, CW - 30);
        collector.y = clamp(collector.y + Math.sin(ang) * 24, yardTop, yardBottom);
      }
    }

    // Spawn pickups
    spawnTimer -= dt;
    if (spawnTimer <= 0 && items.length < 9) {
      spawnTimer = 1.05;
      spawnItem();
    }

    // Collect & expire items
    for (const it of items) {
      it.life -= dt;
      if (Math.hypot(collector.x - it.x, collector.y - it.y) < collector.r + 19) {
        it.life = -1;
        collected += 1;
        if (it.kind === 'bottle') { bottles += 1; euroDisplayed += 0.25; }
        else if (it.kind === 'can') { cans += 1; euroDisplayed += 0.5; }
        else { receipts += 1; euroDisplayed += 25; }
        safeSound(deps, 'playCoin');
      }
    }
    items = items.filter((it) => it.life > 0);

    shell.setBadges([
      { text: `⏱ ${Math.max(0, DURATION - elapsed).toFixed(1)}s`, tone: DURATION - elapsed < 5 ? 'rose' : 'ocean' },
      { text: `♻️ ${collected} / 6 Stück`, tone: collected >= 6 ? 'emerald' : 'amber' },
      { text: `💶 ${euroDisplayed.toFixed(2)} €`, tone: euroDisplayed >= 120 ? 'emerald' : 'amber' },
    ]);

    if (elapsed >= DURATION) {
      finishGame(collected >= 6 || euroDisplayed >= 120);
    }
  }

  function render(nowSec) {
    // Evening festival sky backdrop
    const sky = ctx.createLinearGradient(0, 0, 0, 165);
    sky.addColorStop(0, '#0f172a');
    sky.addColorStop(1, '#312e81');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, CW, 165);

    // Asphalt festival courtyard
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 155, CW, CH - 155);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, 155, CW, 14);

    // Stacked colorful shipping containers in background
    const drawBgCont = (x, y, w, h, c1, c2) => {
      ctx.fillStyle = c1;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      rr(ctx, x, y, w, h, 3);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = c2;
      ctx.lineWidth = 2;
      for (let rx = x + 10; rx < x + w - 8; rx += 12) {
        ctx.beginPath();
        ctx.moveTo(rx, y + 4);
        ctx.lineTo(rx, y + h - 4);
        ctx.stroke();
      }
    };
    drawBgCont(18, 92, 180, 68, '#0d9488', '#0f766e');
    drawBgCont(202, 92, 175, 68, '#db2777', '#9d174d');
    drawBgCont(540, 92, 200, 68, '#eab308', '#a16207');
    drawBgCont(385, 96, 150, 64, '#2563eb', '#1e40af');

    // Elevated silver-blue Munich U-Bahn wagon perched on top!
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    rr(ctx, 130, 26, 460, 72, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(132, 68, 456, 22);
    ctx.strokeRect(132, 68, 456, 22);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i === 2 ? '#bae6fd' : '#fde047';
      rr(ctx, 158 + i * 68, 38, 48, 24, 4);
      ctx.fill();
      ctx.stroke();
    }

    // Warm string lights draped over the yard
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, 118);
    ctx.quadraticCurveTo(380, 162, CW, 112);
    ctx.stroke();
    const bCols = ['#fde047', '#f472b6', '#2dd4bf', '#fb923c', '#38bdf8'];
    for (let i = 0; i < 15; i++) {
      const t = (i + 0.5) / 15;
      const bx = t * CW;
      const by = (1 - t) * (1 - t) * 118 + 2 * (1 - t) * t * 162 + t * t * 112;
      ctx.fillStyle = 'rgba(253, 224, 71, 0.3)';
      ctx.beginPath();
      ctx.arc(bx, by + 3, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = bCols[i % bCols.length];
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(bx, by + 3, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Puddles
    for (const pd of puddles) {
      ctx.fillStyle = '#0284c7';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(pd.x, pd.y, pd.rx, pd.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(pd.x - 8, pd.y - 4, pd.rx * 0.45, pd.ry * 0.35, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Collectibles
    for (const it of items) {
      const by = it.y + Math.sin(nowSec * 4 + it.bob) * 4;
      ctx.save();
      ctx.translate(it.x, by);
      ctx.fillStyle = 'rgba(9, 13, 22, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 14, 12, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      if (it.kind === 'bottle') {
        ctx.fillStyle = '#4ade80';
        rr(ctx, -6, -8, 12, 20, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillRect(-3, -15, 6, 8);
        ctx.strokeRect(-3, -15, 6, 8);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(-5, -1, 10, 6);
      } else if (it.kind === 'can') {
        ctx.fillStyle = '#38bdf8';
        rr(ctx, -8, -10, 16, 22, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-7, -10, 14, 4);
      } else {
        // Golden Pfandbon receipt
        ctx.fillStyle = 'rgba(250, 204, 21, 0.42)';
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        rr(ctx, -11, -13, 22, 26, 3);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-6, -5);
        ctx.lineTo(6, -5);
        ctx.moveTo(-6, 1);
        ctx.lineTo(6, 1);
        ctx.moveTo(-6, 7);
        ctx.lineTo(3, 7);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Rival collectors
    for (const rv of rivals) {
      ctx.save();
      ctx.translate(rv.x, rv.y);
      ctx.fillStyle = 'rgba(9, 13, 22, 0.3)';
      ctx.beginPath();
      ctx.ellipse(0, 16, 18, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rv.shirt;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      rr(ctx, -14, -10, 28, 24, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f1c27d';
      ctx.beginPath();
      ctx.arc(0, -16, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, -18, 11.5, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Player collector
    ctx.save();
    ctx.translate(collector.x, collector.y);
    if (stumbleTimer > 0 && Math.floor(nowSec * 14) % 2 === 0) ctx.globalAlpha = 0.65;
    ctx.fillStyle = 'rgba(9, 13, 22, 0.32)';
    ctx.beginPath();
    ctx.ellipse(0, 18, 20, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    // Tote bag on side
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    rr(ctx, collector.facing * 12 - 7, -4, 14, 16, 3);
    ctx.fill();
    ctx.stroke();
    // Body
    ctx.fillStyle = meta.outfit;
    rr(ctx, -15, -10, 30, 26, 8);
    ctx.fill();
    ctx.stroke();
    drawCanvasCharHead(ctx, 0, -19, 13, meta, true);
    ctx.restore();

    // Compact bottom progress bar
    ctx.fillStyle = 'rgba(9, 13, 22, 0.85)';
    rr(ctx, 18, 14, 246, 30, 9);
    ctx.fill();
    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 13px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`♻️ ${collected}/6  ·  💶 ${euroDisplayed.toFixed(2)} €  ·  ${Math.max(0, DURATION - elapsed).toFixed(1)}s`, 30, 29);
  }

  function loop(ts) {
    if (destroyed) return;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastT) / 1000));
    lastT = ts;
    update(dt);
    render(ts / 1000);
    if (!ended) rafId = requestAnimationFrame(loop);
  }

  function cleanup() {
    if (destroyed) return;
    destroyed = true;
    cancelAnimationFrame(rafId);
    readyOverlay?.destroy?.();
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerdown', onPointerDown);
    if (typeof window !== 'undefined' && window.__PLF_PFANDBON_STATE__ === hook) {
      delete window.__PLF_PFANDBON_STATE__;
    }
    shell.destroy();
  }

  rafId = requestAnimationFrame(loop);
  return cleanup;
}

// ===========================================================================
// 3. SONEBITE HANDSTAND CLASS (Schwabing Dance Studio)
// ===========================================================================

export function launchHandstandMini(container, player, deps, onFinish) {
  const meta = getPlayerMeta(player);
  const DURATION = 20;
  const MAX_FAIL_ANGLE = 1.02; // ~58 deg
  let destroyed = false;
  let ended = false;
  let exitDispatched = false;
  let rafId = 0;
  let lastT = performance.now();
  let readyOverlay = null;

  let elapsed = 0;
  let angle = 0.04; // radians from vertical
  let angVel = 0;
  let stability = 30;
  let maxAngle = 0;
  let gustForce = 0;
  let gustTimer = 2.0;

  let holdLeft = false;
  let holdRight = false;
  let pointerDir = 0;

  const hasHostAbort = hasHostAbortFor(container);

  const shell = mountComicStageShell(container, {
    title: '🤸 SoneBite Handstand-Kurs',
    subtitle: 'Schwabing · Halte im Spiegel-Studio perfekt die Balance!',
    badges: [
      { text: '⏱ 20.0s', tone: 'ocean' },
      { text: '⚖️ Stabilität 30%', tone: 'emerald' },
    ],
    controlsHint: '[A / D] oder [← / →] (bzw. linke/rechte Bildhälfte klicken): Ausbalancieren · [ESC] Abbrechen',
    accent: '#8b5cf6',
    onAbort: () => handleAbort(),
    hasHostAbort,
  });

  const { stageWrap, canvas, ctx } = mountStageCanvas(shell, 'hs-canvas', '#1e1b4b');

  const hook = {
    get timer() { return Math.max(0, DURATION - elapsed); },
    get angle() { return Number(angle.toFixed(3)); },
    get stability() { return Math.round(stability); },
    get ended() { return ended; },
    get readyWaiting() { return Boolean(readyOverlay?.isWaiting?.()); },
    forceFinish(won = true) {
      if (ended || destroyed) return;
      readyOverlay?.destroy?.();
      if (won) stability = Math.max(stability, 100);
      else angle = MAX_FAIL_ANGLE;
      finishGame(Boolean(won));
    },
  };
  if (typeof window !== 'undefined') window.__PLF_HANDSTAND_STATE__ = hook;

  function dispatchFinishOnce(payload) {
    if (exitDispatched || destroyed) return;
    exitDispatched = true;
    cleanup();
    if (typeof onFinish === 'function') onFinish(payload);
  }

  function handleAbort() {
    if (ended || destroyed) return;
    ended = true;
    dispatchFinishOnce({ won: false, aborted: true, stability: Math.round(stability), duration: elapsed, maxAngle, bonusStrength: 0, bonusCharm: 0 });
  }

  function finishGame(won) {
    if (ended || destroyed) return;
    ended = true;
    safeSound(deps, won ? 'playWin' : 'playLose');
    const st = Math.round(stability);
    shell.setBadges([
      { text: `⏱ ${Math.max(0, DURATION - elapsed).toFixed(1)}s`, tone: 'ocean' },
      { text: `⚖️ Stabilität ${st}%`, tone: won ? 'emerald' : 'rose' },
    ]);
    showCenteredShellResult(shell, {
      won,
      stampText: won ? 'PERFEKTE LINIE!' : 'UMGEKIPPT',
      summary: won
        ? `Coach Alina applaudiert! ${elapsed.toFixed(1)} s sauber im Handstand gehalten (${st}% Stabilität).`
        : `Zu weit gekippt nach ${elapsed.toFixed(1)} s – knapp vorbei!`,
      details: won ? 'Belohnung: 💪 +12 Kraft & ✨ +8 Charme' : 'Tipp: Mit kurzen Gegen-Impulsen gegen die Windböe steuern!',
      exitLabel: '🚪 EXIT / Weiter [ENTER]',
      onExit: () => dispatchFinishOnce({
        won,
        aborted: false,
        stability: st,
        duration: Number(elapsed.toFixed(1)),
        maxAngle: Number(maxAngle.toFixed(2)),
        bonusStrength: won ? 12 : 0,
        bonusCharm: won ? 8 : 0,
      }),
    });
  }

  readyOverlay = mountReadyOverlay(stageWrap, {
    title: 'SoneBite Handstand-Kurs',
    badge: 'TANZSTUDIO · 20 SEK',
    playerColor: meta.color,
    playerLabel: `${meta.label}: BALANCE AUF DER MATTE`,
    rewardText: 'Sieg: 💪 +12 Kraft & ✨ +8 Charme',
    accentColor: '#a78bfa',
    controls: [
      'A / D oder ← / →: Gegenlenken',
      'Klicken/Halten links oder rechts im Studio',
      '100 % Stabilität oder 20 s Balance gewinnt!',
    ],
    onStart: () => { lastT = performance.now(); },
  });

  function onKeyDown(e) {
    if (ended || destroyed || readyOverlay?.isWaiting?.()) return;
    if (e.key === 'Escape') { e.preventDefault(); handleAbort(); return; }
    const k = e.key.toLowerCase();
    if (k === 'a' || k === 'arrowleft') { e.preventDefault(); holdLeft = true; }
    if (k === 'd' || k === 'arrowright') { e.preventDefault(); holdRight = true; }
  }
  function onKeyUp(e) {
    const k = e.key.toLowerCase();
    if (k === 'a' || k === 'arrowleft') holdLeft = false;
    if (k === 'd' || k === 'arrowright') holdRight = false;
  }
  function onPointerDown(e) {
    if (ended || destroyed || readyOverlay?.isWaiting?.()) return;
    const p = getCanvasPointer(canvas, e.clientX, e.clientY);
    pointerDir = p.x < CW / 2 ? -1 : 1;
  }
  function onPointerMove(e) {
    if (pointerDir === 0 || ended || destroyed || readyOverlay?.isWaiting?.()) return;
    const p = getCanvasPointer(canvas, e.clientX, e.clientY);
    pointerDir = p.x < CW / 2 ? -1 : 1;
  }
  function onPointerUp() { pointerDir = 0; }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);

  function update(dt) {
    if (ended || readyOverlay?.isWaiting?.()) return;
    elapsed += dt;

    // Gentle studio AC breeze gusts
    gustTimer -= dt;
    if (gustTimer <= 0) {
      gustTimer = 2.2 + Math.random() * 1.6;
      gustForce = (Math.random() < 0.5 ? -1 : 1) * (0.38 + Math.random() * 0.42);
    }
    gustForce *= Math.pow(0.75, dt);

    const input = (holdRight ? 1 : 0) - (holdLeft ? 1 : 0) + pointerDir;
    // Inverted pendulum torque
    const gravityTorque = Math.sin(angle) * 2.15;
    const controlTorque = clamp(input, -1, 1) * 3.15;

    angVel += (gravityTorque + gustForce + controlTorque) * dt;
    angVel *= Math.pow(0.24, dt);
    angle += angVel * dt;
    maxAngle = Math.max(maxAngle, Math.abs(angle));

    const balanced = Math.abs(angle) < 0.34;
    if (balanced) {
      stability = clamp(stability + 9.2 * dt, 0, 100);
    } else {
      stability = clamp(stability - 7.5 * dt, 0, 100);
    }

    shell.setBadges([
      { text: `⏱ ${Math.max(0, DURATION - elapsed).toFixed(1)}s`, tone: DURATION - elapsed < 5 ? 'rose' : 'ocean' },
      { text: `⚖️ Stabilität ${Math.round(stability)}%`, tone: balanced ? 'emerald' : 'amber' },
    ]);

    if (Math.abs(angle) >= MAX_FAIL_ANGLE) {
      finishGame(false);
    } else if (stability >= 100 || elapsed >= DURATION) {
      finishGame(true);
    }
  }

  function drawHandstandFigure(ctx, cx, floorY, ang, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, floorY);
    ctx.rotate(ang);

    ctx.lineCap = 'round';
    // Hands on mat
    ctx.fillStyle = meta.skin;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    for (const hx of [-18, 18]) {
      ctx.beginPath();
      ctx.arc(hx, -4, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Arms up to shoulders
    ctx.strokeStyle = INK;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(-18, -6);
    ctx.lineTo(-14, -56);
    ctx.moveTo(18, -6);
    ctx.lineTo(14, -56);
    ctx.stroke();
    ctx.strokeStyle = meta.skin;
    ctx.lineWidth = 9;
    ctx.stroke();

    // Head looking slightly down between arms
    ctx.fillStyle = meta.skin;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, -40, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = meta.hair;
    ctx.beginPath();
    ctx.arc(0, -34, 14, 0.15, Math.PI - 0.15);
    ctx.fill();
    ctx.stroke();

    // Torso
    ctx.fillStyle = meta.outfit;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    rr(ctx, -17, -112, 34, 58, 10);
    ctx.fill();
    ctx.stroke();

    // Legs in athletic V split upward
    ctx.strokeStyle = INK;
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.moveTo(-9, -110);
    ctx.lineTo(-22, -182);
    ctx.moveTo(9, -110);
    ctx.lineTo(22, -182);
    ctx.stroke();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 11;
    ctx.stroke();

    // Sneakers pointing at ceiling
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    for (const sx of [-24, 24]) {
      rr(ctx, sx - 10, -196, 20, 12, 5);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  function render() {
    // Sunlit Schwabing dance studio back wall
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(0, 0, CW, 275);

    // Tall mirror wall
    for (let i = 0; i < 4; i++) {
      const mx = 46 + i * 172;
      ctx.fillStyle = '#e0f2fe';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 3;
      rr(ctx, mx, 34, 152, 224, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
      ctx.beginPath();
      ctx.moveTo(mx + 12, 38);
      ctx.lineTo(mx + 46, 38);
      ctx.lineTo(mx + 6, 178);
      ctx.closePath();
      ctx.fill();
    }

    // Studio mirror reflection (slightly soft, offset behind)
    drawHandstandFigure(ctx, 380, 252, angle * 0.85, 0.24);

    // Ballet barre
    ctx.fillStyle = '#78350f';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.fillRect(20, 202, CW - 40, 10);
    ctx.strokeRect(20, 202, CW - 40, 10);

    // Blue-violet spotlights from ceiling
    const sp1 = ctx.createLinearGradient(210, 0, 120, CH);
    sp1.addColorStop(0, 'rgba(139, 92, 246, 0.34)');
    sp1.addColorStop(1, 'rgba(139, 92, 246, 0)');
    ctx.fillStyle = sp1;
    ctx.beginPath();
    ctx.moveTo(190, 0);
    ctx.lineTo(60, CH);
    ctx.lineTo(350, CH);
    ctx.closePath();
    ctx.fill();

    const sp2 = ctx.createLinearGradient(550, 0, 640, CH);
    sp2.addColorStop(0, 'rgba(56, 189, 248, 0.3)');
    sp2.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = sp2;
    ctx.beginPath();
    ctx.moveTo(570, 0);
    ctx.lineTo(410, CH);
    ctx.lineTo(700, CH);
    ctx.closePath();
    ctx.fill();

    // Warm oak parquet floor
    ctx.fillStyle = '#d97706';
    ctx.fillRect(0, 265, CW, CH - 265);
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.8;
    for (let y = 285; y < CH; y += 22) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CW, y);
      ctx.stroke();
    }
    for (let x = 0; x < CW + 80; x += 68) {
      ctx.beginPath();
      ctx.moveTo(x, 265);
      ctx.lineTo(x - 42, CH);
      ctx.stroke();
    }

    // Violet studio mat
    ctx.fillStyle = '#7c3aed';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    rr(ctx, 260, 298, 240, 42, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    rr(ctx, 274, 305, 212, 10, 4);
    ctx.fill();

    // Ideal vertical balance guide arc
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.5)';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(380, 316);
    ctx.lineTo(380, 108);
    ctx.stroke();
    ctx.setLineDash([]);

    // Active handstand character
    drawHandstandFigure(ctx, 380, 320, angle, 1);

    // Subtle breeze gust indicator arrow
    if (Math.abs(gustForce) > 0.14) {
      const dir = gustForce > 0 ? 1 : -1;
      const gx = dir > 0 ? 120 : CW - 120;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(gx - dir * 32, 162);
      ctx.lineTo(gx + dir * 28, 162);
      ctx.moveTo(gx + dir * 16, 152);
      ctx.lineTo(gx + dir * 28, 162);
      ctx.lineTo(gx + dir * 16, 172);
      ctx.stroke();
    }

    // Top stability meter
    const bx = 190;
    const by = 18;
    const bw = 380;
    const bh = 22;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    rr(ctx, bx, by, bw, bh, 11);
    ctx.fill();
    ctx.stroke();

    const fillColor = Math.abs(angle) < 0.34 ? '#10b981' : '#f59e0b';
    ctx.fillStyle = fillColor;
    rr(ctx, bx + 3, by + 3, Math.max(8, (bw - 6) * (stability / 100)), bh - 6, 8);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 12px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`STABILITÄT: ${Math.round(stability)}%  ·  ZEIT: ${Math.max(0, DURATION - elapsed).toFixed(1)}s`, bx + bw / 2, by + bh / 2 + 0.5);

    // Bottom tilt meter
    const tx = 210;
    const ty = 358;
    const tw = 340;
    const th = 22;
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    rr(ctx, tx, ty, tw, th, 11);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(16, 185, 129, 0.55)';
    rr(ctx, tx + tw * 0.33, ty + 3, tw * 0.34, th - 6, 7);
    ctx.fill();
    const norm = clamp((angle / MAX_FAIL_ANGLE) * 0.5 + 0.5, 0.03, 0.97);
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(tx + norm * tw, ty + th / 2, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  function loop(ts) {
    if (destroyed) return;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastT) / 1000));
    lastT = ts;
    update(dt);
    render();
    if (!ended) rafId = requestAnimationFrame(loop);
  }

  function cleanup() {
    if (destroyed) return;
    destroyed = true;
    cancelAnimationFrame(rafId);
    readyOverlay?.destroy?.();
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    if (typeof window !== 'undefined' && window.__PLF_HANDSTAND_STATE__ === hook) {
      delete window.__PLF_HANDSTAND_STATE__;
    }
    shell.destroy();
  }

  rafId = requestAnimationFrame(loop);
  return cleanup;
}

// ===========================================================================
// 4. THERME ERDING: SPANNER ABWEHREN (Palm Lagoon Splash Defense)
// ===========================================================================

export function launchThermeSpannerMini(container, player, deps, onFinish) {
  const meta = getPlayerMeta(player);
  const DURATION = 25;
  const GOAL_SCORE = 75;
  let destroyed = false;
  let ended = false;
  let exitDispatched = false;
  let rafId = 0;
  let lastT = performance.now();
  let readyOverlay = null;

  let elapsed = 0;
  let score = 0;
  let peepersCaught = 0;
  let guestsSplashed = 0;

  const keys = new Set();
  const aim = { x: CW / 2, y: CH / 2 };
  let splashFx = [];
  let spawnTimer = 0.55;

  // 6 natural cover spots behind palms, steam clouds, sauna doors & poolbar
  const spots = [
    { x: 112, y: 232, label: 'palm' },
    { x: 255, y: 205, label: 'sauna' },
    { x: 405, y: 215, label: 'steam' },
    { x: 545, y: 202, label: 'palm' },
    { x: 652, y: 248, label: 'slide' },
    { x: 332, y: 288, label: 'umbrella' },
  ];

  // Active pop-ups occupying spots
  let popups = [];

  function spawnPopup() {
    const occupied = new Set(popups.map((p) => p.spotIdx));
    const free = spots.map((_, i) => i).filter((i) => !occupied.has(i));
    if (free.length === 0) return;
    const spotIdx = free[Math.floor(Math.random() * free.length)];
    const isPeeper = Math.random() < 0.68;
    popups.push({
      spotIdx,
      x: spots[spotIdx].x,
      y: spots[spotIdx].y,
      isPeeper,
      life: isPeeper ? 2.55 : 2.35,
      maxLife: isPeeper ? 2.55 : 2.35,
      hit: false,
      propType: Math.random() < 0.5 ? 'binoculars' : 'phone',
    });
  }

  // Seed two initial silhouettes
  spawnPopup();
  spawnPopup();

  const hasHostAbort = hasHostAbortFor(container);

  const shell = mountComicStageShell(container, {
    title: '👀 Therme Erding: Spanner abwehren!',
    subtitle: 'Palmenlagune · Wasserstrahl auf Spanner – Gäste verschonen!',
    badges: [
      { text: '⏱ 25.0s', tone: 'ocean' },
      { text: `🎯 0 / ${GOAL_SCORE} Pkt`, tone: 'emerald' },
    ],
    controlsHint: '[Maus] Zielen & Klick ODER [WASD/Pfeile] + [SPACE/ENTER]: Wasserstrahl · [ESC] Abbrechen',
    accent: '#0284c7',
    onAbort: () => handleAbort(),
    hasHostAbort,
  });

  const { stageWrap, canvas, ctx } = mountStageCanvas(shell, 'te-canvas', '#0369a1');
  canvas.style.cursor = 'crosshair';

  const hook = {
    get timer() { return Math.max(0, DURATION - elapsed); },
    get score() { return score; },
    get peepersCaught() { return peepersCaught; },
    get ended() { return ended; },
    get readyWaiting() { return Boolean(readyOverlay?.isWaiting?.()); },
    forceFinish(won = true) {
      if (ended || destroyed) return;
      readyOverlay?.destroy?.();
      if (won) {
        score = Math.max(score, GOAL_SCORE);
        peepersCaught = Math.max(peepersCaught, 5);
      } else {
        score = Math.min(score, 20);
      }
      finishGame(Boolean(won));
    },
  };
  if (typeof window !== 'undefined') window.__PLF_THERME_STATE__ = hook;

  function dispatchFinishOnce(payload) {
    if (exitDispatched || destroyed) return;
    exitDispatched = true;
    cleanup();
    if (typeof onFinish === 'function') onFinish(payload);
  }

  function handleAbort() {
    if (ended || destroyed) return;
    ended = true;
    dispatchFinishOnce({ won: false, aborted: true, score, peepersCaught, guestsSplashed, cashPrize: 0, bonusCharm: 0, bonusLove: 0 });
  }

  function finishGame(won) {
    if (ended || destroyed) return;
    ended = true;
    safeSound(deps, won ? 'playWin' : 'playLose');
    shell.setBadges([
      { text: `⏱ ${Math.max(0, DURATION - elapsed).toFixed(1)}s`, tone: 'ocean' },
      { text: `🎯 ${score} / ${GOAL_SCORE} Pkt`, tone: won ? 'emerald' : 'rose' },
    ]);
    showCenteredShellResult(shell, {
      won,
      stampText: won ? 'LAGUNE SICHER!' : 'ZU WENIG PUNKTE',
      summary: won
        ? `${peepersCaught} Spanner verjagt! ${score} Punkte erreicht (${guestsSplashed} Gäste versehentlich erwischt).`
        : `Nur ${score} Punkte – Ziel waren ${GOAL_SCORE} Punkte.`,
      details: won ? 'Belohnung: +180 € 💚 · +10 ✨ Charme · +210 ❤️' : 'Tipp: Achte auf Fernglas/Handy bei Spannern – Gäste tragen Sonnenbrille!',
      exitLabel: '🚪 EXIT / Weiter [ENTER]',
      onExit: () => dispatchFinishOnce({
        won,
        aborted: false,
        score,
        peepersCaught,
        guestsSplashed,
        cashPrize: won ? 180 : 0,
        bonusCharm: won ? 10 : 0,
        bonusLove: won ? 210 : 0,
      }),
    });
  }

  readyOverlay = mountReadyOverlay(stageWrap, {
    title: 'Therme Erding: Spanner abwehren!',
    badge: 'PALMENLAGUNE · 25 SEK',
    playerColor: meta.color,
    playerLabel: `${meta.label}: BADEMEISTER-ASSISTENZ`,
    rewardText: 'Sieg: +180 € 💚 · +10 ✨ · +210 ❤️',
    accentColor: '#2dd4bf',
    controls: [
      'Maus zielen + Klick (oder WASD/Pfeile + SPACE)',
      'Spanner mit Fernglas/Handy: +15 Pkt',
      'Entspannte Gäste verschonen: -10 Pkt',
    ],
    onStart: () => { lastT = performance.now(); },
  });

  function fireSplash() {
    if (ended || destroyed || readyOverlay?.isWaiting?.()) return;
    splashFx.push({ x: aim.x, y: aim.y, r: 10, alpha: 1, color: '#38bdf8' });

    for (const p of popups) {
      if (p.hit) continue;
      if (Math.hypot(aim.x - p.x, aim.y - p.y) <= 44) {
        p.hit = true;
        if (p.isPeeper) {
          score += 15;
          peepersCaught += 1;
          safeSound(deps, 'playCoin');
          splashFx.push({ x: p.x, y: p.y - 24, r: 14, alpha: 1, color: '#34d399', text: '+15' });
        } else {
          score = Math.max(0, score - 10);
          guestsSplashed += 1;
          safeSound(deps, 'playHit');
          splashFx.push({ x: p.x, y: p.y - 24, r: 14, alpha: 1, color: '#fb7185', text: '-10' });
        }
        break;
      }
    }
  }

  function onKeyDown(e) {
    if (ended || destroyed || readyOverlay?.isWaiting?.()) return;
    if (e.key === 'Escape') { e.preventDefault(); handleAbort(); return; }
    const k = e.key.toLowerCase();
    keys.add(k);
    if (k === ' ' || k === 'enter') {
      e.preventDefault();
      if (!e.repeat) fireSplash();
    } else if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      e.preventDefault();
    }
  }
  function onKeyUp(e) { keys.delete(e.key.toLowerCase()); }
  function onPointerMove(e) {
    if (ended || destroyed) return;
    const p = getCanvasPointer(canvas, e.clientX, e.clientY);
    aim.x = p.x;
    aim.y = p.y;
  }
  function onPointerDown(e) {
    if (ended || destroyed || readyOverlay?.isWaiting?.()) return;
    const p = getCanvasPointer(canvas, e.clientX, e.clientY);
    aim.x = p.x;
    aim.y = p.y;
    fireSplash();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);

  function update(dt) {
    for (const fx of splashFx) {
      fx.r += 95 * dt;
      fx.alpha -= 1.8 * dt;
    }
    splashFx = splashFx.filter((f) => f.alpha > 0.02);

    if (ended || readyOverlay?.isWaiting?.()) return;
    elapsed += dt;

    // Keyboard crosshair move
    let dx = 0;
    let dy = 0;
    if (keys.has('w') || keys.has('arrowup')) dy -= 1;
    if (keys.has('s') || keys.has('arrowdown')) dy += 1;
    if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
    if (keys.has('d') || keys.has('arrowright')) dx += 1;
    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      aim.x = clamp(aim.x + (dx / len) * 340 * dt, 24, CW - 24);
      aim.y = clamp(aim.y + (dy / len) * 340 * dt, 24, CH - 24);
    }

    spawnTimer -= dt;
    if (spawnTimer <= 0 && popups.length < 4) {
      spawnTimer = 0.85;
      spawnPopup();
    }

    for (const p of popups) {
      p.life -= dt * (p.hit ? 4.5 : 1);
    }
    popups = popups.filter((p) => p.life > 0);

    shell.setBadges([
      { text: `⏱ ${Math.max(0, DURATION - elapsed).toFixed(1)}s`, tone: DURATION - elapsed < 5 ? 'rose' : 'ocean' },
      { text: `🎯 ${score} / ${GOAL_SCORE} Pkt`, tone: score >= GOAL_SCORE ? 'emerald' : 'amber' },
      { text: `👀 ${peepersCaught}`, tone: 'emerald' },
    ]);

    if (elapsed >= DURATION) {
      finishGame(score >= GOAL_SCORE);
    }
  }

  function render(nowSec) {
    // Tropical glass cupola backdrop
    const domeGrad = ctx.createLinearGradient(0, 0, 0, 235);
    domeGrad.addColorStop(0, '#0284c7');
    domeGrad.addColorStop(0.55, '#38bdf8');
    domeGrad.addColorStop(1, '#ccfbf1');
    ctx.fillStyle = domeGrad;
    ctx.fillRect(0, 0, CW, 235);

    // Glass dome arch ribs
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 4;
    for (const rx of [120, 260, 380, 500, 640]) {
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.quadraticCurveTo(380, 68, rx, 225);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, 96);
    ctx.lineTo(CW, 96);
    ctx.stroke();

    // Wooden sauna doors at back terrace
    ctx.fillStyle = '#92400e';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    rr(ctx, 210, 146, 92, 92, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde68a';
    rr(ctx, 228, 162, 56, 36, 4);
    ctx.fill();
    ctx.stroke();

    // Colorful waterslide curve on right
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 36;
    ctx.beginPath();
    ctx.moveTo(740, 74);
    ctx.bezierCurveTo(610, 96, 700, 178, 608, 228);
    ctx.stroke();
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 26;
    ctx.stroke();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 8;
    ctx.setLineDash([16, 14]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Turquoise lagoon water with sunlit ripples
    const poolGrad = ctx.createLinearGradient(0, 220, 0, CH);
    poolGrad.addColorStop(0, '#5eead4');
    poolGrad.addColorStop(0.45, '#06b6d4');
    poolGrad.addColorStop(1, '#0369a1');
    ctx.fillStyle = poolGrad;
    ctx.fillRect(0, 225, CW, CH - 225);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 12; i++) {
      const rx = ((i * 86 + nowSec * 18) % (CW + 120)) - 60;
      const ry = 250 + (i % 5) * 28;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.quadraticCurveTo(rx + 28, ry - 5, rx + 56, ry);
      ctx.stroke();
    }

    // Active popups (Peepers vs Relaxed Guests)
    for (const p of popups) {
      const popScale = p.hit ? 0.72 : Math.min(1, (p.maxLife - p.life) * 6 + 0.3);
      ctx.save();
      ctx.translate(p.x, p.y - popScale * 12);
      ctx.scale(popScale, popScale);
      if (p.hit) ctx.globalAlpha = 0.5;

      // Shoulders
      ctx.fillStyle = p.isPeeper ? '#1e293b' : '#f472b6';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      rr(ctx, -20, 4, 40, 26, 8);
      ctx.fill();
      ctx.stroke();

      // Head
      ctx.fillStyle = '#f5cba7';
      ctx.beginPath();
      ctx.arc(0, -10, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (p.isPeeper) {
        // Dark sneaky beanie
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(0, -14, 17.5, Math.PI, 0);
        ctx.fill();
        ctx.stroke();

        // Obvious binoculars or raised phone!
        if (p.propType === 'binoculars') {
          ctx.fillStyle = '#334155';
          ctx.beginPath();
          ctx.arc(-8, -8, 7.5, 0, Math.PI * 2);
          ctx.arc(8, -8, 7.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(-8, -8, 3.8, 0, Math.PI * 2);
          ctx.arc(8, -8, 3.8, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = '#1e293b';
          rr(ctx, 10, -24, 16, 26, 3);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(18, -16, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Relaxed normal guest with bright sunglasses & cheerful smile
        ctx.fillStyle = '#0ea5e9';
        rr(ctx, -13, -15, 11, 8, 2);
        ctx.fill();
        ctx.stroke();
        rr(ctx, 2, -15, 11, 8, 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -5, 6, 0.2, Math.PI - 0.2);
        ctx.stroke();
        // Little cocktail glass
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.moveTo(-26, -2);
        ctx.lineTo(-16, -2);
        ctx.lineTo(-21, 9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Foreground cover palms & poolbar umbrella
    drawPalmTree(ctx, 88, 276, 0.9, 0.2, nowSec * 1.1);
    drawPalmTree(ctx, 565, 250, 0.85, -0.25, nowSec * 1.0 + 1.4);

    // Poolbar umbrella covering middle spot base
    ctx.save();
    ctx.translate(332, 316);
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, -6, 34, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(-14, -6);
    ctx.lineTo(0, -40);
    ctx.lineTo(14, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Soft steam cloud at center back
    ctx.fillStyle = 'rgba(240, 253, 250, 0.72)';
    for (const [ox, oy, r] of [[-22, 0, 20], [0, -8, 24], [22, 2, 18]]) {
      ctx.beginPath();
      ctx.arc(405 + ox + Math.sin(nowSec + ox) * 3, 232 + oy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Splash effects & floating score tags
    for (const fx of splashFx) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, fx.alpha);
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, fx.r, 0, Math.PI * 2);
      ctx.stroke();
      if (fx.text) {
        ctx.fillStyle = fx.color;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.font = '900 18px "Space Grotesk", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText(fx.text, fx.x, fx.y - fx.r * 0.5);
        ctx.fillText(fx.text, fx.x, fx.y - fx.r * 0.5);
      }
      ctx.restore();
    }

    // Water-jet crosshair
    ctx.save();
    ctx.translate(aim.x, aim.y);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-27, 0);
    ctx.lineTo(-12, 0);
    ctx.moveTo(12, 0);
    ctx.lineTo(27, 0);
    ctx.moveTo(0, -27);
    ctx.lineTo(0, -12);
    ctx.moveTo(0, 12);
    ctx.lineTo(0, 27);
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Compact top-left HUD pill
    ctx.fillStyle = 'rgba(9, 13, 22, 0.85)';
    rr(ctx, 16, 14, 240, 30, 9);
    ctx.fill();
    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 13px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`🎯 ${score}/${GOAL_SCORE} Pkt  ·  👀 ${peepersCaught}  ·  ${Math.max(0, DURATION - elapsed).toFixed(1)}s`, 28, 29);
  }

  function loop(ts) {
    if (destroyed) return;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastT) / 1000));
    lastT = ts;
    update(dt);
    render(ts / 1000);
    if (!ended) rafId = requestAnimationFrame(loop);
  }

  function cleanup() {
    if (destroyed) return;
    destroyed = true;
    cancelAnimationFrame(rafId);
    readyOverlay?.destroy?.();
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerdown', onPointerDown);
    if (typeof window !== 'undefined' && window.__PLF_THERME_STATE__ === hook) {
      delete window.__PLF_THERME_STATE__;
    }
    shell.destroy();
  }

  rafId = requestAnimationFrame(loop);
  return cleanup;
}
