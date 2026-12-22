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
// 4. THERME ERDING: 360° LAGUNEN-BODYGUARD BOUNCER (Palm Lagoon Defense)
// ===========================================================================

export function launchThermeSpannerMini(container, player, deps, onFinish) {
  const TE_W = 800;
  const TE_H = 460;
  const CX = TE_W / 2;
  const CY = TE_H / 2;
  const DURATION = 32;
  const GOAL_BOUNCES = 14;
  const PARTNER_HIT_RADIUS = 36;
  const PLAYER_RADIUS = 23;
  const WAVE_RADIUS = 105;
  const WAVE_COOLDOWN = 1.4;
  const POOL_PAD_X = 28;
  const POOL_PAD_TOP = 64;
  const POOL_PAD_BOTTOM = 26;

  const meta = getPlayerMeta(player);
  const playerId = player?.id || player?.playerId || (meta.isMausi ? 'mausi' : 'prollo');
  const partnerIsAnni = playerId === 'prollo' || (!meta.isMausi && playerId !== 'mausi');
  const partnerName = partnerIsAnni ? 'Anni' : 'Tobi';
  const playerAccent = meta.isMausi ? '#f472b6' : '#facc15';
  const playerRingOuter = meta.isMausi ? '#fb7185' : '#fde047';
  const playerRingStripe = meta.isMausi ? '#a3e635' : '#22d3ee';

  let destroyed = false;
  let closeBrief = null;
  let innerCleanup = null;

  function startStage() {
    if (destroyed) return () => {};

    let stageDestroyed = false;
    let ended = false;
    let exitDispatched = false;
    let rafId = 0;
    let lastT = performance.now();
    let readyOverlay = null;

    let elapsed = 0;
    let score = 0;
    let peepersCaught = 0;
    let bouncedCount = 0;
    let partnerCalm = 100;
    let combo = 0;
    let comboTimer = 0;
    let chainBounces = 0;
    let traysCollected = 0;
    let shakeTime = 0;
    let shakeMag = 0;
    let partnerFlash = 0;
    let partnerHealFlash = 0;

    let waveCd = 0;
    let dashTimer = 0;
    let dashVx = 0;
    let dashVy = 0;
    let spawnTimer = 0.7;
    let trayTimer = 6.8;
    let peeperIdSeq = 1;

    const keys = new Set();
    let pointerActive = false;
    const pointerTarget = { x: CX + 92, y: CY + 12 };

    const pl = {
      x: CX + 96,
      y: CY + 18,
      vx: 0,
      vy: 0,
      angle: -Math.PI * 0.12,
      swimPhase: 0,
    };

    const peepers = [];
    const trays = [];
    const particles = [];
    const waves = [];
    const popups = [];

    const SWIMWEAR_COLORS = ['#f97316', '#8b5cf6', '#ef4444', '#14b8a6', '#eab308', '#ec4899', '#3b82f6'];
    const HAIR_COLORS = ['#0f172a', '#451a03', '#713f12', '#1e293b', '#7c2d12', '#374151'];
    const SKIN_TONES = ['#f5cba7', '#eab689', '#d29c6e', '#fde2c8', '#b97a4b'];
    const PROPS = ['binoculars', 'selfie', 'goggles', 'croc'];

    function addPopup(x, y, text, color = '#fde047', size = 20) {
      popups.push({
        x,
        y,
        vy: -48,
        text,
        color,
        size,
        life: 0.92,
        maxLife: 0.92,
      });
    }

    function addSplashBurst(x, y, count = 10, color = '#e0f2fe', speedMin = 60, speedMax = 210) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = speedMin + Math.random() * (speedMax - speedMin);
        particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          r: 2.5 + Math.random() * 4.5,
          color: i % 3 === 0 ? '#ffffff' : color,
          life: 0.32 + Math.random() * 0.28,
          maxLife: 0.6,
        });
      }
    }

    function addFoamWake(x, y, vx, vy, r = 5, color = 'rgba(240,253,250,0.88)') {
      particles.push({
        x: x + (Math.random() - 0.5) * 6,
        y: y + (Math.random() - 0.5) * 6,
        vx: vx * -0.08 + (Math.random() - 0.5) * 18,
        vy: vy * -0.08 + (Math.random() - 0.5) * 18,
        r,
        color,
        life: 0.34 + Math.random() * 0.16,
        maxLife: 0.5,
      });
    }

    function pickEdgeSpawn(margin = 20) {
      const side = Math.floor(Math.random() * 4);
      if (side === 0) {
        return { x: POOL_PAD_X + 40 + Math.random() * (TE_W - (POOL_PAD_X + 40) * 2), y: POOL_PAD_TOP - margin };
      }
      if (side === 1) {
        return { x: POOL_PAD_X + 40 + Math.random() * (TE_W - (POOL_PAD_X + 40) * 2), y: TE_H + margin };
      }
      if (side === 2) {
        return { x: -margin, y: POOL_PAD_TOP + 30 + Math.random() * (TE_H - POOL_PAD_TOP - POOL_PAD_BOTTOM - 60) };
      }
      return { x: TE_W + margin, y: POOL_PAD_TOP + 30 + Math.random() * (TE_H - POOL_PAD_TOP - POOL_PAD_BOTTOM - 60) };
    }

    function spawnPeeper(forcedSide = null) {
      let sx;
      let sy;
      if (forcedSide !== null) {
        if (forcedSide === 0) { sx = 230 + Math.random() * 340; sy = POOL_PAD_TOP - 8; }
        else if (forcedSide === 1) { sx = 210 + Math.random() * 380; sy = TE_H - 12; }
        else if (forcedSide === 2) { sx = 26; sy = 150 + Math.random() * 210; }
        else { sx = TE_W - 26; sy = 150 + Math.random() * 210; }
      } else {
        const pt = pickEdgeSpawn(16);
        sx = pt.x;
        sy = pt.y;
      }

      const progress = clamp(elapsed / DURATION, 0, 1);
      const speed = 58 + progress * 36 + Math.random() * 18;
      const prop = PROPS[Math.floor(Math.random() * PROPS.length)];
      peepers.push({
        id: peeperIdSeq++,
        x: sx,
        y: sy,
        vx: 0,
        vy: 0,
        speed,
        r: prop === 'croc' ? 21 : 17,
        state: 'in', // 'in' | 'bounced'
        prop,
        swimColor: SWIMWEAR_COLORS[Math.floor(Math.random() * SWIMWEAR_COLORS.length)],
        hairColor: HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)],
        skinColor: SKIN_TONES[Math.floor(Math.random() * SKIN_TONES.length)],
        beanie: prop === 'binoculars' && Math.random() < 0.65,
        wobblePhase: Math.random() * Math.PI * 2,
        angle: Math.atan2(CY - sy, CX - sx),
        spin: 0,
        bouncedLife: 0,
        trail: [],
      });
    }

    function spawnTray() {
      const pt = pickEdgeSpawn(14);
      trays.push({
        x: pt.x,
        y: pt.y,
        r: 18,
        speed: 44,
        phase: Math.random() * Math.PI * 2,
        collected: false,
      });
    }

    // Seed initial swimmers so the lagoon looks lively right behind the ready overlay
    spawnPeeper(0);
    spawnPeeper(2);
    spawnPeeper(3);

    // ALWAYS clear container immediately before mountComicStageShell
    container.innerHTML = '';

    const hasHostAbort = hasHostAbortFor(container);

    const shell = mountComicStageShell(container, {
      title: '🛟 Therme Erding: Lagunen-Bodyguard!',
      subtitle: `360°-Pool-Bouncer · Beschütze ${partnerName} mit Schwimmring & Wellen-Stoß!`,
      badges: [
        { text: `⏱ ${DURATION.toFixed(1)}s`, tone: 'ocean' },
        { text: `🛟 0 / ${GOAL_BOUNCES}`, tone: 'emerald' },
        { text: '💚 Ruhe 100%', tone: 'emerald' },
        { text: '🎯 0 Pkt', tone: 'amber' },
      ],
      controlsHint: '[WASD/Pfeile] oder [Maus] Schwimmen · [LEERTASTE / ENTER / Klick]: Wellen-Stoß (1.4s CD) · [ESC] Abbrechen',
      accent: '#06b6d4',
      onAbort: () => handleAbort(),
      hasHostAbort,
    });

    // Mount 800x460 #te-canvas inside shell
    const body = shell.stageEl || shell.bodyEl;
    body.style.cssText = 'display:flex; flex-direction:column; align-items:center; justify-content:center; padding:8px; background:#0f172a;';

    const stageWrap = document.createElement('div');
    stageWrap.style.cssText = [
      'position:relative',
      'width:100%',
      `max-width:${TE_W}px`,
      `border:3.5px solid ${INK}`,
      'border-radius:14px',
      'overflow:hidden',
      `box-shadow:5px 5px 0 ${INK}`,
      'background:#0369a1',
    ].join(';');

    const canvas = document.createElement('canvas');
    canvas.id = 'te-canvas';
    canvas.width = TE_W;
    canvas.height = TE_H;
    canvas.style.cssText = `display:block; width:100%; height:auto; aspect-ratio:${TE_W} / ${TE_H}; user-select:none; touch-action:none; cursor:pointer;`;
    stageWrap.appendChild(canvas);
    body.appendChild(stageWrap);

    const ctx = canvas.getContext('2d');

    function getTePointer(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return { x: CX, y: CY };
      return {
        x: clamp(((clientX - rect.left) / rect.width) * TE_W, POOL_PAD_X, TE_W - POOL_PAD_X),
        y: clamp(((clientY - rect.top) / rect.height) * TE_H, POOL_PAD_TOP, TE_H - POOL_PAD_BOTTOM),
      };
    }

    function updateBadges() {
      const timeLeft = Math.max(0, DURATION - elapsed);
      shell.setBadges([
        { text: `⏱ ${timeLeft.toFixed(1)}s`, tone: timeLeft < 6 ? 'rose' : 'ocean' },
        { text: `🛟 ${bouncedCount} / ${GOAL_BOUNCES}`, tone: bouncedCount >= GOAL_BOUNCES ? 'emerald' : 'cyan' },
        { text: `💚 Ruhe ${Math.round(partnerCalm)}%`, tone: partnerCalm <= 25 ? 'rose' : partnerCalm <= 50 ? 'amber' : 'emerald' },
        { text: `🎯 ${score} Pkt`, tone: 'amber' },
      ]);
    }

    const hook = {
      get timer() { return Math.max(0, DURATION - elapsed); },
      get score() { return score; },
      get peepersCaught() { return peepersCaught; },
      get bouncedCount() { return bouncedCount; },
      get partnerCalm() { return partnerCalm; },
      get ended() { return ended; },
      get readyWaiting() { return Boolean(readyOverlay?.isWaiting?.()); },
      forceFinish(won = true) {
        if (ended || stageDestroyed) return;
        readyOverlay?.destroy?.();
        if (won) {
          score = Math.max(score, 210);
          bouncedCount = Math.max(bouncedCount, GOAL_BOUNCES);
          peepersCaught = Math.max(peepersCaught, GOAL_BOUNCES);
          partnerCalm = Math.max(partnerCalm, 50);
        } else {
          partnerCalm = 0;
        }
        finishGame(Boolean(won));
      },
    };
    if (typeof window !== 'undefined') window.__PLF_THERME_STATE__ = hook;

    function dispatchFinishOnce(payload) {
      if (exitDispatched || stageDestroyed) return;
      exitDispatched = true;
      stageCleanup();
      if (typeof onFinish === 'function') onFinish(payload);
    }

    function handleAbort() {
      if (ended || stageDestroyed) return;
      ended = true;
      dispatchFinishOnce({
        won: false,
        aborted: true,
        score,
        peepersCaught,
        bouncedCount,
        partnerCalm,
        cashPrize: 0,
        bonusCharm: 0,
        bonusLove: 0,
      });
    }

    function finishGame(won) {
      if (ended || stageDestroyed) return;
      ended = true;
      safeSound(deps, won ? 'playWin' : 'playLose');
      updateBadges();
      const reason = partnerCalm <= 0
        ? `Zu viele Spanner sind zu ${partnerName} durchgekommen!`
        : bouncedCount >= GOAL_BOUNCES
          ? `${bouncedCount} Spanner weggecheckt & ${partnerName} perfekt abgeschirmt!`
          : `32 Sekunden durchgehalten! ${partnerName} hatte ${Math.round(partnerCalm)}% Wohlfühl-Ruhe.`;
      showCenteredShellResult(shell, {
        won,
        stampText: won ? 'LAGUNE GESICHERT!' : 'RUHE GESTÖRT',
        summary: `${reason} (${score} Pkt · ${chainBounces} Doppel-Abpraller · ${traysCollected} Tabletts)`,
        details: won
          ? 'Belohnung: +200 € 💚 · +12 ✨ Charme · +230 ❤️'
          : `Tipp: Nutze [LEERTASTE/Klick] für den Wellen-Stoß und ramme Spanner ineinander für +25 Bonus!`,
        exitLabel: '🚪 EXIT / Weiter [ENTER]',
        onExit: () => dispatchFinishOnce({
          won,
          aborted: false,
          score,
          peepersCaught,
          bouncedCount,
          partnerCalm,
          chainBounces,
          traysCollected,
          cashPrize: won ? 200 : 0,
          bonusCharm: won ? 12 : 0,
          bonusLove: won ? 230 : 0,
        }),
      });
    }

    function registerComboBounce(x, y, basePts, isChain = false) {
      combo += 1;
      comboTimer = 2.8;
      const mult = Math.min(4, 1 + Math.floor((combo - 1) / 2));
      const pts = isChain ? basePts : basePts * mult;
      score += pts;
      bouncedCount += 1;
      peepersCaught += 1;
      if (isChain) chainBounces += 1;

      addPopup(x, y - 14, `+${pts}`, isChain ? '#38bdf8' : '#fde047', isChain ? 23 : 20);
      if (combo >= 2) {
        addPopup(x, y - 36, `COMBO x${combo}`, '#f472b6', 14);
      }
    }

    function bouncePeeper(p, nx, ny, speed, isChain = false) {
      p.state = 'bounced';
      p.vx = nx * speed;
      p.vy = ny * speed;
      p.spin = (Math.random() < 0.5 ? -1 : 1) * (9 + Math.random() * 6);
      p.bouncedLife = 0;
      addSplashBurst(p.x, p.y, isChain ? 14 : 10, isChain ? '#67e8f9' : '#bae6fd', 70, 220);
      if (isChain) {
        waves.push({ x: p.x, y: p.y, r: 10, maxR: 54, alpha: 0.9, color: '#fde047', lineW: 5 });
        registerComboBounce(p.x, p.y, 25, true);
        shakeTime = Math.max(shakeTime, 0.14);
        shakeMag = Math.max(shakeMag, 4.5);
        safeSound(deps, 'playCoin');
      } else {
        registerComboBounce(p.x, p.y, 15, false);
        shakeTime = Math.max(shakeTime, 0.08);
        shakeMag = Math.max(shakeMag, 2.8);
        safeSound(deps, 'playHit');
      }
    }

    function triggerWaveBodycheck() {
      if (ended || stageDestroyed || readyOverlay?.isWaiting?.()) return;
      if (waveCd > 0) return;

      waveCd = WAVE_COOLDOWN;
      dashTimer = 0.18;

      // Short dash burst in movement/aim direction (or radially away from partner if idle)
      let dirX = Math.cos(pl.angle);
      let dirY = Math.sin(pl.angle);
      const speedNow = Math.hypot(pl.vx, pl.vy);
      if (speedNow < 30) {
        const rx = pl.x - CX;
        const ry = pl.y - CY;
        const rLen = Math.hypot(rx, ry) || 1;
        dirX = rx / rLen;
        dirY = ry / rLen;
      }
      dashVx = dirX * 520;
      dashVy = dirY * 520;

      // Expanding radial turquoise splash wave
      waves.push({ x: pl.x, y: pl.y, r: 18, maxR: WAVE_RADIUS, alpha: 1, color: '#22d3ee', lineW: 9 });
      waves.push({ x: pl.x, y: pl.y, r: 10, maxR: WAVE_RADIUS * 0.78, alpha: 0.95, color: '#e0f2fe', lineW: 5 });
      addSplashBurst(pl.x, pl.y, 18, '#67e8f9', 95, 290);
      shakeTime = Math.max(shakeTime, 0.16);
      shakeMag = Math.max(shakeMag, 5);
      safeSound(deps, 'playJump');

      // Blast nearby incoming peepers outward (never affects friendly cocktail trays!)
      for (const p of peepers) {
        if (p.state !== 'in') continue;
        const dx = p.x - pl.x;
        const dy = p.y - pl.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= WAVE_RADIUS + p.r) {
          const nx = dist > 0.01 ? dx / dist : Math.cos(Math.atan2(p.y - CY, p.x - CX));
          const ny = dist > 0.01 ? dy / dist : Math.sin(Math.atan2(p.y - CY, p.x - CX));
          bouncePeeper(p, nx, ny, 520, false);
        }
      }
    }

    readyOverlay = mountReadyOverlay(stageWrap, {
      title: 'Therme Erding: Lagunen-Bodyguard!',
      badge: '360° BOUNCER · 32 SEK',
      playerColor: playerAccent,
      playerLabel: `${meta.label}: BESCHÜTZE ${partnerName.toUpperCase()}`,
      rewardText: 'Sieg: +200 € 💚 · +12 ✨ · +230 ❤️',
      accentColor: '#22d3ee',
      controls: [
        'WASD / Pfeile oder Maus: 360° Schwimmen',
        'Spanner rammen (+15) · Doppel-Abpraller (+25)',
        'SPACE / Klick: Wellen-Stoß (1.4s CD)',
        'Poolbar-Tabletts einsammeln (+20% Ruhe)',
      ],
      onStart: () => { lastT = performance.now(); },
    });

    function onKeyDown(e) {
      if (ended || stageDestroyed || readyOverlay?.isWaiting?.()) return;
      if (e.key === 'Escape') { e.preventDefault(); handleAbort(); return; }
      const k = e.key.toLowerCase();
      keys.add(k);
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        pointerActive = false;
        e.preventDefault();
      }
      if (k === ' ' || k === 'enter') {
        e.preventDefault();
        if (!e.repeat) triggerWaveBodycheck();
      }
    }
    function onKeyUp(e) {
      keys.delete(e.key.toLowerCase());
    }
    function onPointerMove(e) {
      if (ended || stageDestroyed) return;
      const pt = getTePointer(e.clientX, e.clientY);
      pointerTarget.x = pt.x;
      pointerTarget.y = pt.y;
      pointerActive = true;
    }
    function onPointerDown(e) {
      if (ended || stageDestroyed || readyOverlay?.isWaiting?.()) return;
      const pt = getTePointer(e.clientX, e.clientY);
      pointerTarget.x = pt.x;
      pointerTarget.y = pt.y;
      pointerActive = true;
      triggerWaveBodycheck();
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);

    function update(dt) {
      // Visual FX always decay smoothly
      for (const fx of particles) {
        fx.x += fx.vx * dt;
        fx.y += fx.vy * dt;
        fx.vx *= 0.92;
        fx.vy *= 0.92;
        fx.life -= dt;
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        if (particles[i].life <= 0) particles.splice(i, 1);
      }

      for (const w of waves) {
        w.r += (w.maxR - w.r) * Math.min(1, dt * 11) + 70 * dt;
        w.alpha -= dt * 2.5;
      }
      for (let i = waves.length - 1; i >= 0; i--) {
        if (waves[i].alpha <= 0.02 || waves[i].r >= waves[i].maxR + 8) waves.splice(i, 1);
      }

      for (const pop of popups) {
        pop.y += pop.vy * dt;
        pop.vy *= 0.94;
        pop.life -= dt;
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        if (popups[i].life <= 0) popups.splice(i, 1);
      }

      if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
      if (partnerFlash > 0) partnerFlash = Math.max(0, partnerFlash - dt * 2.5);
      if (partnerHealFlash > 0) partnerHealFlash = Math.max(0, partnerHealFlash - dt * 2.2);

      // Pause gameplay timer & physics while ready overlay is waiting
      if (ended || readyOverlay?.isWaiting?.()) {
        pl.swimPhase += dt * 2.5;
        return;
      }

      elapsed += dt;
      waveCd = Math.max(0, waveCd - dt);
      if (comboTimer > 0) {
        comboTimer -= dt;
        if (comboTimer <= 0) combo = 0;
      }

      // Player 360 movement
      let ix = 0;
      let iy = 0;
      if (keys.has('w') || keys.has('arrowup')) iy -= 1;
      if (keys.has('s') || keys.has('arrowdown')) iy += 1;
      if (keys.has('a') || keys.has('arrowleft')) ix -= 1;
      if (keys.has('d') || keys.has('arrowright')) ix += 1;

      if (dashTimer > 0) {
        dashTimer -= dt;
        pl.vx = dashVx;
        pl.vy = dashVy;
        dashVx *= 0.88;
        dashVy *= 0.88;
        addFoamWake(pl.x, pl.y, pl.vx, pl.vy, 6, '#e0f2fe');
      } else if (ix !== 0 || iy !== 0) {
        const len = Math.hypot(ix, iy);
        const targetVx = (ix / len) * 320;
        const targetVy = (iy / len) * 320;
        pl.vx += (targetVx - pl.vx) * Math.min(1, dt * 15);
        pl.vy += (targetVy - pl.vy) * Math.min(1, dt * 15);
      } else if (pointerActive) {
        const dx = pointerTarget.x - pl.x;
        const dy = pointerTarget.y - pl.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 4) {
          const spd = Math.min(350, dist * 7.8);
          const targetVx = (dx / dist) * spd;
          const targetVy = (dy / dist) * spd;
          pl.vx += (targetVx - pl.vx) * Math.min(1, dt * 14);
          pl.vy += (targetVy - pl.vy) * Math.min(1, dt * 14);
        } else {
          pl.vx *= 0.78;
          pl.vy *= 0.78;
        }
      } else {
        pl.vx *= 0.82;
        pl.vy *= 0.82;
      }

      pl.x += pl.vx * dt;
      pl.y += pl.vy * dt;

      // Clamp to pool interior
      pl.x = clamp(pl.x, POOL_PAD_X + PLAYER_RADIUS, TE_W - POOL_PAD_X - PLAYER_RADIUS);
      pl.y = clamp(pl.y, POOL_PAD_TOP + PLAYER_RADIUS, TE_H - POOL_PAD_BOTTOM - PLAYER_RADIUS);

      // Keep player gently outside partner's inner float ring
      const pdx = pl.x - CX;
      const pdy = pl.y - CY;
      const pDist = Math.hypot(pdx, pdy);
      const minCenterDist = 52;
      if (pDist < minCenterDist) {
        const nx = pDist > 0.01 ? pdx / pDist : 1;
        const ny = pDist > 0.01 ? pdy / pDist : 0;
        pl.x = CX + nx * minCenterDist;
        pl.y = CY + ny * minCenterDist;
      }

      const plSpeed = Math.hypot(pl.vx, pl.vy);
      if (plSpeed > 18) {
        pl.angle = Math.atan2(pl.vy, pl.vx);
        pl.swimPhase += dt * (4 + plSpeed * 0.025);
        if (Math.random() < 0.48) {
          addFoamWake(
            pl.x - Math.cos(pl.angle) * 18,
            pl.y - Math.sin(pl.angle) * 18,
            pl.vx,
            pl.vy,
            3.5 + Math.random() * 2.5
          );
        }
      } else {
        pl.swimPhase += dt * 2.4;
      }

      // Spawning peepers from all 4 edges with smooth ramp
      const progress = clamp(elapsed / DURATION, 0, 1);
      const maxPeepers = Math.floor(5 + progress * 4);
      spawnTimer -= dt;
      if (spawnTimer <= 0 && peepers.filter((p) => p.state === 'in').length < maxPeepers) {
        spawnPeeper();
        spawnTimer = Math.max(0.76, 1.48 - progress * 0.68) + Math.random() * 0.25;
      }

      // Occasional friendly Poolbar-Tablett
      trayTimer -= dt;
      if (trayTimer <= 0 && trays.length < 1) {
        spawnTray();
        trayTimer = 7.4 + Math.random() * 2.2;
      }

      // Update incoming & bounced peepers
      for (const p of peepers) {
        if (p.state === 'in') {
          const tx = CX - p.x;
          const ty = CY - p.y;
          const dist = Math.hypot(tx, ty) || 1;
          const nx = tx / dist;
          const ny = ty / dist;
          const perpX = -ny;
          const perpY = nx;
          const wobble = Math.sin(elapsed * 3.1 + p.wobblePhase) * 20;
          p.vx = nx * p.speed + perpX * wobble;
          p.vy = ny * p.speed + perpY * wobble;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.angle = Math.atan2(p.vy, p.vx);

          if (Math.random() < 0.24) {
            addFoamWake(p.x - nx * 13, p.y - ny * 13, p.vx, p.vy, 2.8);
          }

          // Check direct swim-ring ramming by player
          const hx = p.x - pl.x;
          const hy = p.y - pl.y;
          const hDist = Math.hypot(hx, hy);
          const ramRange = PLAYER_RADIUS + p.r + (dashTimer > 0 ? 10 : 3);
          if (hDist < ramRange) {
            const bnx = hDist > 0.01 ? hx / hDist : -nx;
            const bny = hDist > 0.01 ? hy / hDist : -ny;
            const boost = Math.min(180, plSpeed * 0.45) + (dashTimer > 0 ? 90 : 0);
            bouncePeeper(p, bnx, bny, 430 + boost, false);
            // Slight playful recoil
            p.x = pl.x + bnx * (ramRange + 3);
            p.y = pl.y + bny * (ramRange + 3);
            continue;
          }

          // Check hit on center partner (dist < 36 px)
          if (dist < PARTNER_HIT_RADIUS) {
            partnerCalm = Math.max(0, partnerCalm - 25);
            combo = 0;
            comboTimer = 0;
            partnerFlash = 1;
            shakeTime = 0.22;
            shakeMag = 7;
            addSplashBurst(CX, CY, 16, '#fb7185', 85, 220);
            waves.push({ x: CX, y: CY, r: 22, maxR: 78, alpha: 0.95, color: '#fb7185', lineW: 6 });
            addPopup(CX, CY - 42, '-25%', '#fb7185', 24);
            safeSound(deps, 'playHit');
            p.remove = true;
          }
        } else {
          // Bounced peeper flies outward & can pinball-chain other incoming peepers!
          p.bouncedLife += dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.angle += p.spin * dt;
          p.trail.push({ x: p.x, y: p.y });
          if (p.trail.length > 7) p.trail.shift();

          if (Math.random() < 0.72) {
            addFoamWake(p.x, p.y, p.vx, p.vy, 4.2, '#e0f2fe');
          }

          // Pinball chain-bounce check against incoming peepers
          for (const other of peepers) {
            if (other === p || other.state !== 'in' || other.remove) continue;
            const cdx = other.x - p.x;
            const cdy = other.y - p.y;
            const cDist = Math.hypot(cdx, cdy);
            if (cDist < p.r + other.r + 4) {
              const cnx = cDist > 0.01 ? cdx / cDist : Math.cos(Math.atan2(other.y - CY, other.x - CX));
              const cny = cDist > 0.01 ? cdy / cDist : Math.sin(Math.atan2(other.y - CY, other.x - CX));
              // Nudge outward so it never flies into the partner
              const rdx = other.x - CX;
              const rdy = other.y - CY;
              const rLen = Math.hypot(rdx, rdy) || 1;
              const outX = cnx * 0.65 + (rdx / rLen) * 0.35;
              const outY = cny * 0.65 + (rdy / rLen) * 0.35;
              const oLen = Math.hypot(outX, outY) || 1;
              bouncePeeper(other, outX / oLen, outY / oLen, 480, true);
              other.x = p.x + cnx * (p.r + other.r + 6);
              other.y = p.y + cny * (p.r + other.r + 6);
            }
          }

          // Despawn once launched well outside the lagoon
          if (p.x < -75 || p.x > TE_W + 75 || p.y < -75 || p.y > TE_H + 75 || p.bouncedLife > 2.2) {
            p.remove = true;
          }
        }
      }
      for (let i = peepers.length - 1; i >= 0; i--) {
        if (peepers[i].remove) peepers.splice(i, 1);
      }

      // Update friendly Poolbar-Tabletts (heal +20% partnerCalm, +25 Pkt)
      for (const tr of trays) {
        const tx = CX - tr.x;
        const ty = CY - tr.y;
        const dist = Math.hypot(tx, ty) || 1;
        tr.phase += dt * 3;
        tr.x += (tx / dist) * tr.speed * dt;
        tr.y += (ty / dist) * tr.speed * dt;

        const plDist = Math.hypot(tr.x - pl.x, tr.y - pl.y);
        if (plDist < PLAYER_RADIUS + tr.r + 6 || dist < PARTNER_HIT_RADIUS + 8) {
          tr.collected = true;
          traysCollected += 1;
          partnerCalm = Math.min(100, partnerCalm + 20);
          score += 25;
          partnerHealFlash = 1;
          addSplashBurst(tr.x, tr.y, 14, '#34d399', 60, 180);
          waves.push({ x: tr.x, y: tr.y, r: 10, maxR: 58, alpha: 0.9, color: '#34d399', lineW: 5 });
          addPopup(tr.x, tr.y - 16, '+20%', '#34d399', 20);
          addPopup(tr.x, tr.y - 38, '+25', '#fde047', 16);
          safeSound(deps, 'playCoin');
        }
      }
      for (let i = trays.length - 1; i >= 0; i--) {
        if (trays[i].collected) trays.splice(i, 1);
      }

      updateBadges();

      if (partnerCalm <= 0) {
        finishGame(false);
      } else if (bouncedCount >= GOAL_BOUNCES || elapsed >= DURATION) {
        finishGame(partnerCalm > 0);
      }
    }

    function drawHibiscus(x, y, r, petalColor, centerColor = '#fde047', rot = 0) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / 5);
        ctx.fillStyle = petalColor;
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.56, r * 0.44, r * 0.54, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = centerColor;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    function drawCornerPalmFronds(x, y, baseAngle, sway, scale = 1) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      const offsets = [-0.52, -0.22, 0.08, 0.36, 0.62];
      for (let i = 0; i < offsets.length; i++) {
        const a = baseAngle + offsets[i] + Math.sin(sway + i * 0.8) * 0.045;
        const len = i % 2 === 0 ? 84 : 68;
        ctx.save();
        ctx.rotate(a);
        ctx.fillStyle = i % 2 === 0 ? '#16a34a' : '#22c55e';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(len * 0.46, -18, len, 0);
        ctx.quadraticCurveTo(len * 0.46, 18, 0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Leaf midrib
        ctx.strokeStyle = '#86efac';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(len - 10, 0);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    function drawBackground(nowSec) {
      // Deep turquoise lagoon base
      const waterGrad = ctx.createRadialGradient(CX, CY, 30, CX, CY, 480);
      waterGrad.addColorStop(0, '#5eead4');
      waterGrad.addColorStop(0.38, '#22d3ee');
      waterGrad.addColorStop(0.75, '#0891b2');
      waterGrad.addColorStop(1, '#0369a1');
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, 0, TE_W, TE_H);

      // Glowing underwater mosaic tiles
      ctx.save();
      ctx.strokeStyle = 'rgba(204, 251, 241, 0.22)';
      ctx.lineWidth = 1.4;
      const tileSize = 40;
      for (let x = POOL_PAD_X; x < TE_W - POOL_PAD_X; x += tileSize) {
        ctx.beginPath();
        ctx.moveTo(x, POOL_PAD_TOP);
        ctx.lineTo(x, TE_H - POOL_PAD_BOTTOM);
        ctx.stroke();
      }
      for (let y = POOL_PAD_TOP; y < TE_H - POOL_PAD_BOTTOM; y += tileSize) {
        ctx.beginPath();
        ctx.moveTo(POOL_PAD_X, y);
        ctx.lineTo(TE_W - POOL_PAD_X, y);
        ctx.stroke();
      }

      // Highlighted mosaic diamonds near center glow
      ctx.fillStyle = 'rgba(255, 255, 255, 0.11)';
      for (let i = 0; i < 10; i++) {
        const mx = CX + Math.cos(i * 0.63 + nowSec * 0.08) * (110 + (i % 3) * 55);
        const my = CY + Math.sin(i * 0.63 + nowSec * 0.08) * (72 + (i % 2) * 44);
        ctx.fillRect(mx - 6, my - 6, 12, 12);
      }

      // Animated caustic water ripples
      ctx.strokeStyle = 'rgba(236, 254, 255, 0.34)';
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 4; i++) {
        const rrPhase = ((nowSec * 0.36 + i * 0.25) % 1);
        const rad = 54 + rrPhase * 290;
        ctx.globalAlpha = (1 - rrPhase) * 0.5;
        ctx.beginPath();
        ctx.ellipse(CX, CY, rad * 1.16, rad * 0.72, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      for (let i = 0; i < 10; i++) {
        const wx = ((i * 112 + nowSec * (18 + (i % 3) * 6)) % (TE_W + 80)) - 40;
        const wy = POOL_PAD_TOP + 34 + (i % 5) * 72 + Math.sin(nowSec * 1.6 + i) * 6;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.quadraticCurveTo(wx + 24, wy - 7, wx + 48, wy);
        ctx.stroke();
      }
      ctx.restore();

      // Pool rim coping stones (left, right, bottom)
      ctx.fillStyle = '#fde68a';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.fillRect(0, 0, POOL_PAD_X, TE_H);
      ctx.fillRect(TE_W - POOL_PAD_X, 0, POOL_PAD_X, TE_H);
      ctx.fillRect(0, TE_H - POOL_PAD_BOTTOM, TE_W, POOL_PAD_BOTTOM);

      // Poolbar deck edge accent at bottom strip
      ctx.fillStyle = '#fed7aa';
      ctx.fillRect(POOL_PAD_X, TE_H - POOL_PAD_BOTTOM, TE_W - POOL_PAD_X * 2, POOL_PAD_BOTTOM);
      ctx.strokeStyle = 'rgba(146, 64, 14, 0.35)';
      ctx.lineWidth = 2;
      for (let x = POOL_PAD_X; x < TE_W - POOL_PAD_X; x += 56) {
        ctx.beginPath();
        ctx.moveTo(x, TE_H - POOL_PAD_BOTTOM);
        ctx.lineTo(x, TE_H);
        ctx.stroke();
      }
      // Subtle awning stripes on left poolbar rim
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#f43f5e' : '#fffbeb';
        ctx.fillRect(0, 140 + i * 32, 16, 32);
      }

      // Top edge: sunny sky & arched Therme Erding glass dome ribs
      const skyGrad = ctx.createLinearGradient(0, 0, 0, POOL_PAD_TOP);
      skyGrad.addColorStop(0, '#0284c7');
      skyGrad.addColorStop(0.58, '#38bdf8');
      skyGrad.addColorStop(1, '#cffafe');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, TE_W, POOL_PAD_TOP);

      // Sunburst behind glass dome
      ctx.save();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(CX, 22, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
      ctx.lineWidth = 4;
      for (const rx of [90, 210, 330, 470, 590, 710]) {
        ctx.beginPath();
        ctx.moveTo(rx, 0);
        ctx.quadraticCurveTo(CX, 28, rx, POOL_PAD_TOP);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(0, 28);
      ctx.lineTo(TE_W, 28);
      ctx.stroke();
      ctx.restore();

      // Crisp inner pool rim outline
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.2;
      ctx.strokeRect(POOL_PAD_X, POOL_PAD_TOP, TE_W - POOL_PAD_X * 2, TE_H - POOL_PAD_TOP - POOL_PAD_BOTTOM);

      // Subtle inner water shadow under top/side rim
      ctx.fillStyle = 'rgba(9, 13, 22, 0.14)';
      ctx.fillRect(POOL_PAD_X, POOL_PAD_TOP, TE_W - POOL_PAD_X * 2, 10);
    }

    function drawCenterPartner(nowSec) {
      const bobY = Math.sin(nowSec * 2.1) * 2.6;
      const sway = Math.sin(nowSec * 1.3) * 0.05;

      // Subtle protective ring guide at PARTNER_HIT_RADIUS (36px)
      ctx.save();
      ctx.translate(CX, CY);
      ctx.strokeStyle = partnerFlash > 0 ? 'rgba(251,113,133,0.9)' : 'rgba(255,255,255,0.42)';
      ctx.lineWidth = partnerFlash > 0 ? 4 : 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, PARTNER_HIT_RADIUS, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Heal / hurt glow pulse
      if (partnerFlash > 0) {
        ctx.fillStyle = `rgba(251, 113, 133, ${partnerFlash * 0.35})`;
        ctx.beginPath();
        ctx.arc(0, 0, 56, 0, Math.PI * 2);
        ctx.fill();
      } else if (partnerHealFlash > 0) {
        ctx.fillStyle = `rgba(52, 211, 153, ${partnerHealFlash * 0.35})`;
        ctx.beginPath();
        ctx.arc(0, 0, 56, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crisp radial arc Wohlfühl-Ruhe bar
      const barR = 49;
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(9, 13, 22, 0.72)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(0, 0, barR, 0, Math.PI * 2);
      ctx.stroke();

      const frac = clamp(partnerCalm / 100, 0, 1);
      const barColor = partnerCalm <= 25 ? '#fb7185' : partnerCalm <= 50 ? '#fbbf24' : '#34d399';
      if (frac > 0) {
        ctx.strokeStyle = barColor;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, barR, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * frac);
        ctx.stroke();
      }
      ctx.restore();

      // Partner relaxing on float ring
      ctx.save();
      ctx.translate(CX, CY + bobY);
      ctx.rotate(sway);

      // Soft water shadow
      ctx.fillStyle = 'rgba(9, 13, 22, 0.22)';
      ctx.beginPath();
      ctx.ellipse(3, 6, 30, 26, 0, 0, Math.PI * 2);
      ctx.fill();

      if (partnerIsAnni) {
        // Pink heart / flamingo pool ring for Anni!
        ctx.fillStyle = '#f472b6';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Cute inner ring highlight
        ctx.fillStyle = '#ec4899';
        ctx.beginPath();
        ctx.arc(0, 0, 19, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Flamingo wings
        ctx.fillStyle = '#fbcfe8';
        ctx.beginPath();
        ctx.ellipse(-24, 2, 7, 11, 0.35, 0, Math.PI * 2);
        ctx.ellipse(24, 2, 7, 11, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Flamingo neck & head at front
        ctx.fillStyle = '#f472b6';
        ctx.beginPath();
        ctx.ellipse(0, -28, 7, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#090d16';
        ctx.beginPath();
        ctx.moveTo(-4, -36);
        ctx.lineTo(4, -36);
        ctx.lineTo(0, -44);
        ctx.closePath();
        ctx.fill();

        // Anni's tall slim silhouette & wavy brown hair
        ctx.fillStyle = '#6d3b1d';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(-9, -4, 7, 14, 0.25, 0, Math.PI * 2);
        ctx.ellipse(9, -4, 7, 14, -0.25, 0, Math.PI * 2);
        ctx.ellipse(0, -11, 12, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Slim torso in pink swimwear
        ctx.fillStyle = '#f5cba7';
        rr(ctx, -7, 2, 14, 18, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#db2777';
        rr(ctx, -8, 4, 16, 7, 3);
        ctx.fill();
        ctx.stroke();

        // Head
        ctx.fillStyle = '#f5cba7';
        ctx.beginPath();
        ctx.arc(0, -6, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Wavy brown hair bangs
        ctx.fillStyle = '#6d3b1d';
        ctx.beginPath();
        ctx.arc(0, -9, 10.5, Math.PI * 1.05, Math.PI * 1.95);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Pink sunglasses
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#fbcfe8';
        ctx.lineWidth = 1.6;
        rr(ctx, -8, -8, 7, 5, 2);
        ctx.fill();
        ctx.stroke();
        rr(ctx, 1, -8, 7, 5, 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // Cool sporty pool ring for Tobi
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Yellow Pop-Art ring stripes
        ctx.fillStyle = '#facc15';
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, 27, i * Math.PI * 0.5 + 0.15, i * Math.PI * 0.5 + 0.65);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = '#0284c7';
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Tobi broad shoulders
        ctx.fillStyle = '#f5cba7';
        rr(ctx, -12, 1, 24, 16, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#2563eb';
        rr(ctx, -11, 10, 22, 9, 4);
        ctx.fill();
        ctx.stroke();

        // Head & dark short hair
        ctx.fillStyle = '#f5cba7';
        ctx.beginPath();
        ctx.arc(0, -6, 11.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(0, -9, 11.5, Math.PI * 1.02, Math.PI * 1.98);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Cool sunglasses
        ctx.fillStyle = '#090d16';
        rr(ctx, -9, -8, 8, 5, 2);
        ctx.fill();
        rr(ctx, 1, -8, 8, 5, 2);
        ctx.fill();
      }

      // Tropical drink held beside ring
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(19, 10, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(19, 10, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(19, 10);
      ctx.lineTo(26, 2);
      ctx.stroke();
      ctx.restore();

      // Tiny calm percentage pill below partner
      ctx.save();
      ctx.fillStyle = 'rgba(9, 13, 22, 0.84)';
      rr(ctx, CX - 30, CY + 54, 60, 18, 9);
      ctx.fill();
      ctx.strokeStyle = partnerCalm <= 25 ? '#fb7185' : partnerCalm <= 50 ? '#fbbf24' : '#34d399';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '900 10.5px "Space Grotesk", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${Math.round(partnerCalm)}%`, CX, CY + 63);
      ctx.restore();
    }

    function drawPlayer(nowSec) {
      // Subtle radial wave cooldown arc under player
      if (waveCd > 0) {
        const readyFrac = 1 - clamp(waveCd / WAVE_COOLDOWN, 0, 1);
        ctx.save();
        ctx.translate(pl.x, pl.y);
        ctx.strokeStyle = 'rgba(9, 13, 22, 0.45)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 33, -Math.PI * 0.5, Math.PI * 1.5);
        ctx.stroke();
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 33, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * readyFrac);
        ctx.stroke();
        ctx.restore();
      } else {
        // Ready shimmer ring
        ctx.save();
        ctx.translate(pl.x, pl.y);
        ctx.strokeStyle = `rgba(103, 232, 249, ${0.4 + Math.sin(nowSec * 6) * 0.2})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, 32, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(pl.x, pl.y);
      ctx.rotate(pl.angle);

      // Kicking legs wake
      const kick = Math.sin(pl.swimPhase * 2.2) * 5;
      ctx.fillStyle = meta.skin;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(-22, -6 + kick * 0.4, 9, 4.2, 0.15, 0, Math.PI * 2);
      ctx.ellipse(-22, 6 - kick * 0.4, 9, 4.2, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Buoyant neon swim-ring bumper around waist!
      const bumperScale = dashTimer > 0 ? 1.18 : 1;
      ctx.save();
      ctx.scale(bumperScale, bumperScale);
      ctx.fillStyle = playerRingOuter;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, PLAYER_RADIUS, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Alternating Pop-Art stripes on swim ring
      ctx.fillStyle = playerRingStripe;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, PLAYER_RADIUS - 1.5, i * Math.PI * 0.5, i * Math.PI * 0.5 + 0.52);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Active swimmer arms reaching forward
      ctx.fillStyle = meta.skin;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(14, -12, 8.5, 4.5, -0.35, 0, Math.PI * 2);
      ctx.ellipse(14, 12, 8.5, 4.5, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Head
      ctx.fillStyle = meta.skin;
      ctx.beginPath();
      ctx.arc(2, 0, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = meta.hair;
      ctx.beginPath();
      ctx.arc(-1, 0, 11, Math.PI * 0.55, Math.PI * 1.45);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Determined visor / goggles pointing forward
      ctx.fillStyle = '#090d16';
      rr(ctx, 4, -7, 6, 14, 3);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(6, -5, 3, 4);
      ctx.fillRect(6, 1, 3, 4);
      ctx.restore();
    }

    function drawPeeper(p, nowSec) {
      // Motion trail for flying bounced peepers!
      if (p.state === 'bounced' && p.trail.length > 1) {
        ctx.save();
        for (let i = 0; i < p.trail.length; i++) {
          const t = p.trail[i];
          const a = (i + 1) / p.trail.length;
          ctx.fillStyle = `rgba(224, 242, 254, ${a * 0.5})`;
          ctx.beginPath();
          ctx.arc(t.x, t.y, 4 + a * 7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);

      // Inflatable croc ring prop
      if (p.prop === 'croc') {
        ctx.fillStyle = '#4ade80';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, 23, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Croc snout
        ctx.beginPath();
        ctx.ellipse(22, 0, 9, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Swimming arms/shoulders
      const armSwing = Math.sin(nowSec * 9 + p.wobblePhase) * 4;
      ctx.fillStyle = p.swimColor;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      rr(ctx, -10, -14, 18, 28, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = p.skinColor;
      ctx.beginPath();
      ctx.ellipse(8 + armSwing * 0.4, -14, 7.5, 4, 0.2, 0, Math.PI * 2);
      ctx.ellipse(8 - armSwing * 0.4, 14, 7.5, 4, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Head
      ctx.fillStyle = p.skinColor;
      ctx.beginPath();
      ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Hair or sneaky beanie
      ctx.fillStyle = p.beanie ? '#0f172a' : p.hairColor;
      ctx.beginPath();
      ctx.arc(-2, 0, 12, Math.PI * 0.55, Math.PI * 1.45);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Obvious peeper props!
      if (p.prop === 'binoculars') {
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(11, -5, 5.2, 0, Math.PI * 2);
        ctx.arc(11, 5, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(13, -5, 2.5, 0, Math.PI * 2);
        ctx.arc(13, 5, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.prop === 'selfie') {
        // Waterproof selfie stick & phone
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(8, 10);
        ctx.lineTo(24, 12);
        ctx.stroke();
        ctx.fillStyle = '#1e293b';
        rr(ctx, 21, 5, 7, 13, 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(24.5, 9, 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.prop === 'goggles') {
        ctx.fillStyle = '#facc15';
        rr(ctx, 5, -9, 7, 18, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(7, -6, 3.5, 5);
        ctx.fillRect(7, 1, 3.5, 5);
      }

      ctx.restore();
    }

    function drawTray(tr, nowSec) {
      const bob = Math.sin(nowSec * 4 + tr.phase) * 2;
      ctx.save();
      ctx.translate(tr.x, tr.y + bob);

      // Inviting golden-emerald aura
      ctx.fillStyle = `rgba(52, 211, 153, ${0.28 + Math.sin(nowSec * 6) * 0.1})`;
      ctx.beginPath();
      ctx.arc(0, 0, tr.r + 9, 0, Math.PI * 2);
      ctx.fill();

      // Bamboo floating tray
      ctx.fillStyle = '#d97706';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, tr.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(0, 0, tr.r - 4, 0, Math.PI * 2);
      ctx.fill();

      // Two colorful tropical drinks
      for (const [ox, oy, c] of [[-5, -3, '#fb7185'], [6, 3, '#38bdf8']]) {
        ctx.fillStyle = c;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(ox, oy, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox + 5, oy - 5);
        ctx.stroke();
      }
      ctx.restore();
    }

    function render(nowSec) {
      ctx.save();
      if (shakeTime > 0) {
        const amt = shakeMag * (shakeTime / 0.22);
        ctx.translate((Math.random() - 0.5) * amt * 2, (Math.random() - 0.5) * amt * 2);
      }

      drawBackground(nowSec);

      // Expanding splash waves
      for (const w of waves) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, w.alpha);
        ctx.strokeStyle = w.color;
        ctx.lineWidth = w.lineW;
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Friendly cocktail trays
      for (const tr of trays) drawTray(tr, nowSec);

      // Center partner
      drawCenterPartner(nowSec);

      // Peepers
      for (const p of peepers) drawPeeper(p, nowSec);

      // Active player swimmer
      drawPlayer(nowSec);

      // Splash & foam particles
      for (const fx of particles) {
        ctx.save();
        ctx.globalAlpha = clamp(fx.life / fx.maxLife, 0, 1);
        ctx.fillStyle = fx.color;
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, fx.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Corner tropical palm fronds & hibiscus flowers (foreground frame)
      drawCornerPalmFronds(6, 54, 0.45, nowSec * 1.15, 0.96);
      drawCornerPalmFronds(TE_W - 6, 54, Math.PI - 0.45, nowSec * 1.1 + 1.2, 0.96);
      drawCornerPalmFronds(8, TE_H - 10, -0.52, nowSec * 1.05 + 2.1, 0.9);
      drawCornerPalmFronds(TE_W - 8, TE_H - 10, Math.PI + 0.52, nowSec * 1.08 + 0.6, 0.9);

      drawHibiscus(32, 74, 15, '#fb7185', '#fde047', nowSec * 0.15);
      drawHibiscus(TE_W - 34, 76, 15, '#f472b6', '#fef08a', -nowSec * 0.15);
      drawHibiscus(34, TE_H - 28, 13, '#fb923c', '#fef08a', 0.4);
      drawHibiscus(TE_W - 34, TE_H - 28, 13, '#f43f5e', '#fde047', -0.4);

      // Crisp numeric floating popups (zero onomatopoeia words!)
      for (const pop of popups) {
        const a = clamp(pop.life / pop.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.font = `900 ${pop.size}px "Space Grotesk", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4;
        ctx.strokeStyle = INK;
        ctx.strokeText(pop.text, pop.x, pop.y);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }

      // Compact top-left HUD pill
      ctx.fillStyle = 'rgba(9, 13, 22, 0.86)';
      rr(ctx, 16, 14, 290, 32, 10);
      ctx.fill();
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 13px "Space Grotesk", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`🛟 ${bouncedCount}/${GOAL_BOUNCES}  ·  🎯 ${score}  ·  ⏱ ${Math.max(0, DURATION - elapsed).toFixed(1)}s`, 28, 30);

      // Compact top-right wave-cooldown pill
      const waveReady = waveCd <= 0;
      ctx.fillStyle = 'rgba(9, 13, 22, 0.86)';
      rr(ctx, TE_W - 186, 14, 170, 32, 10);
      ctx.fill();
      ctx.strokeStyle = waveReady ? '#34d399' : '#64748b';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      if (!waveReady) {
        const fillW = 162 * (1 - clamp(waveCd / WAVE_COOLDOWN, 0, 1));
        ctx.fillStyle = 'rgba(34, 211, 238, 0.35)';
        rr(ctx, TE_W - 182, 18, Math.max(4, fillW), 24, 7);
        ctx.fill();
      }
      ctx.fillStyle = waveReady ? '#6ee7b7' : '#cbd5e1';
      ctx.font = '900 12px "Space Grotesk", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(waveReady ? '🌊 WELLEN-STOSS BEREIT' : `🌊 ${waveCd.toFixed(1)}s`, TE_W - 101, 30);

      ctx.restore();
    }

    function loop(ts) {
      if (stageDestroyed) return;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastT) / 1000));
      lastT = ts;
      update(dt);
      render(ts / 1000);
      if (!ended) rafId = requestAnimationFrame(loop);
    }

    function stageCleanup() {
      if (stageDestroyed) return;
      stageDestroyed = true;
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
    return stageCleanup;
  }

  if (typeof deps?.showBriefing === 'function') {
    closeBrief = deps.showBriefing(
      container,
      {
        title: '🛟 Therme Erding: Lagunen-Bodyguard!',
        subtitle: `360°-Pool-Bouncer · Beschütze ${partnerName} vor Spannern!`,
        icon: '🛟',
        goal: `Halte <strong>${DURATION}s</strong> durch mit Wohlfühl-Ruhe &gt; 0% ODER checke <strong>${GOAL_BOUNCES} Spanner</strong> aus der Lagune!`,
        controls: [
          '<strong>WASD / Pfeiltasten</strong> oder <strong>Maus</strong>: Frei 360° schwimmen',
          '<strong>Schwimmring-Rammen:</strong> +15 Pkt · <strong>Doppel-Abpraller:</strong> +25 Bonus',
          '<strong>[LEERTASTE / ENTER / Klick]:</strong> Wellen-Stoß (1.4s CD)',
          '<strong>🍹 Poolbar-Tabletts:</strong> +20% Wohlfühl-Ruhe &amp; +25 Pkt',
        ],
        risk: `Jeder Spanner, der ${partnerName} erreicht, kostet -25% Wohlfühl-Ruhe!`,
        accentColor: '#06b6d4',
      },
      () => {
        if (!destroyed) innerCleanup = startStage();
      }
    );
  } else {
    innerCleanup = startStage();
  }

  return function cleanup() {
    if (destroyed) return;
    destroyed = true;
    if (typeof closeBrief === 'function') {
      try { closeBrief(); } catch { /* ignore */ }
    }
    if (typeof innerCleanup === 'function') {
      innerCleanup();
    }
  };
}

