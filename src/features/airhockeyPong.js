// Project Love Fighter v1.4 – MS-DOS Pong Retro CRT Airhockey (Isle of Summer / Festival)

import { getGameBindings, normalizeKey, formatKeyLabel, openKeybindingsModal, isRebindingOpen } from './keybindings.js';
import { mountReadyOverlay } from '../ui/readyOverlay.js';

const CW = 760;
const CH = 440;
const WIN_SCORE = 2;

export function launchAirhockeyPong(container, options, deps, onFinish) {
  const { showBriefing, sound } = deps;
  let twoPlayer = Boolean(options?.twoPlayer);
  let destroyed = false;
  let innerCleanup = null;

  const kbInit = getGameBindings('airhockey');
  const closeBrief = showBriefing(
    container,
    {
      title: '💿 BASS-SCHEIBEN-DUELL AM DJ-PULT DER ISLE OF SUMMER!',
      subtitle: 'Isle of Summer Chill-Zone · Best of 3 Runden · CRT-Phosphor-Look!',
      icon: '💿',
      goal: `<strong>Best of 3 Runden (Zuerst ${WIN_SCORE} Siege)!</strong> Im kultigen MS-DOS-Pong-Stil: Mit jedem Abpraller wird der Puck schneller und funkelt über die Scanlines.`,
      controls: [
        `<strong>P1 (Links):</strong> <strong>${formatKeyLabel(kbInit.p1.up)} / ${formatKeyLabel(kbInit.p1.down)}</strong> (im 1P-Modus auch ▲ / ▼ oder Maus)`,
        `<strong>P2 (Rechts, 2P):</strong> <strong>${formatKeyLabel(kbInit.p2.up)} / ${formatKeyLabel(kbInit.p2.down)}</strong>`,
        '<strong>⌨️ Steuerung:</strong> Frei anpassbar · <strong>[M]</strong> 1P/2P · <strong>ESC</strong> = Abbrechen',
      ],
      risk: 'Triff den Puck mit der Außenkante deines Schlägers für scharfe Winkel!',
      accentColor: '#4ade80',
    },
    () => {
      if (!destroyed) innerCleanup = startGame();
    }
  );

  function startGame() {
    let finished = false;
    let exitDispatched = false;
    let endTimerId = 0;
    let finishPayload = null;
    let cleanedUp = false;
    let rafId = 0;
    let lastT = performance.now();
    let keys = new Set();
    let sparks = [];
    let readyOverlay = null;
    const hasHostAbort = Boolean(container.closest('.modal-card')?.querySelector('.minigame-abort-bar'));

    const padH = 92;
    const padW = 14;
    const p1 = { x: 26, y: CH / 2 - padH / 2, score: 0 };
    const p2 = { x: CW - 26 - padW, y: CH / 2 - padH / 2, score: 0 };
    const puck = { x: CW / 2, y: CH / 2, vx: 330, vy: 160, r: 10 };

    container.innerHTML = `
      <div class="modal-header" style="padding:8px 14px; background:#020617; border-bottom:3px solid #22c55e;">
        <div style="display:flex; align-items:center; gap:10px;">
          <span style="font-size:24px;">💿</span>
          <div>
            <h2 style="font-size:17px; color:#4ade80; margin:0; font-family:'JetBrains Mono', monospace;">BASS-SCHEIBEN-DUELL · BEST OF 3 RUNDEN!</h2>
            <span id="ah-kb-hint" style="font-size:12px; color:#86efac;"></span>
          </div>
        </div>
        <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
          <button id="ah-keys-btn" class="btn" style="padding:4px 10px; font-size:12px;">⌨️ Steuerung</button>
          <button id="ah-mode-btn" class="btn" style="padding:4px 10px; font-size:12px;">👥 ${twoPlayer ? '2P Duell' : '1P vs KI'}</button>
          ${hasHostAbort ? '' : `<button type="button" id="ah-abort-btn" class="btn" style="padding:4px 10px; font-size:12px;">✕ EXIT [ESC]</button>`}
        </div>
      </div>
      <div class="modal-body" style="padding:10px; background:#000000; align-items:center; gap:8px;">
        <div id="ah-stage" style="position:relative; width:100%; display:flex; justify-content:center;">
          <canvas id="ah-canvas" class="minigame-canvas" width="${CW}" height="${CH}" style="aspect-ratio:${CW} / ${CH}; border:3px solid #22c55e;"></canvas>
        </div>
        <div id="ah-end-bar" style="display:none; width:100%; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; padding:8px 14px; border-radius:10px; background:rgba(15,23,42,0.95); border:2.5px solid #4ade80;"></div>
      </div>
    `;

    const stageEl = container.querySelector('#ah-stage');
    const canvas = container.querySelector('#ah-canvas');
    const ctx = canvas.getContext('2d');
    const elKbHint = container.querySelector('#ah-kb-hint');
    const elEndBar = container.querySelector('#ah-end-bar');
    const syncAhLabels = () => {
      const b = getGameBindings('airhockey');
      if (elKbHint) elKbHint.textContent = `Best of 3 Runden · Zuerst ${WIN_SCORE} Siege · [${formatKeyLabel(b.p1.up)}/${formatKeyLabel(b.p1.down)}] P1 · [${formatKeyLabel(b.p2.up)}/${formatKeyLabel(b.p2.down)}] P2 · [M] Modus`;
    };
    syncAhLabels();

    readyOverlay = mountReadyOverlay(stageEl, {
      title: 'Bass-Scheiben-Duell',
      badge: 'BEST OF 3 RUNDEN',
      playerColor: '#4ade80',
      playerLabel: twoPlayer ? 'P1 LINKS (Grün) · P2 RECHTS (Pink)' : 'DU BIST LINKS (Grün)',
      accentColor: '#4ade80',
      controls: [
        `P1: ${formatKeyLabel(kbInit.p1.up)} / ${formatKeyLabel(kbInit.p1.down)} (oder Maus)`,
        twoPlayer ? `P2: ${formatKeyLabel(kbInit.p2.up)} / ${formatKeyLabel(kbInit.p2.down)}` : 'KI spielt rechts (Pink)',
        `Zuerst ${WIN_SCORE} Siege (max. 3 Runden)`,
      ],
      onStart: () => {
        lastT = performance.now();
      },
    });

    function resetPuck(dir = 1) {
      puck.x = CW / 2;
      puck.y = CH / 2;
      const ang = (Math.random() - 0.5) * 0.7;
      puck.vx = Math.cos(ang) * 330 * dir;
      puck.vy = Math.sin(ang) * 330;
    }

    function addSparks(x, y, color = '#4ade80') {
      for (let i = 0; i < 8; i++) {
        const a = Math.random() * Math.PI * 2;
        sparks.push({ x, y, vx: Math.cos(a) * (80 + Math.random() * 140), vy: Math.sin(a) * (80 + Math.random() * 140), life: 0.25, color });
      }
    }

    function completeOnce(override = null) {
      if (exitDispatched || destroyed) return;
      exitDispatched = true;
      const p = override || finishPayload || { won: p1.score >= p2.score, scoreText: `${p1.score}:${p2.score}`, summary: `DOS-Pong Airhockey (${p1.score}:${p2.score})` };
      cleanup();
      onFinish(p);
    }

    const onKeyDown = (e) => {
      if (isRebindingOpen()) return;
      const k = normalizeKey(e);
      if (['arrowup', 'arrowdown', 'w', 's'].includes(k)) e.preventDefault();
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
        completeOnce({ won: false, scoreText: `${p1.score}:${p2.score}`, summary: 'Airhockey abgebrochen.' });
        return;
      }
      if (readyOverlay?.isWaiting()) return;
      keys.add(k);
      if (k === 'm') {
        twoPlayer = !twoPlayer;
        container.querySelector('#ah-mode-btn').textContent = `👥 ${twoPlayer ? '2P Duell' : '1P vs KI'}`;
      }
    };
    const onKeyUp = (e) => keys.delete(normalizeKey(e));
    const onMove = (e) => {
      if (readyOverlay?.isWaiting()) return;
      const r = canvas.getBoundingClientRect();
      const my = ((e.clientY - r.top) / r.height) * CH;
      p1.y = Math.max(12, Math.min(CH - padH - 12, my - padH / 2));
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointermove', onMove);
    container.querySelector('#ah-keys-btn')?.addEventListener('click', () => {
      keys.clear();
      openKeybindingsModal('airhockey', syncAhLabels);
    });
    container.querySelector('#ah-mode-btn')?.addEventListener('click', () => {
      twoPlayer = !twoPlayer;
      container.querySelector('#ah-mode-btn').textContent = `👥 ${twoPlayer ? '2P Duell' : '1P vs KI'}`;
    });
    container.querySelector('#ah-abort-btn')?.addEventListener('click', () => completeOnce());

    function finish(p1Won) {
      if (finished) return;
      finished = true;
      readyOverlay?.destroy();
      const summary = p1Won ? `DOS-Pong Airhockey gewonnen (${p1.score}:${p2.score})!` : `Airhockey verloren (${p1.score}:${p2.score})!`;
      finishPayload = {
        won: p1Won,
        scoreText: `${p1.score}:${p2.score}`,
        summary,
      };
      p1Won ? sound?.loveFanfare?.() : sound?.bump?.();
      if (elEndBar) {
        elEndBar.style.display = 'flex';
        elEndBar.style.borderColor = p1Won ? '#4ade80' : '#f472b6';
        elEndBar.innerHTML = `
          <span style="font-size:14.5px; font-weight:800; color:${p1Won ? '#4ade80' : '#fbcfe8'};">${summary}</span>
          <button type="button" id="ah-exit-btn" data-plf-finish-exit="1" class="btn btn-emerald kb-focus" style="padding:8px 22px; font-size:15px; font-weight:900;">🚪 EXIT / Weiter [ENTER]</button>
        `;
        const exitBtn = elEndBar.querySelector('#ah-exit-btn');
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

      if (!finished && !readyOverlay?.isWaiting()) {
        const sp = 420;
        const b = getGameBindings('airhockey');
        if (keys.has(b.p1.up) || (!twoPlayer && keys.has('arrowup'))) p1.y -= sp * dt;
        if (keys.has(b.p1.down) || (!twoPlayer && keys.has('arrowdown'))) p1.y += sp * dt;
        p1.y = Math.max(12, Math.min(CH - padH - 12, p1.y));

        if (twoPlayer) {
          if (keys.has(b.p2.up)) p2.y -= sp * dt;
          if (keys.has(b.p2.down)) p2.y += sp * dt;
        } else {
          const target = puck.y - padH / 2;
          const diff = target - p2.y;
          p2.y += Math.max(-295 * dt, Math.min(295 * dt, diff * 4.5));
        }
        p2.y = Math.max(12, Math.min(CH - padH - 12, p2.y));

        puck.x += puck.vx * dt;
        puck.y += puck.vy * dt;

        if (puck.y - puck.r < 12) {
          puck.y = 12 + puck.r;
          puck.vy = Math.abs(puck.vy);
          addSparks(puck.x, puck.y, '#22d3ee');
          sound?.tone?.(360, 0.04, 'square', 0.05);
        } else if (puck.y + puck.r > CH - 12) {
          puck.y = CH - 12 - puck.r;
          puck.vy = -Math.abs(puck.vy);
          addSparks(puck.x, puck.y, '#22d3ee');
          sound?.tone?.(360, 0.04, 'square', 0.05);
        }

        // Paddle collisions
        if (puck.vx < 0 && puck.x - puck.r <= p1.x + padW && puck.x > p1.x - 4 && puck.y > p1.y - 6 && puck.y < p1.y + padH + 6) {
          const rel = (puck.y - (p1.y + padH / 2)) / (padH / 2);
          const speed = Math.min(680, Math.hypot(puck.vx, puck.vy) * 1.06);
          const ang = rel * 0.85;
          puck.vx = Math.cos(ang) * speed;
          puck.vy = Math.sin(ang) * speed;
          puck.x = p1.x + padW + puck.r + 1;
          addSparks(puck.x, puck.y, '#4ade80');
          sound?.tone?.(520, 0.05, 'square', 0.07);
        } else if (puck.vx > 0 && puck.x + puck.r >= p2.x && puck.x < p2.x + padW + 4 && puck.y > p2.y - 6 && puck.y < p2.y + padH + 6) {
          const rel = (puck.y - (p2.y + padH / 2)) / (padH / 2);
          const speed = Math.min(680, Math.hypot(puck.vx, puck.vy) * 1.06);
          const ang = Math.PI - rel * 0.85;
          puck.vx = Math.cos(ang) * speed;
          puck.vy = Math.sin(ang) * speed;
          puck.x = p2.x - puck.r - 1;
          addSparks(puck.x, puck.y, '#f472b6');
          sound?.tone?.(480, 0.05, 'square', 0.07);
        }

        // Goals
        if (puck.x < -14) {
          p2.score++;
          sound?.bump?.();
          if (p2.score >= WIN_SCORE) finish(false);
          else resetPuck(1);
        } else if (puck.x > CW + 14) {
          p1.score++;
          sound?.cashRegister?.();
          if (p1.score >= WIN_SCORE) finish(true);
          else resetPuck(-1);
        }

        sparks.forEach((s) => { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; });
        sparks = sparks.filter((s) => s.life > 0);
      }

      // ===== RENDER (Detailed 90s CRT Airhockey Cabinet) =====
      const bgG = ctx.createRadialGradient(CW / 2, CH / 2, 40, CW / 2, CH / 2, 460);
      bgG.addColorStop(0, '#062c22');
      bgG.addColorStop(1, '#020617');
      ctx.fillStyle = bgG;
      ctx.fillRect(0, 0, CW, CH);

      // Perforated air-table dot grid
      ctx.fillStyle = 'rgba(74,222,128,0.09)';
      for (let gx = 32; gx < CW - 20; gx += 26) {
        for (let gy = 28; gy < CH - 20; gy += 26) {
          ctx.beginPath(); ctx.arc(gx, gy, 1.3, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Chrome outer frame & corner screws
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, CW - 10, CH - 10);
      ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 3; ctx.strokeRect(11, 11, CW - 22, CH - 22);
      ctx.fillStyle = '#e2e8f0';
      for (const [cx, cy] of [[18,18],[CW-18,18],[18,CH-18],[CW-18,CH-18]]) {
        ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
      }
      // Recessed goal mouths
      ctx.fillStyle = 'rgba(74,222,128,0.22)'; ctx.fillRect(2, CH / 2 - 90, 12, 180);
      ctx.fillStyle = 'rgba(244,114,182,0.22)'; ctx.fillRect(CW - 14, CH / 2 - 90, 12, 180);

      // Center line & face-off circle
      ctx.setLineDash([12, 12]);
      ctx.beginPath(); ctx.moveTo(CW / 2, 14); ctx.lineTo(CW / 2, CH - 14); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(CW / 2, CH / 2, 58, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(34,197,94,0.4)'; ctx.lineWidth = 3; ctx.stroke();
      ctx.beginPath(); ctx.arc(CW / 2, CH / 2, 10, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(34,197,94,0.3)'; ctx.fill();

      // Retro LED score
      ctx.fillStyle = '#4ade80';
      ctx.font = 'bold 54px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(String(p1.score), CW / 2 - 74, 74);
      ctx.fillStyle = '#f472b6';
      ctx.fillText(String(p2.score), CW / 2 + 74, 74);

      // 3D ergonomic glowing paddles
      const drawPad = (p, c1, c2) => {
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath(); ctx.roundRect(p.x + 3, p.y + 4, padW, padH, 7); ctx.fill();
        ctx.fillStyle = c1; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.roundRect(p.x, p.y, padW, padH, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = c2;
        ctx.beginPath(); ctx.roundRect(p.x + 3, p.y + 8, padW - 6, padH - 16, 4); ctx.fill();
        ctx.restore();
      };
      drawPad(p1, '#22c55e', '#bbf7d0');
      drawPad(p2, '#ec4899', '#fbcfe8');

      // Glowing puck with specular highlight
      ctx.fillStyle = 'rgba(254,240,138,0.28)';
      ctx.beginPath(); ctx.arc(puck.x, puck.y, puck.r + 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef08a'; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(puck.x, puck.y, puck.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(puck.x - 3, puck.y - 3, 3, 0, Math.PI * 2); ctx.fill();

      // Sparks
      for (const s of sparks) {
        ctx.fillStyle = s.color;
        ctx.fillRect(s.x, s.y, 3.5, 3.5);
      }

      // Subtle CRT scanlines
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      for (let y = 0; y < CH; y += 4) ctx.fillRect(0, y, CW, 1);

      if (finished) {
        ctx.fillStyle = 'rgba(2,6,23,0.9)';
        ctx.fillRect(190, CH / 2 - 48, CW - 380, 96);
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 3;
        ctx.strokeRect(190, CH / 2 - 48, CW - 380, 96);
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 30px "JetBrains Mono", monospace';
        ctx.fillText(p1.score >= WIN_SCORE ? 'PLAYER 1 WINS!' : 'PLAYER 2 WINS!', CW / 2, CH / 2 + 10);
      }

      rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);

    function cleanup() {
      if (cleanedUp) return;
      cleanedUp = true;
      readyOverlay?.destroy();
      cancelAnimationFrame(rafId);
      if (endTimerId) {
        clearTimeout(endTimerId);
        endTimerId = 0;
      }
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointermove', onMove);
    }

    window.__PLF_AIRHOCKEY_STATE__ = () => ({
      finished,
      p1Score: p1.score,
      p2Score: p2.score,
      winScore: WIN_SCORE,
      maxRounds: 3,
      readyWaiting: Boolean(readyOverlay?.isWaiting()),
      hasExitBtn: Boolean(container.querySelector('#ah-exit-btn')),
      forceFinish: (w = true) => finish(w),
    });

    return cleanup;
  }

  return () => {
    destroyed = true;
    closeBrief?.();
    innerCleanup?.();
  };
}
