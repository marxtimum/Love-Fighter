// Project Love Fighter v1.4 – Curve Fever (Achtung die Kurve) Neon Laser-Floor (Isle of Summer)

import { getGameBindings, normalizeKey, formatKeyLabel, openKeybindingsModal, isRebindingOpen } from './keybindings.js';

const CW = 760;
const CH = 460;

export function launchCurveFever(container, options, deps, onFinish) {
  const { showBriefing, sound } = deps;
  let twoPlayer = Boolean(options?.twoPlayer);
  let destroyed = false;
  let innerCleanup = null;

  const kbInit = getGameBindings('curve_fever');
  const closeBrief = showBriefing(
    container,
    {
      title: '✨ NEON-TANZFLÄCHEN-DUELL: SCHNEIDE DEN RAVE-POSERN DEN WEG AB!',
      subtitle: 'Isle of Summer & Gleis 44 · Achtung die Kurve im Neon-Look!',
      icon: '✨',
      goal: 'Lenke deine wachsende Neon-Spur über den Festival-Laser-Floor, schlüpfe durch <strong>zufällige Lücken</strong> und zwinge deine Gegner in die Wand oder deine Spur! <strong>Best of 3 Runden!</strong>',
      controls: [
        `<strong>P1 (Gelb):</strong> <strong>${formatKeyLabel(kbInit.p1.left)} / ${formatKeyLabel(kbInit.p1.right)}</strong> (im 1P-Modus auch ◀ / ▶)`,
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
    let endTimerId = 0;
    let finishPayload = null;
    let cleanedUp = false;
    let rafId = 0;
    let lastT = performance.now();
    let roundNum = 1;
    let scores = { p1: 0, p2: 0, ai1: 0, ai2: 0 };
    let keys = new Set();
    let roundPause = 0;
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
        { id: 'p1', name: 'Prollo', color: '#f59e0b', x: 160, y: 230, ang: 0, alive: true, gapTimer: 1.5, gapping: 0, ghost: 0, speedMult: 1, isHuman: true },
        { id: 'p2', name: twoPlayer ? 'Mausi' : 'DJ Laser', color: '#ec4899', x: 600, y: 230, ang: Math.PI, alive: true, gapTimer: 1.8, gapping: 0, ghost: 0, speedMult: 1, isHuman: twoPlayer },
        { id: 'ai1', name: 'Rave-Bot', color: '#38bdf8', x: 380, y: 110, ang: Math.PI / 2, alive: true, gapTimer: 1.6, gapping: 0, ghost: 0, speedMult: 1, isHuman: false },
        { id: 'ai2', name: 'Techno-Fox', color: '#4ade80', x: 380, y: 350, ang: -Math.PI / 2, alive: true, gapTimer: 2.0, gapping: 0, ghost: 0, speedMult: 1, isHuman: false },
      ];
    }
    resetRound();

    container.innerHTML = `
      <div class="modal-header" style="padding:8px 14px; background:#090d16; border-bottom:3px solid #38bdf8;">
        <div style="display:flex; align-items:center; gap:10px;">
          <span style="font-size:24px;">✨</span>
          <div>
            <h2 style="font-size:17px; color:#38bdf8; margin:0;">NEON-TANZFLÄCHEN-DUELL: SCHNEIDE DEN RAVE-POSERN DEN WEG AB!</h2>
            <span style="font-size:12px; color:#e2e8f0;" id="cf-hud">Runde 1/3 · Prollo: 0 · Rivalen: 0</span>
          </div>
        </div>
        <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
          <button id="cf-keys-btn" class="btn" style="padding:4px 10px; font-size:12px;">⌨️ Steuerung</button>
          <button id="cf-mode-btn" class="btn" style="padding:4px 10px; font-size:12px;">👥 ${twoPlayer ? '2P Duell' : '1P vs KI'}</button>
          ${hasHostAbort ? '' : `<button type="button" id="cf-abort-btn" class="btn" style="padding:4px 10px; font-size:12px;">✕ EXIT [ESC]</button>`}
        </div>
      </div>
      <div class="modal-body" style="padding:10px; align-items:center; background:#030712; gap:8px;">
        <canvas id="cf-canvas" class="minigame-canvas" width="${CW}" height="${CH}" style="aspect-ratio:${CW} / ${CH}; border:3px solid #38bdf8;"></canvas>
        <div id="cf-end-bar" style="display:none; width:100%; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; padding:8px 14px; border-radius:10px; background:rgba(15,23,42,0.95); border:2.5px solid #38bdf8;"></div>
      </div>
    `;
    const canvas = container.querySelector('#cf-canvas');
    const ctx = canvas.getContext('2d');
    const elHud = container.querySelector('#cf-hud');
    const elEndBar = container.querySelector('#cf-end-bar');

    function completeOnce(override = null) {
      if (exitDispatched || destroyed) return;
      exitDispatched = true;
      const p = override || finishPayload || { won: scores.p1 >= Math.max(scores.p2, scores.ai1, scores.ai2), summary: `Curve Fever (${scores.p1} Punkte)` };
      cleanup();
      onFinish(p);
    }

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
      keys.add(k);
      if (k === 'm') {
        twoPlayer = !twoPlayer;
        if (snakes[1]) snakes[1].isHuman = twoPlayer;
        container.querySelector('#cf-mode-btn').textContent = `👥 ${twoPlayer ? '2P Duell' : '1P vs KI'}`;
      }
    };
    const onKeyUp = (e) => keys.delete(normalizeKey(e));
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    container.querySelector('#cf-keys-btn')?.addEventListener('click', () => {
      keys.clear();
      openKeybindingsModal('curve_fever');
    });
    container.querySelector('#cf-mode-btn')?.addEventListener('click', () => {
      twoPlayer = !twoPlayer;
      if (snakes[1]) snakes[1].isHuman = twoPlayer;
      container.querySelector('#cf-mode-btn').textContent = `👥 ${twoPlayer ? '2P Duell' : '1P vs KI'}`;
    });
    container.querySelector('#cf-abort-btn')?.addEventListener('click', () => completeOnce());

    function isPixelBlocked(x, y) {
      if (x < 8 || x > CW - 8 || y < 8 || y > CH - 8) return true;
      const d = tCtx.getImageData(Math.round(x), Math.round(y), 1, 1).data;
      // Background is #070a14 -> r=7, g=10, b=20
      return d[0] > 30 || d[1] > 30 || d[2] > 42;
    }

    function finishMatch(won) {
      if (finished) return;
      finished = true;
      const summary = won ? `Curve Fever gewonnen (${scores.p1} Punkte)!` : `Curve Fever knapp verloren (${scores.p1} Punkte)!`;
      finishPayload = { won, summary };
      won ? sound?.loveFanfare?.() : sound?.bump?.();
      if (elEndBar) {
        elEndBar.style.display = 'flex';
        elEndBar.style.borderColor = won ? '#4ade80' : '#f472b6';
        elEndBar.innerHTML = `
          <span style="font-size:14.5px; font-weight:800; color:${won ? '#4ade80' : '#fbcfe8'};">${summary}</span>
          <button type="button" id="cf-exit-btn" data-plf-finish-exit="1" class="btn btn-emerald kb-focus" style="padding:8px 22px; font-size:15px; font-weight:900;">🚪 EXIT / Weiter [ENTER]</button>
        `;
        const exitBtn = elEndBar.querySelector('#cf-exit-btn');
        exitBtn?.addEventListener('click', () => completeOnce());
        exitBtn?.focus();
      }
      if (endTimerId) clearTimeout(endTimerId);
      endTimerId = window.setTimeout(() => completeOnce(), 2200);
    }

    function loop(now) {
      if (destroyed) return;
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;

      if (!finished) {
        if (roundPause > 0) {
          roundPause -= dt;
          if (roundPause <= 0) {
            roundNum++;
            if (roundNum > 3) {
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
              // Smart look-ahead AI
              const look = 34;
              const frontBlocked = isPixelBlocked(s.x + Math.cos(s.ang) * look, s.y + Math.sin(s.ang) * look);
              const leftBlocked = isPixelBlocked(s.x + Math.cos(s.ang - 0.65) * look, s.y + Math.sin(s.ang - 0.65) * look);
              const rightBlocked = isPixelBlocked(s.x + Math.cos(s.ang + 0.65) * look, s.y + Math.sin(s.ang + 0.65) * look);
              if (frontBlocked || leftBlocked || rightBlocked) {
                s.ang += (leftBlocked && !rightBlocked ? 1 : rightBlocked && !leftBlocked ? -1 : Math.random() < 0.5 ? 1 : -1) * turnSpeed * dt;
              } else if (Math.random() < 0.04) {
                s.ang += (Math.random() - 0.5) * 1.1 * dt;
              }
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
          elHud.textContent = `Runde ${Math.min(3, roundNum)}/3 · 🟡 Prollo: ${scores.p1} · 💗 ${snakes[1].name}: ${scores.p2} · 🔵 ${scores.ai1} · 🟢 ${scores.ai2}`;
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
      cancelAnimationFrame(rafId);
      if (endTimerId) {
        clearTimeout(endTimerId);
        endTimerId = 0;
      }
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    }

    window.__PLF_CURVE_STATE__ = () => ({
      finished,
      scores: { ...scores },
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
