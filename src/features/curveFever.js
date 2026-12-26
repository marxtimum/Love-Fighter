// Project Love Fighter v1.4 – Curve Fever (Achtung die Kurve) Neon Laser-Floor (Isle of Summer)

import { getGameBindings, normalizeKey, formatKeyLabel, openKeybindingsModal, isRebindingOpen } from './keybindings.js';
import { mountComicStageShell } from '../ui/comicStageShell.js';
import { mountReadyOverlay } from '../ui/readyOverlay.js';
import { showCenteredResultOverlay } from '../ui/centeredResultOverlay.js';

const CW = 760;
const CH = 460;
const MAX_ROUNDS = 3;

export function launchCurveFever(container, options, deps, onFinish) {
  const { showBriefing, sound } = deps;
  let twoPlayer = Boolean(options?.forceTwoPlayer === true);
  let destroyed = false;
  let innerCleanup = null;

  const kbInit = getGameBindings('curve_fever');
  const closeBrief = showBriefing(
    container,
    {
      title: '✨ NEON-TANZFLÄCHEN-DUELL: SCHNEIDE DEN RAVE-POSERN DEN WEG AB!',
      subtitle: 'Isle of Summer & Gleis 44 · Achtung die Kurve im Neon-Look!',
      icon: '✨',
      goal: 'Lenke deine wachsende Neon-Spur über den Festival-Laser-Floor, schlüpfe durch <strong>zufällige Lücken</strong> und zwinge deine Gegner in die Wand oder deine Spur! <strong>Strikt 3 Runden · 4 Kurven!</strong>',
      controls: [
        `<strong>P1 (Gelb, oben links):</strong> <strong>${formatKeyLabel(kbInit.p1.left)} / ${formatKeyLabel(kbInit.p1.right)}</strong> (im 1P-Modus auch ◀ / ▶)`,
        `<strong>P2 (Pink, 2P):</strong> <strong>${formatKeyLabel(kbInit.p2.left)} / ${formatKeyLabel(kbInit.p2.right)}</strong>`,
        '<strong>Power-Ups:</strong> ⚡ Speed · 🐢 Slow-Mo · 👻 Ghost-Durchflug · ✂️ Board löschen',
        '<strong>⌨️ Steuerung:</strong> Frei anpassbar · <strong>[M]</strong> 1P/2P · <strong>ESC</strong> = Abbrechen',
      ],
      risk: 'Berührst du den Rand oder eine durchgezogene Spur (ohne Ghost-Buff), scheidest du aus der Runde aus!',
      accentColor: '#38bdf8',
    },
    () => {
      if (!destroyed) innerCleanup = startMatch();
    }
  );

  function startMatch() {
    let finished = false;
    let exitDispatched = false;
    let finishPayload = null;
    let resultOverlay = null;
    let cleanedUp = false;
    let rafId = 0;
    let lastT = performance.now();
    let roundNum = 1;
    let scores = { p1: 0, p2: 0, ai1: 0, ai2: 0 };
    let keys = new Set();
    let roundPause = 0;
    let readyOverlay = null;
    const hasHostAbort = Boolean(container.closest('.modal-card')?.querySelector('.minigame-abort-bar'));

    // Offscreen trail buffer for crisp collision detection
    const trailCanvas = document.createElement('canvas');
    trailCanvas.width = CW;
    trailCanvas.height = CH;
    const tCtx = trailCanvas.getContext('2d', { willReadFrequently: true });

    let snakes = [];
    let powerups = [];
    let puTimer = 3.5;

    function resetRound() {
      tCtx.fillStyle = '#070a14';
      tCtx.fillRect(0, 0, CW, CH);
      powerups = [];
      puTimer = 3.5;
      snakes = [
        { id: 'p1', name: 'Prollo', color: '#f59e0b', x: 135, y: 115, ang: 0.38, alive: true, gapTimer: 1.5, gapping: 0, ghost: 0, speedMult: 1, isHuman: true, steerBias: 0, biasTimer: 0.6 + Math.random() * 0.9 },
        { id: 'p2', name: twoPlayer ? 'Mausi' : 'DJ Laser', color: '#ec4899', x: 625, y: 115, ang: Math.PI - 0.38, alive: true, gapTimer: 1.8, gapping: 0, ghost: 0, speedMult: 1, isHuman: twoPlayer, steerBias: 0, biasTimer: 0.6 + Math.random() * 0.9 },
        { id: 'ai1', name: 'Rave-Bot', color: '#38bdf8', x: 135, y: 345, ang: -0.38, alive: true, gapTimer: 1.6, gapping: 0, ghost: 0, speedMult: 1, isHuman: false, steerBias: 0, biasTimer: 0.6 + Math.random() * 0.9 },
        { id: 'ai2', name: 'Techno-Fox', color: '#4ade80', x: 625, y: 345, ang: Math.PI + 0.38, alive: true, gapTimer: 2.0, gapping: 0, ghost: 0, speedMult: 1, isHuman: false, steerBias: 0, biasTimer: 0.6 + Math.random() * 0.9 },
      ];
    }
    resetRound();

    const getBadges = () => [
      { icon: '🏁', label: `Rd. ${Math.min(MAX_ROUNDS, roundNum)}/${MAX_ROUNDS}`, tone: 'ocean' },
      { icon: '🟡', label: `Prollo: ${scores.p1}`, tone: 'amber' },
      { icon: '💗', label: `${snakes[1]?.name || 'DJ Laser'}: ${scores.p2}`, tone: 'coral' },
      { icon: '🤖', label: `KI: ${scores.ai1}/${scores.ai2}`, tone: 'dark' },
    ];

    container.innerHTML = '';
    const shell = mountComicStageShell(container, {
      title: '✨ NEON-TANZFLÄCHEN-DUELL',
      subtitle: 'Isle of Summer & Gleis 44 · Achtung die Kurve (3 Runden · 4 Kurven)',
      badges: getBadges(),
      controlsHint: `P1: ${formatKeyLabel(kbInit.p1.left)}/${formatKeyLabel(kbInit.p1.right)} (oder ◀/▶) · P2: ${formatKeyLabel(kbInit.p2.left)}/${formatKeyLabel(kbInit.p2.right)} · [M] Modus · Power-Ups sammeln!`,
      accent: '#38bdf8',
      hasHostAbort,
      onAbort: () => completeOnce({ won: false, summary: 'Curve Fever abgebrochen.' }),
    });

    const headerRight = shell.headerEl.querySelector('.comic-shell-header-right');
    const abortBtn = shell.headerEl.querySelector('[data-plf-abort="1"]');
    if (!hasHostAbort && abortBtn) abortBtn.id = 'cf-abort-btn';

    const keysBtn = document.createElement('button');
    keysBtn.type = 'button';
    keysBtn.id = 'cf-keys-btn';
    keysBtn.className = 'btn';
    keysBtn.style.cssText = 'padding:5px 10px; font-size:12px; font-weight:800; border:2.5px solid #090d16; box-shadow:2px 2px 0 #090d16; border-radius:9px; background:#1e293b; color:#f8fafc; cursor:pointer;';
    keysBtn.textContent = '⌨️ Steuerung';

    const modeBtn = document.createElement('button');
    modeBtn.type = 'button';
    modeBtn.id = 'cf-mode-btn';
    modeBtn.className = 'btn';
    modeBtn.style.cssText = 'padding:5px 10px; font-size:12px; font-weight:800; border:2.5px solid #090d16; box-shadow:2px 2px 0 #090d16; border-radius:9px; background:#1e293b; color:#f8fafc; cursor:pointer;';
    modeBtn.textContent = twoPlayer ? '👥 2P Duell' : '🤖 1P vs. 3 KI';

    if (headerRight) {
      if (abortBtn) {
        headerRight.insertBefore(keysBtn, abortBtn);
        headerRight.insertBefore(modeBtn, abortBtn);
      } else {
        headerRight.appendChild(keysBtn);
        headerRight.appendChild(modeBtn);
      }
    }

    shell.stageEl.style.cssText = 'padding:10px; align-items:center; background:#030712; display:flex; flex-direction:column; gap:6px;';
    shell.stageEl.innerHTML = `
      <span id="cf-hud" style="font-size:12px; font-weight:800; color:#e2e8f0;">Runde 1/${MAX_ROUNDS} · 🟡 Prollo: 0 · 💗 ${snakes[1].name}: 0 · 🔵 ${scores.ai1} · 🟢 ${scores.ai2}</span>
      <div id="cf-stage" style="position:relative; width:100%; display:flex; justify-content:center;">
        <canvas id="cf-canvas" class="minigame-canvas" width="${CW}" height="${CH}" style="aspect-ratio:${CW} / ${CH}; border:3px solid #38bdf8; border-radius:10px;"></canvas>
      </div>
    `;
    const stageEl = shell.stageEl.querySelector('#cf-stage');
    const canvas = shell.stageEl.querySelector('#cf-canvas');
    const ctx = canvas.getContext('2d');
    const elHud = shell.stageEl.querySelector('#cf-hud');

    let lastBadgeKey = '';
    const syncBadges = () => {
      const key = `${Math.min(MAX_ROUNDS, roundNum)}:${scores.p1}:${scores.p2}:${scores.ai1}:${scores.ai2}:${twoPlayer ? 1 : 0}`;
      if (key !== lastBadgeKey) {
        lastBadgeKey = key;
        shell.setBadges(getBadges());
      }
    };

    readyOverlay = mountReadyOverlay(stageEl, {
      title: 'Neon-Tanzflächen-Duell',
      badge: '3 RUNDEN · 4 KURVEN',
      playerColor: '#f59e0b',
      playerLabel: 'DU BIST GELB (Oben links)',
      accentColor: '#38bdf8',
      controls: [
        `P1 (Gelb): ${formatKeyLabel(kbInit.p1.left)} / ${formatKeyLabel(kbInit.p1.right)} (oder ◀ / ▶)`,
        twoPlayer ? `P2 (Pink): ${formatKeyLabel(kbInit.p2.left)} / ${formatKeyLabel(kbInit.p2.right)}` : '3 aktive KI-Rivalen in den anderen Ecken',
        `Strikt ${MAX_ROUNDS} Runden · [M] Modus wechseln`,
      ],
      onStart: () => {
        lastT = performance.now();
      },
    });

    function completeOnce(override = null) {
      if (exitDispatched || destroyed) return;
      exitDispatched = true;
      const p = override || finishPayload || { won: scores.p1 >= Math.max(scores.p2, scores.ai1, scores.ai2), summary: `Curve Fever (${scores.p1} Punkte)` };
      cleanup();
      onFinish(p);
    }

    const syncModeUi = () => {
      if (snakes[1]) {
        snakes[1].isHuman = twoPlayer;
        snakes[1].name = twoPlayer ? 'Mausi' : 'DJ Laser';
      }
      modeBtn.textContent = twoPlayer ? '👥 2P Duell' : '🤖 1P vs. 3 KI';
      if (elHud) {
        elHud.textContent = `Runde ${Math.min(MAX_ROUNDS, roundNum)}/${MAX_ROUNDS} · 🟡 Prollo: ${scores.p1} · 💗 ${snakes[1]?.name || 'DJ Laser'}: ${scores.p2} · 🔵 Rave-Bot: ${scores.ai1} · 🟢 Techno-Fox: ${scores.ai2}`;
      }
      syncBadges();
    };

    const onKeyDown = (e) => {
      if (isRebindingOpen()) return;
      const k = normalizeKey(e);
      if (['arrowleft', 'arrowright', 'a', 'd'].includes(k)) e.preventDefault();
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
        completeOnce({ won: false, summary: 'Curve Fever abgebrochen.' });
        return;
      }
      if (readyOverlay?.isWaiting()) return;
      keys.add(k);
      if (k === 'm') {
        twoPlayer = !twoPlayer;
        syncModeUi();
      }
    };
    const onKeyUp = (e) => keys.delete(normalizeKey(e));
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    keysBtn.addEventListener('click', () => {
      keys.clear();
      openKeybindingsModal('curve_fever');
    });
    modeBtn.addEventListener('click', () => {
      twoPlayer = !twoPlayer;
      syncModeUi();
    });

    function isPixelBlocked(x, y) {
      if (x < 8 || x > CW - 8 || y < 8 || y > CH - 8) return true;
      const d = tCtx.getImageData(Math.round(x), Math.round(y), 1, 1).data;
      // Background is #070a14 -> r=7, g=10, b=20
      return d[0] > 30 || d[1] > 30 || d[2] > 42;
    }

    function computeAiSteer(s, dt) {
      const rayAngles = [-1.0, -0.45, 0, 0.45, 1.0];
      const rayDists = [22, 46, 74];
      const scoresByRay = rayAngles.map((offset) => {
        const a = s.ang + offset;
        let clearDist = 92;
        for (const dist of rayDists) {
          const rx = s.x + Math.cos(a) * dist;
          const ry = s.y + Math.sin(a) * dist;
          if (isPixelBlocked(rx, ry)) {
            clearDist = dist;
            break;
          }
        }
        return clearDist;
      });

      const leftScore = scoresByRay[0] * 0.8 + scoresByRay[1] * 1.15;
      const centerScore = scoresByRay[2];
      const rightScore = scoresByRay[3] * 1.15 + scoresByRay[4] * 0.8;

      if (centerScore < 74 || scoresByRay[1] < 46 || scoresByRay[3] < 46) {
        if (Math.abs(leftScore - rightScore) < 6) {
          return s.steerBias >= 0 ? 1 : -1;
        }
        return rightScore > leftScore ? 1 : -1;
      }

      // Gentle smooth carving jitter when clear so AI stays lively & survives longer
      s.biasTimer -= dt;
      if (s.biasTimer <= 0) {
        s.biasTimer = 0.45 + Math.random() * 0.9;
        s.steerBias = (Math.random() - 0.5) * 0.9;
      }
      return s.steerBias;
    }

    function finishMatch(won) {
      if (finished) return;
      finished = true;
      readyOverlay?.destroy();
      const summary = won ? `Curve Fever gewonnen (${scores.p1} Punkte)!` : `Curve Fever knapp verloren (${scores.p1} Punkte)!`;
      finishPayload = { won, summary };
      won ? sound?.loveFanfare?.() : sound?.bump?.();
      resultOverlay = showCenteredResultOverlay(stageEl, {
        won,
        stampText: won ? 'SIEG!' : 'NIEDERLAGE',
        summaryHtml: summary,
        exitBtnId: 'cf-exit-btn',
        onExit: () => completeOnce(),
      });
    }

    function loop(now) {
      if (destroyed) return;
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;

      const waitingReady = Boolean(readyOverlay?.isWaiting());
      if (!finished && !waitingReady) {
        if (roundPause > 0) {
          roundPause -= dt;
          if (roundPause <= 0) {
            roundNum++;
            if (roundNum > MAX_ROUNDS) {
              const bestOther = Math.max(scores.p2, scores.ai1, scores.ai2);
              finishMatch(scores.p1 >= bestOther);
            } else {
              resetRound();
            }
          }
        } else {
          puTimer -= dt;
          if (puTimer <= 0 && powerups.length < 2) {
            puTimer = 5.0;
            const kinds = ['speed', 'slow', 'ghost', 'clear'];
            powerups.push({
              x: 60 + Math.random() * (CW - 120),
              y: 60 + Math.random() * (CH - 120),
              kind: kinds[Math.floor(Math.random() * kinds.length)],
            });
          }

          const kb = getGameBindings('curve_fever');
          for (const s of snakes) {
            if (!s.alive) continue;
            if (s.ghost > 0) s.ghost -= dt;
            const turnSpeed = 2.9;

            if (s.id === 'p1') {
              const steer = (keys.has(kb.p1.right) || (!twoPlayer && keys.has('arrowright')) ? 1 : 0) - (keys.has(kb.p1.left) || (!twoPlayer && keys.has('arrowleft')) ? 1 : 0);
              s.ang += steer * turnSpeed * dt;
            } else if (s.id === 'p2' && twoPlayer) {
              const steer = (keys.has(kb.p2.right) ? 1 : 0) - (keys.has(kb.p2.left) ? 1 : 0);
              s.ang += steer * turnSpeed * dt;
            } else {
              const steer = computeAiSteer(s, dt);
              s.ang += steer * turnSpeed * dt;
            }

            const speed = 132 * s.speedMult;
            const prevX = s.x;
            const prevY = s.y;
            s.x += Math.cos(s.ang) * speed * dt;
            s.y += Math.sin(s.ang) * speed * dt;

            // Gap cycle
            if (s.gapping > 0) {
              s.gapping -= dt;
            } else {
              s.gapTimer -= dt;
              if (s.gapTimer <= 0) {
                s.gapping = 0.24;
                s.gapTimer = 1.4 + Math.random() * 1.6;
              }
            }

            // Check collision ahead of tip (skip if gapping or ghost)
            const checkX = s.x + Math.cos(s.ang) * 5;
            const checkY = s.y + Math.sin(s.ang) * 5;
            if (s.ghost <= 0 && isPixelBlocked(checkX, checkY)) {
              s.alive = false;
              sound?.bump?.();
              // Award point to surviving snakes
              snakes.filter((x) => x.alive).forEach((x) => (scores[x.id] += 1));
            } else if (s.gapping <= 0 && s.ghost <= 0) {
              tCtx.strokeStyle = s.color;
              tCtx.lineWidth = 4.5;
              tCtx.lineCap = 'round';
              tCtx.beginPath();
              tCtx.moveTo(prevX, prevY);
              tCtx.lineTo(s.x, s.y);
              tCtx.stroke();
            }

            // Power-up pickup
            for (let i = powerups.length - 1; i >= 0; i--) {
              const pu = powerups[i];
              if (Math.hypot(s.x - pu.x, s.y - pu.y) < 18) {
                if (pu.kind === 'speed') s.speedMult = 1.45;
                else if (pu.kind === 'slow') snakes.forEach((o) => { if (o !== s) o.speedMult = 0.72; });
                else if (pu.kind === 'ghost') s.ghost = 2.6;
                else if (pu.kind === 'clear') { tCtx.fillStyle = '#070a14'; tCtx.fillRect(0, 0, CW, CH); }
                sound?.shinySparkle?.();
                powerups.splice(i, 1);
              }
            }
          }

          const alive = snakes.filter((s) => s.alive);
          if (alive.length <= 1 || !snakes[0].alive) {
            roundPause = 1.1;
          }
          if (elHud) {
            elHud.textContent = `Runde ${Math.min(MAX_ROUNDS, roundNum)}/${MAX_ROUNDS} · 🟡 Prollo: ${scores.p1} · 💗 ${snakes[1].name}: ${scores.p2} · 🔵 Rave-Bot: ${scores.ai1} · 🟢 Techno-Fox: ${scores.ai2}`;
          }
          syncBadges();
        }
      }

      // Render composite + neon club frame
      ctx.drawImage(trailCanvas, 0, 0);
      // Subtle ambient club grid overlay
      ctx.strokeStyle = 'rgba(56,189,248,0.06)';
      ctx.lineWidth = 1;
      for (let gx = 40; gx < CW; gx += 40) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, CH); ctx.stroke(); }
      for (let gy = 40; gy < CH; gy += 40) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(CW, gy); ctx.stroke(); }
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 5;
      ctx.strokeRect(4, 4, CW - 8, CH - 8);
      // Pulsing corner subwoofer speakers
      const pulse = 1 + Math.sin(now / 120) * 0.14;
      for (const [cx, cy] of [[18,18],[CW-18,18],[18,CH-18],[CW-18,CH-18]]) {
        ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#ec4899'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(cx, cy, 10 * pulse, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }

      const puEmoji = { speed: '⚡', slow: '🐢', ghost: '👻', clear: '✂️' };
      ctx.font = '19px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const pu of powerups) {
        ctx.fillStyle = 'rgba(250,204,21,0.22)';
        ctx.beginPath(); ctx.arc(pu.x, pu.y, 20, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(15,23,42,0.92)';
        ctx.beginPath(); ctx.arc(pu.x, pu.y, 15, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.2; ctx.stroke();
        ctx.fillText(puEmoji[pu.kind], pu.x, pu.y + 1);
      }

      // Draw crisp directional start arrows & subtle player ring during Ready state
      if (waitingReady) {
        for (const s of snakes) {
          ctx.save();
          ctx.translate(s.x, s.y);
          if (s.id === 'p1') {
            ctx.strokeStyle = 'rgba(245,158,11,0.75)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, 22 + Math.sin(now / 220) * 3, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.rotate(s.ang);
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(14, 0);
          ctx.lineTo(44, 0);
          ctx.moveTo(35, -7);
          ctx.lineTo(44, 0);
          ctx.lineTo(35, 7);
          ctx.stroke();
          ctx.restore();
        }
      }

      for (const s of snakes) {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.ang);
        ctx.fillStyle = s.alive ? (s.ghost > 0 ? '#ffffff' : s.color) : '#ef4444';
        ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2;
        if (s.alive) {
          ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, -6); ctx.lineTo(-3, 0); ctx.lineTo(-6, 6); ctx.closePath();
          ctx.fill(); ctx.stroke();
        } else {
          ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        ctx.restore();
      }

      if (finished) {
        const won = scores.p1 >= Math.max(scores.p2, scores.ai1, scores.ai2);
        ctx.fillStyle = 'rgba(2,6,23,0.9)';
        ctx.fillRect(160, CH / 2 - 50, CW - 320, 100);
        ctx.strokeStyle = won ? '#4ade80' : '#f472b6';
        ctx.lineWidth = 3;
        ctx.strokeRect(160, CH / 2 - 50, CW - 320, 100);
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 28px Bangers, Impact, sans-serif';
        ctx.fillText(won ? '🏆 LASER-FLOOR CHAMPION!' : '⚡ KNAPP RAUSGEFLOGEN!', CW / 2, CH / 2 + 8);
      }

      rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);

    function cleanup() {
      if (cleanedUp) return;
      cleanedUp = true;
      readyOverlay?.destroy();
      resultOverlay?.destroy();
      resultOverlay = null;
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      shell.destroy();
    }

    window.__PLF_CURVE_STATE__ = () => ({
      finished,
      scores: { ...scores },
      roundNum: Math.min(MAX_ROUNDS, roundNum),
      maxRounds: MAX_ROUNDS,
      twoPlayer,
      aiActiveCount: snakes.filter((s) => !s.isHuman && s.alive).length,
      readyWaiting: Boolean(readyOverlay?.isWaiting()),
      hasExitBtn: Boolean(container.querySelector('#cf-exit-btn')),
      forceFinish: (w = true) => finishMatch(w),
    });

    return cleanup;
  }

  return () => {
    destroyed = true;
    closeBrief?.();
    innerCleanup?.();
  };
}
