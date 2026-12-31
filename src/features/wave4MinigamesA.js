// Project Love Fighter v4.0 — Wave 4 Pop-Art Minigames Pack A
// 1. launchBluetenDruckerei   — Conveyor-belt banknote stamping reaction game (Space / Enter / Click)
// 2. launchMonikasFridgePacMan — Classic Pac-Man fridge chase („Monikas Kühlschrank plündern“)
// 3. launchOmaTheaFotoalbum    — 4x3 12-tile Pop-Art photo puzzle using all 30 real Drive photos

import { mountComicStageShell } from '../ui/comicStageShell.js';
import { mountReadyOverlay } from '../ui/readyOverlay.js';
import { showCenteredResultOverlay } from '../ui/centeredResultOverlay.js';
import {
  shouldSpawnRarePokeball,
  pickRarePokeballKind,
  getRarePokeballLabel,
  drawPopArtPokeballPickup,
  awardRarePokeballToPlayer,
} from './rarePokeballHelper.js';

const INK = '#090d16';

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

// ===========================================================================
// 1. BLÜTEN-DRUCKEREI (Conveyor-Belt Hydraulic Stamp Press Reaction Game)
// ===========================================================================

export function launchBluetenDruckerei(container, options = {}, deps = {}, onFinish = () => {}) {
  if (!container) return () => {};
  const CW = 820;
  const CH = 470;
  const sound = deps?.sound || null;
  const player = options?.player || null;
  const isLaunder = options?.variant === 'launder';
  const difficulty = Math.max(1, Math.min(3, Number(options?.difficulty) || 1));
  const hasHostAbort = Boolean(container.closest?.('.modal-card')?.querySelector?.('.minigame-abort-bar'));

  const TARGET_CLEAN = 8;
  const MAX_ERRORS = 4;
  const STAMP_X = CW * 0.5;
  const BELT_Y = 300;
  const SHEET_W = 112;
  const SHEET_H = 62;

  let cleanedUp = false;
  let finished = false;
  let exitDispatched = false;
  let finishPayload = null;
  let readyOverlay = null;
  let resultOverlay = null;
  let rafId = 0;
  let lastT = performance.now();
  let animTime = 0;

  let timeLeft = 36.0;
  let cleanStamped = 0;
  let errors = 0;
  let streak = 0;
  let maxStreak = 0;
  let score = 0;
  let gotPokeball = null;

  let stampPiston = 0; // 0 (up) .. 1 (slammed down)
  let stampReturning = false;
  let stampCooldown = 0;
  let shakeTimer = 0;
  let beltOffset = 0;
  let uvFlash = 0;
  let feedbackText = '';
  let feedbackColor = '#fde047';
  let feedbackTimer = 0;

  const sheets = [];
  const particles = [];
  let spawnTimer = 0.25;
  let sheetCounter = 0;

  const wantBall = shouldSpawnRarePokeball(0.24);
  const ballKind = pickRarePokeballKind(0.3);
  let ballSpawned = false;

  function spawnNextSheet() {
    sheetCounter++;
    const isTrap = sheetCounter >= 3 && sheetCounter % 4 === 0;
    const hasRareBall = wantBall && !ballSpawned && !isTrap && sheetCounter === 5;
    if (hasRareBall) ballSpawned = true;

    const baseSpeed = 205 + difficulty * 26 + Math.min(115, streak * 16) + (Math.random() - 0.5) * 34;
    sheets.push({
      id: sheetCounter,
      x: -SHEET_W * 0.65,
      y: BELT_Y - SHEET_H * 0.5 - 6,
      vx: baseSpeed,
      isTrap,
      hasRareBall,
      stamped: false,
      grade: null, // 'perfect' | 'good' | 'crooked' | 'trap_hit'
      stampOffset: 0,
    });
  }

  function spawnSparks(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const spd = 65 + Math.random() * 145;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 40,
        r: 2.5 + Math.random() * 3.5,
        color,
        life: 0.42,
        maxLife: 0.42,
      });
    }
  }

  function showFeedback(text, color) {
    feedbackText = text;
    feedbackColor = color;
    feedbackTimer = 0.95;
  }

  const getBadges = () => {
    const list = [
      { icon: '⏱️', label: `${Math.max(0, timeLeft).toFixed(1)}s`, tone: timeLeft <= 8 ? 'coral' : 'amber' },
      { icon: '💵', label: `${cleanStamped} / ${TARGET_CLEAN}`, tone: cleanStamped >= TARGET_CLEAN ? 'emerald' : 'ocean' },
      { icon: '🚨', label: `Fehler: ${errors}/${MAX_ERRORS}`, tone: errors >= MAX_ERRORS - 1 ? 'coral' : 'dark' },
    ];
    if (streak >= 2) list.push({ icon: '🔥', label: `${streak}× SERIE`, tone: 'amber' });
    if (gotPokeball) list.push({ icon: '🔴', label: '+1 BALL', tone: 'coral' });
    return list;
  };

  const titleLabel = isLaunder ? 'UV-Geldwäsche' : 'Blüten-Druckerei';

  container.innerHTML = '';
  const shell = mountComicStageShell(container, {
    title: `💵 ${titleLabel.toUpperCase()}`,
    subtitle: 'Förderband-Prägepresse · Drücke [LEERTASTE], sobald der Schein exakt unter dem Stempel liegt!',
    badges: getBadges(),
    controlsHint: '[LEERTASTE] / [ENTER] / Maus-Klick: Stempel heruntersausen lassen · Rot markierte Köder-Bögen ungestempelt durchlassen!',
    accent: '#a855f7',
    hasHostAbort,
    onAbort: () =>
      completeOnce({
        won: cleanStamped >= TARGET_CLEAN,
        scoreRatio: clamp(cleanStamped / TARGET_CLEAN, 0, 1),
        perfect: false,
        summary: `${titleLabel} abgebrochen.`,
      }),
  });

  shell.stageEl.style.cssText =
    'padding:8px 12px; background:#090d16; display:flex; flex-direction:column; align-items:center; gap:8px;';
  shell.stageEl.innerHTML = `
    <div id="bd-stage" style="position:relative; width:100%; max-width:${CW}px; display:flex; justify-content:center;">
      <canvas
        id="cp-canvas"
        class="minigame-canvas"
        style="width:100%; max-width:${CW}px; height:auto; aspect-ratio:${CW} / ${CH}; border-radius:12px; border:3.5px solid ${INK}; box-shadow:6px 6px 0 ${INK}; display:block; background:#0f172a; cursor:pointer;"
      ></canvas>
    </div>
    <div style="display:flex; justify-content:center; gap:10px;">
      <button type="button" id="cp-stamp-btn" class="btn btn-amber" style="padding:8px 22px; font-weight:900; font-size:14px; border:2.5px solid #090d16; box-shadow:3px 3px 0 #090d16;">
        ⚙️ STEMPEL PRESSEN [LEERTASTE]
      </button>
    </div>
  `;

  const stageWrap = shell.stageEl.querySelector('#bd-stage');
  const canvas = shell.stageEl.querySelector('#cp-canvas');
  const stampBtn = shell.stageEl.querySelector('#cp-stamp-btn');
  const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2.5);
  canvas.width = Math.round(CW * dpr);
  canvas.height = Math.round(CH * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  readyOverlay = mountReadyOverlay(stageWrap, {
    title: titleLabel,
    badge: `ZIEL: ${TARGET_CLEAN} SCHEINE`,
    playerColor: '#c084fc',
    playerLabel: 'UNTEN FAHREN SCHEINE VORBEI · OBEN SITZT DER STEMPEL',
    rewardText: isLaunder ? '92 % Braves Geld & -1 ⭐ Fahndung' : '+540 € Heißes Geld',
    accentColor: '#a855f7',
    controls: [
      '[LEERTASTE] / Klick: Stempel genau über dem Papier schlagen',
      'Rote Köder-Scheine NICHT stempeln!',
    ],
    onStart: () => {
      lastT = performance.now();
    },
  });

  function completeOnce(override = null) {
    if (exitDispatched) return;
    exitDispatched = true;
    const p =
      override ||
      finishPayload || {
        won: cleanStamped >= TARGET_CLEAN,
        scoreRatio: clamp(cleanStamped / TARGET_CLEAN, 0, 1),
        perfect: errors === 0 && cleanStamped >= TARGET_CLEAN,
        summary: `${cleanStamped}/${TARGET_CLEAN} Scheine geprägt.`,
      };
    if (p.won && gotPokeball && player) {
      awardRarePokeballToPlayer(player, gotPokeball, sound);
    }
    cleanup();
    onFinish?.(p);
  }

  function finishGame(won, msg) {
    if (finished) return;
    finished = true;
    readyOverlay?.destroy();
    const ballNote = won && gotPokeball ? ` · Bonus: +1 ${getRarePokeballLabel(gotPokeball)}!` : '';
    finishPayload = {
      won,
      score,
      cleanStamped,
      errors,
      maxStreak,
      gotPokeball: won ? gotPokeball : null,
      scoreRatio: Number(clamp(cleanStamped / TARGET_CLEAN, 0, 1).toFixed(2)),
      perfect: won && errors === 0,
      summary: `${msg}${ballNote}`,
    };
    won ? sound?.loveFanfare?.() : sound?.siren?.();
    resultOverlay = showCenteredResultOverlay(stageWrap, {
      won,
      stampText: won ? 'DRUCKFRISCH!' : 'AUSSCHUSS!',
      summaryHtml: `${msg}${ballNote}`,
      exitBtnId: 'bd-exit-btn',
      onExit: () => completeOnce(),
    });
  }

  function triggerStamp() {
    if (finished || readyOverlay?.isWaiting() || stampCooldown > 0) return;
    stampPiston = 1.0;
    stampReturning = true;
    stampCooldown = 0.24;
    shakeTimer = 0.14;
    uvFlash = 1.0;

    // Find closest unstamped sheet near STAMP_X
    let best = null;
    let bestDist = Infinity;
    for (const sh of sheets) {
      if (sh.stamped) continue;
      const d = Math.abs(sh.x - STAMP_X);
      if (d < bestDist) {
        bestDist = d;
        best = sh;
      }
    }

    if (!best || bestDist > SHEET_W * 0.72) {
      // Stamped bare conveyor belt!
      errors++;
      streak = 0;
      showFeedback('INS LEERE GESTEMPELT!', '#ef4444');
      spawnSparks(STAMP_X, BELT_Y - 12, '#ef4444', 10);
      sound?.bump?.();
    } else if (best.isTrap) {
      best.stamped = true;
      best.grade = 'trap_hit';
      best.stampOffset = STAMP_X - best.x;
      errors++;
      streak = 0;
      showFeedback('UV-KÖDER GESTEMPELT!', '#ef4444');
      spawnSparks(STAMP_X, BELT_Y - 22, '#ef4444', 18);
      sound?.stealthAlert?.();
    } else if (bestDist <= 20) {
      // Bullseye hologram seal!
      best.stamped = true;
      best.grade = 'perfect';
      best.stampOffset = STAMP_X - best.x;
      cleanStamped++;
      streak++;
      maxStreak = Math.max(maxStreak, streak);
      score += 150 + streak * 30;
      if (best.hasRareBall) {
        best.hasRareBall = false;
        gotPokeball = ballKind;
        showFeedback(`PERFEKT + ${getRarePokeballLabel(ballKind)}!`, '#fde047');
        sound?.shinySparkle?.();
      } else {
        showFeedback(`★ PERFEKTES HOLOGRAMM (${streak}×)!`, '#34d399');
        sound?.cashRegister?.();
      }
      spawnSparks(STAMP_X, BELT_Y - 22, '#fde047', 18);
    } else if (bestDist <= 46) {
      best.stamped = true;
      best.grade = 'good';
      best.stampOffset = STAMP_X - best.x;
      cleanStamped++;
      streak++;
      maxStreak = Math.max(maxStreak, streak);
      score += 95;
      if (best.hasRareBall) {
        best.hasRareBall = false;
        gotPokeball = ballKind;
        sound?.shinySparkle?.();
      }
      showFeedback('SAUBER GEPRÄGT!', '#4ade80');
      spawnSparks(STAMP_X, BELT_Y - 22, '#34d399', 12);
      sound?.tone?.(620, 0.07, 'triangle', 0.09, 880);
    } else {
      best.stamped = true;
      best.grade = 'crooked';
      best.stampOffset = STAMP_X - best.x;
      errors++;
      streak = 0;
      showFeedback('SCHIEF AM RAND!', '#f97316');
      spawnSparks(STAMP_X, BELT_Y - 22, '#f97316', 10);
      sound?.tone?.(220, 0.08, 'sawtooth', 0.08, 150);
    }

    if (cleanStamped >= TARGET_CLEAN) {
      finishGame(
        true,
        `💵 <strong>${cleanStamped} lupenreine Blüten</strong> am Förderband geprägt (${score} Pkt., Max-Serie ${maxStreak}×)!`
      );
    } else if (errors >= MAX_ERRORS) {
      finishGame(false, `🚨 Zu viel Fehldruck-Ausschuss (${errors} Fehler, ${cleanStamped}/${TARGET_CLEAN} sauber)!`);
    }
  }

  const onKeyDown = (e) => {
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'enter') e.preventDefault();
    if (finished) {
      if (k === ' ' || k === 'enter' || k === 'escape') {
        e.preventDefault();
        e.stopPropagation();
        completeOnce();
      }
      return;
    }
    if (readyOverlay?.isWaiting()) return;
    if ((k === ' ' || k === 'enter') && !e.repeat) {
      triggerStamp();
    }
  };

  window.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('pointerdown', triggerStamp);
  stampBtn?.addEventListener('click', triggerStamp);

  let lastBadgeKey = '';
  function syncBadges() {
    const key = `${Math.ceil(timeLeft)}:${cleanStamped}:${errors}:${streak}:${gotPokeball || ''}`;
    if (key !== lastBadgeKey) {
      lastBadgeKey = key;
      shell.setBadges(getBadges());
    }
  }

  function step(dt) {
    animTime += dt;
    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
    if (uvFlash > 0) uvFlash = Math.max(0, uvFlash - dt * 3.5);
    if (feedbackTimer > 0) feedbackTimer = Math.max(0, feedbackTimer - dt);
    if (stampCooldown > 0) stampCooldown = Math.max(0, stampCooldown - dt);
    if (stampReturning) {
      stampPiston = Math.max(0, stampPiston - dt * 6.5);
      if (stampPiston <= 0) stampReturning = false;
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
      else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
      }
    }

    if (finished || readyOverlay?.isWaiting()) return;

    timeLeft = Math.max(0, timeLeft - dt);
    if (timeLeft <= 0) {
      const won = cleanStamped >= TARGET_CLEAN;
      finishGame(
        won,
        won
          ? `💵 ${cleanStamped} saubere Scheine geprägt (${score} Pkt.)!`
          : `⏱️ Schicht vorbei (${cleanStamped}/${TARGET_CLEAN} saubere Scheine)!`
      );
      return;
    }

    beltOffset = (beltOffset + (220 + streak * 14) * dt) % 36;
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnNextSheet();
      spawnTimer = clamp(1.38 - streak * 0.05, 0.86, 1.45);
    }

    for (let i = sheets.length - 1; i >= 0; i--) {
      const sh = sheets[i];
      sh.x += sh.vx * dt;
      if (sh.x > CW + SHEET_W) {
        if (!sh.stamped && !sh.isTrap) {
          // Missed a valid blank banknote!
          errors++;
          streak = 0;
          showFeedback('BLÜTE UNGESTEMPELT DURCHGERUTSCHT!', '#f97316');
          sound?.tone?.(210, 0.07, 'sawtooth', 0.07, 140);
          if (errors >= MAX_ERRORS) {
            finishGame(false, `🚨 Zu viele Bögen verpasst (${cleanStamped}/${TARGET_CLEAN} geprägt)!`);
            return;
          }
        } else if (!sh.stamped && sh.isTrap) {
          score += 40;
          showFeedback('✓ KÖDER DURCHGELASSEN (+40)', '#38bdf8');
        }
        sheets.splice(i, 1);
      }
    }

    syncBadges();
  }

  function render() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.save();
    if (shakeTimer > 0) {
      ctx.translate((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7);
    }

    // Backroom UV printshop brick & neon backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, CH);
    bg.addColorStop(0, '#1e1b4b');
    bg.addColorStop(0.6, '#0f172a');
    bg.addColorStop(1, '#090d16');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CW, CH);

    // Subtle UV purple ceiling glow
    const uvGlow = ctx.createRadialGradient(STAMP_X, 60, 14, STAMP_X, 170, 290);
    uvGlow.addColorStop(0, `rgba(192, 132, 252, ${0.32 + uvFlash * 0.25})`);
    uvGlow.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = uvGlow;
    ctx.fillRect(0, 0, CW, CH);

    // Target vertical alignment laser guide under stamp center
    ctx.save();
    ctx.setLineDash([7, 6]);
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.58)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(STAMP_X, 128);
    ctx.lineTo(STAMP_X, BELT_Y + 24);
    ctx.stroke();
    ctx.restore();

    // Target Green Sweet-Spot Bracket on Conveyor Belt
    ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(STAMP_X - SHEET_W * 0.5 - 6, BELT_Y - SHEET_H - 12, SHEET_W + 12, SHEET_H + 12, 8);
    ctx.fill();
    ctx.stroke();

    // Industrial Steel Conveyor Belt & Rollers
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(-12, BELT_Y, CW + 24, 58, 12);
    ctx.fill();
    ctx.stroke();

    // Moving belt treads
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 4;
    for (let bx = -36 + beltOffset; bx < CW + 36; bx += 36) {
      ctx.beginPath();
      ctx.moveTo(bx, BELT_Y + 3);
      ctx.lineTo(bx - 10, BELT_Y + 24);
      ctx.stroke();
    }

    // Spinning brass belt rollers
    for (let rx = 55; rx < CW; rx += 118) {
      ctx.save();
      ctx.translate(rx, BELT_Y + 38);
      ctx.rotate(animTime * 5.2);
      ctx.fillStyle = '#64748b';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-11, 0);
      ctx.lineTo(11, 0);
      ctx.moveTo(0, -11);
      ctx.lineTo(0, 11);
      ctx.stroke();
      ctx.restore();
    }

    // Moving Banknote Sheets on the Belt
    for (const sh of sheets) {
      ctx.save();
      ctx.translate(sh.x, sh.y);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.8;

      if (sh.isTrap) {
        // Red Police-Marked UV Decoy Sheet
        ctx.fillStyle = '#fecdd3';
        ctx.beginPath();
        ctx.roundRect(-SHEET_W / 2, -SHEET_H / 2, SHEET_W, SHEET_H, 6);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#e11d48';
        ctx.lineWidth = 3;
        ctx.strokeRect(-SHEET_W / 2 + 6, -SHEET_H / 2 + 6, SHEET_W - 12, SHEET_H - 12);
        ctx.fillStyle = '#be123c';
        ctx.font = '900 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('✖ UV-KÖDER', 0, 4);
      } else {
        // Cotton Banknote Paper (turns crisp emerald 100 € once stamped!)
        const stampedGood = sh.grade === 'perfect' || sh.grade === 'good';
        ctx.fillStyle = stampedGood ? '#bbf7d0' : sh.grade === 'crooked' ? '#fed7aa' : '#f8fafc';
        ctx.beginPath();
        ctx.roundRect(-SHEET_W / 2, -SHEET_H / 2, SHEET_W, SHEET_H, 6);
        ctx.fill();
        ctx.stroke();

        // Hologram foil strip on right side
        ctx.fillStyle = sh.grade === 'perfect' ? '#facc15' : '#cbd5e1';
        ctx.fillRect(SHEET_W / 2 - 18, -SHEET_H / 2 + 4, 9, SHEET_H - 8);

        // Inner watermark frame
        ctx.strokeStyle = stampedGood ? '#15803d' : '#94a3b8';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(-SHEET_W / 2 + 7, -SHEET_H / 2 + 7, SHEET_W - 28, SHEET_H - 14);

        if (sh.stamped) {
          ctx.save();
          ctx.translate(clamp(sh.stampOffset, -36, 36), 0);
          if (sh.grade === 'crooked') ctx.rotate(0.22);
          ctx.fillStyle = sh.grade === 'crooked' ? '#ea580c' : '#16a34a';
          ctx.font = '900 18px "Space Grotesk", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('100 €', -5, 6);
          ctx.restore();
        } else {
          ctx.fillStyle = '#64748b';
          ctx.font = '800 11px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('BLANKO', -6, 4);
        }

        if (sh.hasRareBall) {
          drawPopArtPokeballPickup(ctx, -28, -4, 12, ballKind, animTime);
        }
      }
      ctx.restore();
    }

    // Upper Hydraulic Embossing Stamp Press Assembly (Top Center!)
    const headDrop = stampPiston * 108;
    ctx.save();
    // Top steel gantry beam
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.fillRect(STAMP_X - 150, 0, 300, 44);
    ctx.strokeRect(STAMP_X - 150, 0, 300, 44);

    // Chrome hydraulic piston rods
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(STAMP_X - 28, 44, 16, 62 + headDrop);
    ctx.strokeRect(STAMP_X - 28, 44, 16, 62 + headDrop);
    ctx.fillRect(STAMP_X + 12, 44, 16, 62 + headDrop);
    ctx.strokeRect(STAMP_X + 12, 44, 16, 62 + headDrop);

    // Heavy Brass & Purple-Steel Stamp Block
    const headY = 98 + headDrop;
    ctx.fillStyle = '#7e22ce';
    ctx.beginPath();
    ctx.roundRect(STAMP_X - 68, headY, 136, 54, 10);
    ctx.fill();
    ctx.stroke();

    // Brass embossing die plate underneath
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.roundRect(STAMP_X - 58, headY + 46, 116, 16, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.font = '900 14px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('100 € PRÄGER', STAMP_X, headY + 31);
    ctx.restore();

    // Sparks & Feedback Banner
    for (const p of particles) {
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (feedbackTimer > 0 && feedbackText) {
      ctx.save();
      ctx.font = '900 18px "Space Grotesk", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = INK;
      ctx.strokeText(feedbackText, STAMP_X, 418);
      ctx.fillStyle = feedbackColor;
      ctx.fillText(feedbackText, STAMP_X, 418);
      ctx.restore();
    }

    ctx.restore();
  }

  function loop(now) {
    if (cleanedUp) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    step(dt);
    render();
    rafId = requestAnimationFrame(loop);
  }

  function cleanup() {
    if (cleanedUp) return;
    cleanedUp = true;
    readyOverlay?.destroy();
    resultOverlay?.destroy();
    resultOverlay = null;
    shell?.destroy();
    cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown);
    canvas.removeEventListener('pointerdown', triggerStamp);
    stampBtn?.removeEventListener('click', triggerStamp);
  }

  window.__PLF_BLUETEN_STATE__ = () => ({
    finished,
    timeLeft,
    cleanStamped,
    errors,
    streak,
    score,
    gotPokeball,
    readyWaiting: Boolean(readyOverlay?.isWaiting()),
    hasExitBtn: Boolean(container.querySelector('#bd-exit-btn')),
    forceFinish: (w = true) => {
      if (w) cleanStamped = Math.max(cleanStamped, TARGET_CLEAN);
      finishGame(w, w ? '8/8 Blüten sauber geprägt!' : 'Fehldruck-Alarm!');
    },
  });

  render();
  rafId = requestAnimationFrame(loop);
  return cleanup;
}

// ===========================================================================
// 2. MONIKAS KÜHLSCHRANK PLÜNDERN (Classic Pac-Man Fridge-Shelf Labyrinth)
// ===========================================================================

const FRIDGE_MAP = [
  '#################',
  '#P..c...#...c..P#',
  '#.##.##.#.##.##.#',
  '#...............#',
  '#.##.#.###.#.##.#',
  'T....#..B..#....T',
  '#.##.#.###.#.##.#',
  '#......c.c......#',
  '#.##.##.#.##.##.#',
  '#P..c.......c..P#',
  '#################',
];

export function launchMonikasFridgePacMan(container, player, deps = {}, onFinish = () => {}) {
  if (!container) return () => {};
  const COLS = 17;
  const ROWS = 11;
  const CELL = 40;
  const GRID_X = 70;
  const GRID_Y = 20;
  const CW = 820;
  const CH = 480;
  const sound = deps?.sound || null;
  const isAnni = player?.id === 'mausi';
  const hasHostAbort = Boolean(container.closest?.('.modal-card')?.querySelector?.('.minigame-abort-bar'));

  let cleanedUp = false;
  let finished = false;
  let exitDispatched = false;
  let finishPayload = null;
  let readyOverlay = null;
  let resultOverlay = null;
  let rafId = 0;
  let lastT = performance.now();
  let animTime = 0;

  let timeLeft = 45.0;
  let puddingTimer = 0;
  let score = 0;
  let lives = 2;
  let invulnTimer = 0;
  let gotPokeball = null;

  // Parse maze: '#' = glass fridge shelf/bottle divider, '.' = Käse/Traube, 'c' = Schokoriegel, 'P' = Pudding-Löffel
  const walls = [];
  const snacks = [];
  let totalSnacks = 0;
  let eatenSnacks = 0;

  const rareBall = {
    active: shouldSpawnRarePokeball(0.26),
    kind: pickRarePokeballKind(0.3),
    c: 8,
    r: 5,
    spawned: false,
    taken: false,
  };

  for (let r = 0; r < ROWS; r++) {
    walls[r] = [];
    for (let c = 0; c < COLS; c++) {
      const ch = FRIDGE_MAP[r][c];
      walls[r][c] = ch === '#';
      if (ch === '.' || ch === 'c' || ch === 'P') {
        const kind = ch === 'P' ? 'pudding' : ch === 'c' ? 'choco' : (r + c) % 2 === 0 ? 'cheese' : 'grape';
        snacks.push({ c, r, kind, eaten: false });
        totalSnacks++;
      }
    }
  }

  const hero = {
    x: 8.5,
    y: 7.5,
    dirX: 0,
    dirY: 0,
    wantX: 0,
    wantY: 0,
    speed: 4.7,
    mouthPhase: 0,
  };

  // Monikas 3 Schutzgeister: Wachsames Auge, Erhobener Zeigefinger, Schüssel Rohkost
  const ghosts = [
    { id: 'eye', name: 'Wachsames Auge', x: 4.5, y: 3.5, dirX: 1, dirY: 0, speed: 3.25, homeX: 8.5, homeY: 3.5, color: '#38bdf8' },
    { id: 'finger', name: 'Erhobener Zeigefinger', x: 12.5, y: 3.5, dirX: -1, dirY: 0, speed: 3.15, homeX: 8.5, homeY: 3.5, color: '#f59e0b' },
    { id: 'veggie', name: 'Schüssel Rohkost', x: 8.5, y: 3.5, dirX: 0, dirY: -1, speed: 2.95, homeX: 8.5, homeY: 3.5, color: '#22c55e' },
  ];

  function isWall(c, r) {
    if (r < 0 || r >= ROWS) return true;
    if (c < 0 || c >= COLS) return r !== 5; // Chiller wrap-around tunnel on row 5!
    return walls[r][c];
  }

  const getBadges = () => {
    const pct = totalSnacks > 0 ? Math.round((eatenSnacks / totalSnacks) * 100) : 0;
    const list = [
      { icon: '⏱️', label: `${Math.max(0, timeLeft).toFixed(0)}s`, tone: timeLeft <= 8 ? 'coral' : 'amber' },
      { icon: '🧀', label: `${pct} % geplündert`, tone: pct >= 70 ? 'emerald' : 'ocean' },
      { icon: '❤️', label: `${lives} Leben`, tone: lives <= 1 ? 'coral' : 'emerald' },
    ];
    if (puddingTimer > 0) list.push({ icon: '🍮', label: `PUDDING ${puddingTimer.toFixed(1)}s`, tone: 'amber' });
    if (gotPokeball) list.push({ icon: '🔴', label: '+1 BALL', tone: 'coral' });
    return list;
  };

  container.innerHTML = '';
  const shell = mountComicStageShell(container, {
    title: '🧀 MONIKAS KÜHLSCHRANK PLÜNDERN',
    subtitle: 'Am Brunnenweg 2 · Futtere Käsewürfel, Weintrauben & Schokoriegel — der Pudding-Löffel macht dich unaufhaltsam!',
    portraitUrl: deps?.portraits?.monika || '',
    badges: getBadges(),
    controlsHint: 'WASD / Pfeiltasten: Durch die Kühlschrankfächer flitzen · Großer Löffel Pudding 🍮 vertreibt Monikas Schutzgeister!',
    accent: '#38bdf8',
    hasHostAbort,
    onAbort: () =>
      completeOnce({
        won: eatenSnacks >= Math.ceil(totalSnacks * 0.7),
        score,
        gotPokeball: null,
        summary: 'Kühlschrank-Beutezug beendet.',
      }),
  });

  shell.stageEl.style.cssText =
    'padding:8px 12px; background:#090d16; display:flex; flex-direction:column; align-items:center; gap:6px;';
  shell.stageEl.innerHTML = `
    <div id="mf-stage" style="position:relative; width:100%; max-width:${CW}px; display:flex; justify-content:center;">
      <canvas
        id="mf-canvas"
        class="minigame-canvas"
        style="width:100%; max-width:${CW}px; height:auto; aspect-ratio:${CW} / ${CH}; border-radius:12px; border:3.5px solid ${INK}; box-shadow:6px 6px 0 ${INK}; display:block; background:#e0f2fe;"
      ></canvas>
    </div>
  `;

  const stageWrap = shell.stageEl.querySelector('#mf-stage');
  const canvas = shell.stageEl.querySelector('#mf-canvas');
  const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2.5);
  canvas.width = Math.round(CW * dpr);
  canvas.height = Math.round(CH * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  readyOverlay = mountReadyOverlay(stageWrap, {
    title: 'Monikas Kühlschrank plündern',
    badge: 'PAC-MAN JAGD',
    playerColor: isAnni ? '#ec4899' : '#facc15',
    playerLabel: 'KÄSE, TRAUBEN & SCHOKI FUTTERN · PUDDING MACHT MUTIG',
    rewardText: '+4 Hirn & +6 Schritte',
    accentColor: '#38bdf8',
    controls: [
      'WASD / Pfeiltasten: Durch die Fächer steuern',
      'Schutzgeister meiden: Auge, Zeigefinger & Rohkost',
      '4× Pudding-Löffel in den Ecken = Schutzgeister verjagen!',
    ],
    onStart: () => {
      lastT = performance.now();
    },
  });

  function completeOnce(override = null) {
    if (exitDispatched) return;
    exitDispatched = true;
    const pct = totalSnacks > 0 ? eatenSnacks / totalSnacks : 0;
    const p =
      override ||
      finishPayload || {
        won: pct >= 0.7,
        score,
        eatenSnacks,
        totalSnacks,
        gotPokeball,
        summary: `${Math.round(pct * 100)} % des Kühlschranks geplündert!`,
      };
    if (p.won && gotPokeball && player) {
      awardRarePokeballToPlayer(player, gotPokeball, sound);
    }
    cleanup();
    onFinish?.(p);
  }

  function finishGame(won, msg) {
    if (finished) return;
    finished = true;
    readyOverlay?.destroy();
    const ballNote = won && gotPokeball ? ` · Bonus: +1 ${getRarePokeballLabel(gotPokeball)}!` : '';
    finishPayload = {
      won,
      score,
      eatenSnacks,
      totalSnacks,
      gotPokeball: won ? gotPokeball : null,
      summary: `${msg}${ballNote}`,
    };
    won ? sound?.loveFanfare?.() : sound?.bump?.();
    resultOverlay = showCenteredResultOverlay(stageWrap, {
      won,
      stampText: won ? 'SATT & GLÜCKLICH!' : 'ROHKOST-ALARM!',
      summaryHtml: `${msg}${ballNote}`,
      exitBtnId: 'mf-exit-btn',
      onExit: () => completeOnce(),
    });
  }

  const onKeyDown = (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (finished) {
      if (k === 'enter' || k === ' ' || k === 'escape') {
        e.preventDefault();
        e.stopPropagation();
        completeOnce();
      }
      return;
    }
    if (k === 'arrowleft' || k === 'a') {
      hero.wantX = -1;
      hero.wantY = 0;
    } else if (k === 'arrowright' || k === 'd') {
      hero.wantX = 1;
      hero.wantY = 0;
    } else if (k === 'arrowup' || k === 'w') {
      hero.wantX = 0;
      hero.wantY = -1;
    } else if (k === 'arrowdown' || k === 's') {
      hero.wantX = 0;
      hero.wantY = 1;
    }
  };

  const onPointerDown = (e) => {
    if (finished || readyOverlay?.isWaiting()) return;
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * CW;
    const my = ((e.clientY - rect.top) / rect.height) * CH;
    const hx = GRID_X + hero.x * CELL;
    const hy = GRID_Y + hero.y * CELL;
    const dx = mx - hx;
    const dy = my - hy;
    if (Math.abs(dx) > Math.abs(dy)) {
      hero.wantX = dx >= 0 ? 1 : -1;
      hero.wantY = 0;
    } else {
      hero.wantX = 0;
      hero.wantY = dy >= 0 ? 1 : -1;
    }
  };

  window.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('pointerdown', onPointerDown);

  function moveGridEntity(ent, spd, dt, isGhost = false) {
    const cx = Math.floor(ent.x);
    const cy = Math.floor(ent.y);
    const centerX = cx + 0.5;
    const centerY = cy + 0.5;
    const distToCenter = Math.hypot(ent.x - centerX, ent.y - centerY);

    if (!isGhost) {
      // Turn cleanly at intersections or reverse immediately
      if (ent.wantX !== 0 || ent.wantY !== 0) {
        const isReverse = ent.wantX === -ent.dirX && ent.wantY === -ent.dirY && (ent.dirX !== 0 || ent.dirY !== 0);
        if (isReverse) {
          ent.dirX = ent.wantX;
          ent.dirY = ent.wantY;
        } else if (distToCenter < 0.22 && !isWall(cx + ent.wantX, cy + ent.wantY)) {
          if (ent.wantX !== ent.dirX || ent.wantY !== ent.dirY) {
            ent.x = centerX;
            ent.y = centerY;
            ent.dirX = ent.wantX;
            ent.dirY = ent.wantY;
          }
        }
      }
    } else if (distToCenter < 0.14) {
      // Ghost intersection AI
      const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].filter(([dx, dy]) => !isWall(cx + dx, cy + dy) && !(dx === -ent.dirX && dy === -ent.dirY));

      if (dirs.length === 0) {
        ent.dirX = -ent.dirX;
        ent.dirY = -ent.dirY;
      } else {
        let chosen = dirs[0];
        if (puddingTimer > 0) {
          // Flee away from player!
          dirs.sort(
            (a, b) =>
              Math.hypot(cx + b[0] - hero.x, cy + b[1] - hero.y) -
              Math.hypot(cx + a[0] - hero.x, cy + a[1] - hero.y)
          );
          chosen = dirs[0];
        } else if (ent.id === 'eye' && Math.random() < 0.72) {
          // Chaser AI
          dirs.sort(
            (a, b) =>
              Math.hypot(cx + a[0] - hero.x, cy + a[1] - hero.y) -
              Math.hypot(cx + b[0] - hero.x, cy + b[1] - hero.y)
          );
          chosen = dirs[0];
        } else if (ent.id === 'finger' && Math.random() < 0.65) {
          // Ambusher ahead of player
          const tx = hero.x + hero.dirX * 3;
          const ty = hero.y + hero.dirY * 3;
          dirs.sort((a, b) => Math.hypot(cx + a[0] - tx, cy + a[1] - ty) - Math.hypot(cx + b[0] - tx, cy + b[1] - ty));
          chosen = dirs[0];
        } else {
          chosen = dirs[Math.floor(Math.random() * dirs.length)];
        }
        if (chosen[0] !== ent.dirX || chosen[1] !== ent.dirY) {
          ent.x = centerX;
          ent.y = centerY;
          ent.dirX = chosen[0];
          ent.dirY = chosen[1];
        }
      }
    }

    const nx = ent.x + ent.dirX * spd * dt;
    const ny = ent.y + ent.dirY * spd * dt;

    // Chiller wrap tunnel
    if (ny > 5 && ny < 6) {
      if (nx < 0.1) {
        ent.x = COLS - 0.15;
        return;
      }
      if (nx > COLS - 0.1) {
        ent.x = 0.15;
        return;
      }
    }

    const aheadC = Math.floor(nx + ent.dirX * 0.36);
    const aheadR = Math.floor(ny + ent.dirY * 0.36);
    if (!isWall(aheadC, aheadR)) {
      ent.x = nx;
      ent.y = ny;
    } else {
      ent.x = centerX;
      ent.y = centerY;
      if (isGhost) {
        ent.dirX = 0;
        ent.dirY = 0;
      }
    }
  }

  let lastBadgeKey = '';
  function syncBadges() {
    const key = `${Math.ceil(timeLeft)}:${eatenSnacks}:${lives}:${Math.ceil(puddingTimer)}:${gotPokeball || ''}`;
    if (key !== lastBadgeKey) {
      lastBadgeKey = key;
      shell.setBadges(getBadges());
    }
  }

  function step(dt) {
    animTime += dt;
    if (finished || readyOverlay?.isWaiting()) return;

    timeLeft = Math.max(0, timeLeft - dt);
    if (puddingTimer > 0) puddingTimer = Math.max(0, puddingTimer - dt);
    if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);

    const pct = totalSnacks > 0 ? eatenSnacks / totalSnacks : 0;
    if (timeLeft <= 0) {
      const won = pct >= 0.65;
      finishGame(
        won,
        won
          ? `🧀 <strong>${Math.round(pct * 100)} %</strong> von Monikas Kühlschrank leergefuttert (${score} Pkt.)!`
          : `⏱️ Monika kommt in die Küche (${Math.round(pct * 100)} % geplündert — Ziel: mind. 65 %)!`
      );
      return;
    }

    moveGridEntity(hero, hero.speed * (puddingTimer > 0 ? 1.14 : 1), dt, false);
    if (hero.dirX !== 0 || hero.dirY !== 0) hero.mouthPhase += dt * 16;

    // Spawn rare Pokéball in the center butter tray once 35% of snacks eaten
    if (rareBall.active && !rareBall.spawned && pct >= 0.35) {
      rareBall.spawned = true;
    }
    if (rareBall.spawned && !rareBall.taken && Math.hypot(hero.x - (rareBall.c + 0.5), hero.y - (rareBall.r + 0.5)) < 0.62) {
      rareBall.taken = true;
      gotPokeball = rareBall.kind;
      score += 250;
      sound?.shinySparkle?.();
    }

    // Eat snacks
    for (const sn of snacks) {
      if (sn.eaten) continue;
      if (Math.hypot(hero.x - (sn.c + 0.5), hero.y - (sn.r + 0.5)) < 0.52) {
        sn.eaten = true;
        eatenSnacks++;
        if (sn.kind === 'pudding') {
          puddingTimer = 7.0;
          score += 120;
          sound?.shinySparkle?.();
        } else if (sn.kind === 'choco') {
          score += 45;
          sound?.tone?.(680, 0.05, 'triangle', 0.07, 920);
        } else {
          score += 15;
          sound?.tone?.(440 + (eatenSnacks % 8) * 30, 0.03, 'sine', 0.04);
        }
      }
    }

    if (eatenSnacks >= totalSnacks) {
      finishGame(true, `🍮 <strong>100 % KOMPLETT LEERGEFUTTERT!</strong> Alle Snacks &amp; Schokoriegel verputzt (${score} Pkt.)!`);
      return;
    }

    // Move Monikas Schutzgeister
    for (const gh of ghosts) {
      const gSpd = gh.speed * (puddingTimer > 0 ? 0.62 : 1);
      moveGridEntity(gh, gSpd, dt, true);

      if (Math.hypot(gh.x - hero.x, gh.y - hero.y) < 0.62) {
        if (puddingTimer > 0) {
          // Chomp the Schutzgeist back to the butter tray!
          gh.x = gh.homeX;
          gh.y = gh.homeY;
          score += 200;
          sound?.cashRegister?.();
        } else if (invulnTimer <= 0) {
          lives--;
          invulnTimer = 2.0;
          hero.x = 8.5;
          hero.y = 7.5;
          hero.dirX = 0;
          hero.dirY = 0;
          sound?.bump?.();
          if (lives <= 0) {
            const won = pct >= 0.7;
            finishGame(
              won,
              won
                ? `🧀 Mit vollen Backen erwischt, aber schon <strong>${Math.round(pct * 100)} %</strong> verputzt (${score} Pkt.)!`
                : `🥗 „${gh.name}“ hat dich beim Naschen gestellt — iss erst deine Rohkost!`
            );
            return;
          }
        }
      }
    }

    syncBadges();
  }

  function drawSchutzgeist(gh, px, py) {
    ctx.save();
    ctx.translate(px, py);
    const scared = puddingTimer > 0;
    const bob = Math.sin(animTime * 8 + px * 0.05) * 2;
    ctx.translate(0, bob);

    if (scared) {
      ctx.fillStyle = '#60a5fa';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 14, Math.PI, 0);
      ctx.lineTo(14, 13);
      ctx.lineTo(7, 9);
      ctx.lineTo(0, 13);
      ctx.lineTo(-7, 9);
      ctx.lineTo(-14, 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-6, -4, 3.5, 3.5);
      ctx.fillRect(2.5, -4, 3.5, 3.5);
      ctx.restore();
      return;
    }

    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    if (gh.id === 'eye') {
      // Wachsames Auge
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(0, 0, 16, 11.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.arc(gh.dirX * 3, gh.dirY * 2, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(gh.dirX * 3.5, gh.dirY * 2.5, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (gh.id === 'finger') {
      // Erhobener Zeigefinger
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.roundRect(-8, -2, 16, 15, 5);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(-4, -16, 8, 17, 4);
      ctx.fill();
      ctx.stroke();
    } else {
      // Schüssel Rohkost
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(-5, -4, 7, 0, Math.PI * 2);
      ctx.arc(5, -4, 7, 0, Math.PI * 2);
      ctx.arc(0, -8, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f97316';
      ctx.fillRect(-3, -7, 6, 3);
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(0, -1, 14, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function render() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Cool illuminated refrigerator interior backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, CH);
    bg.addColorStop(0, '#bae6fd');
    bg.addColorStop(0.5, '#e0f2fe');
    bg.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CW, CH);

    // Outer rubber fridge door seal frame
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 8;
    ctx.strokeRect(GRID_X - 10, GRID_Y - 8, COLS * CELL + 20, ROWS * CELL + 16);

    // Maze cells: Glass fridge shelves & bottle racks
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const tx = GRID_X + c * CELL;
        const ty = GRID_Y + r * CELL;
        if (walls[r][c]) {
          ctx.fillStyle = '#0284c7';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.roundRect(tx + 2, ty + 2, CELL - 4, CELL - 4, 7);
          ctx.fill();
          ctx.stroke();
          // Glass shelf highlight strip
          ctx.fillStyle = 'rgba(224, 242, 254, 0.55)';
          ctx.fillRect(tx + 6, ty + 6, CELL - 12, 5);
        } else {
          ctx.strokeStyle = 'rgba(14, 116, 144, 0.14)';
          ctx.lineWidth = 1;
          ctx.strokeRect(tx, ty, CELL, CELL);
        }
      }
    }

    // Snacks (Käsewürfel, Weintrauben, Schokoriegel & Großer Löffel Pudding)
    for (const sn of snacks) {
      if (sn.eaten) continue;
      const cx = GRID_X + (sn.c + 0.5) * CELL;
      const cy = GRID_Y + (sn.r + 0.5) * CELL;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;

      if (sn.kind === 'pudding') {
        const pulse = 1 + Math.sin(animTime * 6) * 0.12;
        ctx.scale(pulse, pulse);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.45)';
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();
        // Big Vanilla/Caramel Pudding Cup + Spoon
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(0, 2, 10, Math.PI, 0);
        ctx.lineTo(8, 10);
        ctx.lineTo(-8, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#92400e';
        ctx.beginPath();
        ctx.ellipse(0, -4, 7, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(4, -3);
        ctx.lineTo(12, -12);
        ctx.stroke();
      } else if (sn.kind === 'choco') {
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.roundRect(-9, -6, 18, 12, 2.5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-3, -6, 7, 12);
      } else if (sn.kind === 'cheese') {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.roundRect(-6, -6, 12, 12, 2.5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ca8a04';
        ctx.beginPath();
        ctx.arc(-2, -1, 1.6, 0, Math.PI * 2);
        ctx.arc(2.5, 2, 1.4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Grapes
        ctx.fillStyle = '#9333ea';
        for (const [gx, gy] of [[-3, -2], [3, -2], [0, 3]]) {
          ctx.beginPath();
          ctx.arc(gx, gy, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    if (rareBall.spawned && !rareBall.taken) {
      drawPopArtPokeballPickup(
        ctx,
        GRID_X + (rareBall.c + 0.5) * CELL,
        GRID_Y + (rareBall.r + 0.5) * CELL,
        13,
        rareBall.kind,
        animTime
      );
    }

    // Hungry Chomping Pop-Art Cursor
    const hx = GRID_X + hero.x * CELL;
    const hy = GRID_Y + hero.y * CELL;
    const ang = hero.dirX !== 0 || hero.dirY !== 0 ? Math.atan2(hero.dirY, hero.dirX) : 0;
    const mouth = 0.12 + Math.abs(Math.sin(hero.mouthPhase)) * 0.55;

    ctx.save();
    ctx.translate(hx, hy);
    if (invulnTimer > 0 && Math.floor(animTime * 12) % 2 === 0) ctx.globalAlpha = 0.5;
    ctx.rotate(ang);
    ctx.fillStyle = puddingTimer > 0 ? '#fde047' : isAnni ? '#f472b6' : '#f59e0b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 15, mouth, Math.PI * 2 - mouth);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(3, -7, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Monikas 3 Schutzgeister
    for (const gh of ghosts) {
      drawSchutzgeist(gh, GRID_X + gh.x * CELL, GRID_Y + gh.y * CELL);
    }
  }

  function loop(now) {
    if (cleanedUp) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    step(dt);
    render();
    rafId = requestAnimationFrame(loop);
  }

  function cleanup() {
    if (cleanedUp) return;
    cleanedUp = true;
    readyOverlay?.destroy();
    resultOverlay?.destroy();
    resultOverlay = null;
    shell?.destroy();
    cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown);
    canvas.removeEventListener('pointerdown', onPointerDown);
  }

  window.__PLF_FRIDGE_STATE__ = () => ({
    finished,
    timeLeft,
    score,
    eatenSnacks,
    totalSnacks,
    lives,
    puddingTimer,
    gotPokeball,
    readyWaiting: Boolean(readyOverlay?.isWaiting()),
    hasExitBtn: Boolean(container.querySelector('#mf-exit-btn')),
    forceFinish: (w = true) => {
      if (w) eatenSnacks = totalSnacks;
      finishGame(w, w ? 'Kühlschrank komplett geplündert!' : 'Von Monikas Rohkost gestoppt!');
    },
  });

  render();
  rafId = requestAnimationFrame(loop);
  return cleanup;
}

// ===========================================================================
// 3. OMA THEAS FOTOALBUM (4x3 Pop-Art Photo-Assembly Puzzle · All 30 Photos!)
// ===========================================================================

const TOTAL_FOTOALBUM_PHOTOS = 30;

export function launchOmaTheaFotoalbum(container, player, deps = {}, onFinish = () => {}) {
  if (!container) return () => {};
  const CW = 820;
  const CH = 480;
  const COLS = 4;
  const ROWS = 3;
  const BOARD_W = 540;
  const BOARD_H = 405; // Exact 4:3 matching 640x480 Pop-Art .webp cards!
  const BOARD_X = 246;
  const BOARD_Y = 38;
  const TILE_W = BOARD_W / COLS;
  const TILE_H = BOARD_H / ROWS;

  const sound = deps?.sound || null;
  const hasHostAbort = Boolean(container.closest?.('.modal-card')?.querySelector?.('.minigame-abort-bar'));

  // Rotate across all 30 stylized Drive photos without repeating until all 30 seen!
  if (player && !Array.isArray(player._seenOmaPhotos)) player._seenOmaPhotos = [];
  const seen = player?._seenOmaPhotos || [];
  const allIndices = Array.from({ length: TOTAL_FOTOALBUM_PHOTOS }, (_, i) => i + 1);
  let pool = allIndices.filter((idx) => !seen.includes(idx));
  if (pool.length === 0) {
    if (player) player._seenOmaPhotos = [];
    pool = allIndices;
  }
  const forcedIdx = Number(deps?.photoIndex);
  const chosenIndex =
    Number.isFinite(forcedIdx) && forcedIdx >= 1 && forcedIdx <= TOTAL_FOTOALBUM_PHOTOS
      ? Math.floor(forcedIdx)
      : pool[Math.floor(Math.random() * pool.length)];
  if (player && !player._seenOmaPhotos.includes(chosenIndex)) {
    player._seenOmaPhotos.push(chosenIndex);
  }
  const padNum = String(chosenIndex).padStart(2, '0');
  const photoUrl = `./assets/fotoalbum/foto_${padNum}.webp`;

  let cleanedUp = false;
  let finished = false;
  let exitDispatched = false;
  let finishPayload = null;
  let readyOverlay = null;
  let resultOverlay = null;
  let rafId = 0;
  let lastT = performance.now();
  let animTime = 0;

  let timeLeft = 75.0;
  let swaps = 0;
  let cursorSlot = 0;
  let selectedSlot = -1;
  let showReference = false;
  let photoLoaded = false;

  // tiles[slot] = originalPieceIndex (0..11)
  const tiles = Array.from({ length: COLS * ROWS }, (_, i) => i);
  // Scramble cleanly with 9 random pair swaps, guaranteeing not already solved
  for (let s = 0; s < 9; s++) {
    const a = Math.floor(Math.random() * tiles.length);
    let b = Math.floor(Math.random() * tiles.length);
    if (a === b) b = (a + 5) % tiles.length;
    const tmp = tiles[a];
    tiles[a] = tiles[b];
    tiles[b] = tmp;
  }
  if (tiles.every((v, idx) => v === idx)) {
    const tmp = tiles[0];
    tiles[0] = tiles[11];
    tiles[11] = tmp;
  }

  function countCorrectTiles() {
    let ok = 0;
    for (let i = 0; i < tiles.length; i++) {
      if (tiles[i] === i) ok++;
    }
    return ok;
  }

  const photoImg = new Image();
  photoImg.onload = () => {
    photoLoaded = true;
  };
  photoImg.src = photoUrl;

  const getBadges = () => [
    { icon: '📸', label: `Foto ${chosenIndex} / ${TOTAL_FOTOALBUM_PHOTOS}`, tone: 'amber' },
    { icon: '🧩', label: `${countCorrectTiles()} / 12 Teile`, tone: countCorrectTiles() === 12 ? 'emerald' : 'ocean' },
    { icon: '⏱️', label: `${Math.max(0, Math.ceil(timeLeft))}s`, tone: timeLeft <= 12 ? 'coral' : 'dark' },
  ];

  container.innerHTML = '';
  const shell = mountComicStageShell(container, {
    title: '📸 OMA THEAS FOTOALBUM',
    subtitle: `Am Brunnenweg 2 · Setze Erinnerung #${chosenIndex} von ${TOTAL_FOTOALBUM_PHOTOS} im Pop-Art-Fotoalbum wieder zusammen!`,
    portraitUrl: deps?.portraits?.omaThea || '',
    badges: getBadges(),
    controlsHint: 'WASD / Pfeiltasten + [LEERTASTE] oder Maus-Klick: Zwei Fototeile auswählen & tauschen · [V] Vorlage einblenden!',
    accent: '#f59e0b',
    hasHostAbort,
    onAbort: () =>
      completeOnce({
        won: countCorrectTiles() === 12,
        photoIndex: chosenIndex,
        swaps,
        headline: 'Fotoalbum zugeklappt',
        summary: 'Oma Theas Fotoalbum abgebrochen.',
      }),
  });

  shell.stageEl.style.cssText =
    'padding:8px 12px; background:#090d16; display:flex; flex-direction:column; align-items:center; gap:6px;';
  shell.stageEl.innerHTML = `
    <div id="ota-stage" style="position:relative; width:100%; max-width:${CW}px; display:flex; justify-content:center;">
      <canvas
        id="ota-canvas"
        class="minigame-canvas"
        style="width:100%; max-width:${CW}px; height:auto; aspect-ratio:${CW} / ${CH}; border-radius:12px; border:3.5px solid ${INK}; box-shadow:6px 6px 0 ${INK}; display:block; background:#3f2718; cursor:pointer;"
      ></canvas>
    </div>
  `;

  const stageWrap = shell.stageEl.querySelector('#ota-stage');
  const canvas = shell.stageEl.querySelector('#ota-canvas');
  const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2.5);
  canvas.width = Math.round(CW * dpr);
  canvas.height = Math.round(CH * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  readyOverlay = mountReadyOverlay(stageWrap, {
    title: 'Oma Theas Fotoalbum',
    badge: `FOTO #${chosenIndex} VON 30`,
    playerColor: '#facc15',
    playerLabel: '4×3 POP-ART-FOTOPUZZLE · KLICKEN ODER LEERTASTE ZUM TAUSCHEN',
    rewardText: '+220 ❤️ & +4 Schritte',
    accentColor: '#f59e0b',
    controls: [
      'Klick oder WASD/Pfeile + LEERTASTE: 2 Teile tauschen',
      '[V]-Taste: Komplettes Vorlagenbild kurz ansehen',
    ],
    onStart: () => {
      lastT = performance.now();
    },
  });

  function completeOnce(override = null) {
    if (exitDispatched) return;
    exitDispatched = true;
    const p =
      override ||
      finishPayload || {
        won: countCorrectTiles() === 12,
        photoIndex: chosenIndex,
        swaps,
        headline: 'Oma Theas Fotoalbum komplett!',
        summary: `Foto #${chosenIndex}/30 in ${swaps} Zügen zusammengesetzt!`,
      };
    cleanup();
    onFinish?.(p);
  }

  function finishGame(won, msg) {
    if (finished) return;
    finished = true;
    readyOverlay?.destroy();
    finishPayload = {
      won,
      photoIndex: chosenIndex,
      photoUrl,
      swaps,
      headline: won ? '📸 Fotoalbum-Erinnerung komplett!' : '📸 Fast fertig gepuzzelt!',
      summary: msg,
    };
    won ? sound?.loveFanfare?.() : sound?.bump?.();
    resultOverlay = showCenteredResultOverlay(stageWrap, {
      won,
      stampText: won ? 'ERINNERUNG PERFEKT!' : 'ZEIT UM',
      summaryHtml: msg,
      exitBtnId: 'ota-exit-btn',
      onExit: () => completeOnce(),
    });
  }

  function activateSlot(slot) {
    if (finished || readyOverlay?.isWaiting()) return;
    if (slot < 0 || slot >= tiles.length) return;
    cursorSlot = slot;
    if (selectedSlot === -1) {
      selectedSlot = slot;
      sound?.click?.();
    } else if (selectedSlot === slot) {
      selectedSlot = -1;
      sound?.click?.();
    } else {
      const tmp = tiles[selectedSlot];
      tiles[selectedSlot] = tiles[slot];
      tiles[slot] = tmp;
      selectedSlot = -1;
      swaps++;
      sound?.tone?.(540, 0.06, 'triangle', 0.08, 780);
      if (countCorrectTiles() === 12) {
        finishGame(
          true,
          `📸 <strong>Foto #${chosenIndex} von ${TOTAL_FOTOALBUM_PHOTOS}</strong> in nur <strong>${swaps} Tauschzügen</strong> perfekt zusammengesetzt!`
        );
      }
    }
  }

  const onKeyDown = (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (finished) {
      if (k === 'enter' || k === ' ' || k === 'escape') {
        e.preventDefault();
        e.stopPropagation();
        completeOnce();
      }
      return;
    }
    if (readyOverlay?.isWaiting()) return;
    const col = cursorSlot % COLS;
    const row = Math.floor(cursorSlot / COLS);
    if (k === 'arrowleft' || k === 'a') cursorSlot = row * COLS + ((col + COLS - 1) % COLS);
    else if (k === 'arrowright' || k === 'd') cursorSlot = row * COLS + ((col + 1) % COLS);
    else if (k === 'arrowup' || k === 'w') cursorSlot = ((row + ROWS - 1) % ROWS) * COLS + col;
    else if (k === 'arrowdown' || k === 's') cursorSlot = ((row + 1) % ROWS) * COLS + col;
    else if (k === ' ' || k === 'enter') activateSlot(cursorSlot);
    else if (k === 'v') showReference = !showReference;
  };

  const onPointerDown = (e) => {
    if (finished || readyOverlay?.isWaiting()) return;
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * CW;
    const my = ((e.clientY - rect.top) / rect.height) * CH;

    // Left sidebar preview toggle button hit area
    if (mx >= 24 && mx <= 214 && my >= 230 && my <= 274) {
      showReference = !showReference;
      sound?.click?.();
      return;
    }

    if (mx >= BOARD_X && mx <= BOARD_X + BOARD_W && my >= BOARD_Y && my <= BOARD_Y + BOARD_H) {
      const c = clamp(Math.floor((mx - BOARD_X) / TILE_W), 0, COLS - 1);
      const r = clamp(Math.floor((my - BOARD_Y) / TILE_H), 0, ROWS - 1);
      activateSlot(r * COLS + c);
    }
  };

  window.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('pointerdown', onPointerDown);

  let lastBadgeKey = '';
  function syncBadges() {
    const key = `${countCorrectTiles()}:${Math.ceil(timeLeft)}:${swaps}`;
    if (key !== lastBadgeKey) {
      lastBadgeKey = key;
      shell.setBadges(getBadges());
    }
  }

  function render() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Warm oak kitchen table & burgundy leather photo-album page
    const bg = ctx.createLinearGradient(0, 0, CW, CH);
    bg.addColorStop(0, '#451a03');
    bg.addColorStop(0.5, '#7c2d12');
    bg.addColorStop(1, '#291509');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CW, CH);

    // Left Album Info & Reference Card
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(22, 38, 196, 405, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#7c2d12';
    ctx.font = '900 15px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OMA THEAS ALBUM', 120, 66);

    ctx.fillStyle = '#92400e';
    ctx.font = '800 11.5px "JetBrains Mono", monospace';
    ctx.fillText(`ERINNERUNG #${padNum} / 30`, 120, 86);

    // Mini reference thumbnail on left card
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(36, 98, 168, 126, 8);
    ctx.fill();
    ctx.stroke();
    if (photoLoaded && photoImg.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(38, 100, 164, 122, 6);
      ctx.clip();
      ctx.drawImage(photoImg, 38, 100, 164, 122);
      ctx.restore();
    }

    // Toggle full preview button
    ctx.fillStyle = showReference ? '#10b981' : '#f59e0b';
    ctx.beginPath();
    ctx.roundRect(36, 236, 168, 36, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = '900 12px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(showReference ? '👁️ VORLAGE AKTIV [V]' : '👁️ VORLAGE ZEIGEN [V]', 120, 258);

    // Stats readout on left card
    ctx.fillStyle = '#451a03';
    ctx.font = '800 12.5px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(`Richtig platziert: ${countCorrectTiles()} / 12`, 120, 308);
    ctx.fillText(`Tauschzüge: ${swaps}`, 120, 330);
    ctx.fillStyle = '#92400e';
    ctx.font = '700 11px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText('Goldene Foto-Ecke =', 120, 372);
    ctx.fillText('Teil liegt schon richtig!', 120, 388);
    ctx.fillStyle = '#b45309';
    ctx.fillText(`Bereits gesehen: ${(player?._seenOmaPhotos?.length || 1)}/30`, 120, 422);

    // Cream Album Matting Frame around 4x3 Board
    ctx.fillStyle = '#fffbeb';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(BOARD_X - 12, BOARD_Y - 12, BOARD_W + 24, BOARD_H + 24, 12);
    ctx.fill();
    ctx.stroke();

    if (showReference && photoLoaded) {
      ctx.drawImage(photoImg, BOARD_X, BOARD_Y, BOARD_W, BOARD_H);
    } else {
      for (let slot = 0; slot < tiles.length; slot++) {
        const piece = tiles[slot];
        const dc = slot % COLS;
        const dr = Math.floor(slot / COLS);
        const sc = piece % COLS;
        const sr = Math.floor(piece / COLS);

        const dx = BOARD_X + dc * TILE_W;
        const dy = BOARD_Y + dr * TILE_H;

        if (photoLoaded && photoImg.naturalWidth > 0) {
          const sw = photoImg.naturalWidth / COLS;
          const sh = photoImg.naturalHeight / ROWS;
          ctx.drawImage(photoImg, sc * sw, sr * sh, sw, sh, dx, dy, TILE_W, TILE_H);
        } else {
          ctx.fillStyle = '#fde68a';
          ctx.fillRect(dx, dy, TILE_W, TILE_H);
        }

        // Crisp Pop-Art tile border
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.strokeRect(dx + 1, dy + 1, TILE_W - 2, TILE_H - 2);

        // Golden vintage photo-corner triangle when piece is in its true home slot!
        if (piece === slot) {
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.moveTo(dx + TILE_W - 18, dy + 2);
          ctx.lineTo(dx + TILE_W - 2, dy + 2);
          ctx.lineTo(dx + TILE_W - 2, dy + 18);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }

      // Cursor & Selected highlights
      for (let slot = 0; slot < tiles.length; slot++) {
        const dc = slot % COLS;
        const dr = Math.floor(slot / COLS);
        const dx = BOARD_X + dc * TILE_W;
        const dy = BOARD_Y + dr * TILE_H;

        if (slot === selectedSlot) {
          ctx.strokeStyle = '#ec4899';
          ctx.lineWidth = 5;
          ctx.strokeRect(dx + 3, dy + 3, TILE_W - 6, TILE_H - 6);
        } else if (slot === cursorSlot) {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3.5;
          ctx.setLineDash([7, 4]);
          ctx.strokeRect(dx + 3, dy + 3, TILE_W - 6, TILE_H - 6);
          ctx.setLineDash([]);
        }
      }
    }
  }

  function loop(now) {
    if (cleanedUp) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    animTime += dt;
    if (!finished && !readyOverlay?.isWaiting()) {
      timeLeft = Math.max(0, timeLeft - dt);
      if (timeLeft <= 0) {
        const ok = countCorrectTiles();
        finishGame(ok >= 10, ok >= 10 ? `📸 ${ok}/12 Teile sitzen — Oma Thea klebt die letzten Ecken fest!` : `⏱️ Zeit abgelaufen (${ok}/12 Teile richtig)!`);
      }
      syncBadges();
    }
    render();
    rafId = requestAnimationFrame(loop);
  }

  function cleanup() {
    if (cleanedUp) return;
    cleanedUp = true;
    readyOverlay?.destroy();
    resultOverlay?.destroy();
    resultOverlay = null;
    shell?.destroy();
    cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown);
    canvas.removeEventListener('pointerdown', onPointerDown);
  }

  window.__PLF_FOTOALBUM_STATE__ = () => ({
    finished,
    photoIndex: chosenIndex,
    photoUrl,
    photoLoaded,
    photoNaturalWidth: photoImg.naturalWidth || 0,
    correctTiles: countCorrectTiles(),
    swaps,
    timeLeft,
    readyWaiting: Boolean(readyOverlay?.isWaiting()),
    hasExitBtn: Boolean(container.querySelector('#ota-exit-btn')),
    solveNow: () => {
      for (let i = 0; i < tiles.length; i++) tiles[i] = i;
      finishGame(true, `📸 Foto #${chosenIndex}/30 komplett zusammengesetzt!`);
    },
  });

  render();
  rafId = requestAnimationFrame(loop);
  return cleanup;
}
