// Project Love Fighter v1.3 – Anni's Finale: „Operation Aluhut-Schmelze & Zeitreise für Klein-Tobi“
// No time pressure. In Stage 3 Anni walks up to Klein-Tobi and types her OWN personal message!

import { mountComicStageShell } from '../ui/comicStageShell.js';

export function launchWernerFinale(container, player, deps, onFinish) {
  const { runChaletStealth, showBriefing, portraits, sound } = deps;
  let destroyed = false;
  let innerCleanup = null;
  let closeBrief = null;
  const hasHostAbort = Boolean(container.closest('.modal-card')?.querySelector('.minigame-abort-bar'));
  const exitPaused = () => {
    if (destroyed) return;
    destroyed = true;
    innerCleanup?.();
    onFinish({ won: false, headline: '🚨 Operation Aluhut-Schmelze pausiert', summary: 'Jederzeit erneut spielbar!' });
  };

  const startStage1 = () => {
    if (typeof runChaletStealth === 'function') {
      innerCleanup = runChaletStealth(container, player, (res) => {
        if (destroyed) return;
        if (res?.won) {
          startStage2Dish();
        } else {
          let retryShell = null;
          const cleanupRetry = () => {
            window.removeEventListener('keydown', onRetryKey);
            retryShell?.destroy();
            retryShell = null;
          };
          const doRetry = () => {
            cleanupRetry();
            if (!destroyed) startStage1();
          };
          const doCancel = () => {
            cleanupRetry();
            if (!destroyed) {
              onFinish({
                won: false,
                headline: '🚨 Operation Aluhut-Schmelze pausiert',
                summary: `Werner hat sein Chalet vorerst verteidigt (Puls ${res?.rageReached ?? 0}%). Versuch es jederzeit erneut!`,
              });
            }
          };

          container.innerHTML = '';
          retryShell = mountComicStageShell(container, {
            title: '❗ ERWISCHT IN STUFE 1',
            subtitle: 'Kein Zeitdruck — du kannst Stufe 1 direkt noch einmal spielen!',
            badges: [
              { icon: '💓', label: `Puls: ${res?.rageReached ?? 0}%`, tone: 'coral' },
              { icon: '🕊️', label: 'KEIN ZEITDRUCK', tone: 'amber' },
            ],
            controlsHint: '[ENTER] Stufe 1 nochmal spielen · [ESC] Erstmal abbrechen',
            accent: '#f97316',
            hasHostAbort,
            onAbort: doCancel,
          });
          retryShell.stageEl.style.cssText = 'padding:18px; align-items:center; gap:12px; text-align:center; display:flex; flex-direction:column; background:#090d16;';
          retryShell.stageEl.innerHTML = `
            <div style="font-size:15.5px; color:#fde68a;">Werner hat dich entdeckt (Puls: ${res?.rageReached ?? 0}%). Da es keinen Zeitdruck gibt, kannst du es direkt noch einmal versuchen!</div>
            <div style="display:flex; gap:10px; flex-wrap:wrap; justify-content:center;">
              <button id="wf-s1-retry" class="btn btn-amber" style="padding:10px 22px; font-size:15.5px;">🔄 Stufe 1 nochmal spielen [ENTER]</button>
              <button id="wf-s1-cancel" data-plf-finish-exit="1" class="btn" style="padding:10px 18px; font-size:14.5px;">✕ Erstmal abbrechen [ESC]</button>
            </div>
          `;
          const onRetryKey = (e) => {
            if (e.key === 'Enter') { e.preventDefault(); doRetry(); }
            else if (e.key === 'Escape') { e.preventDefault(); doCancel(); }
          };
          window.addEventListener('keydown', onRetryKey);
          innerCleanup = cleanupRetry;
          retryShell.stageEl.querySelector('#wf-s1-retry')?.addEventListener('click', doRetry);
          retryShell.stageEl.querySelector('#wf-s1-cancel')?.addEventListener('click', doCancel);
        }
      });
    } else {
      startStage2Dish();
    }
  };

  if (deps?.initialStage === 3) {
    startStage3KleinTobi();
  } else if (deps?.initialStage === 2) {
    startStage2Dish();
  } else {
    closeBrief = showBriefing(
      container,
      {
        title: '⚡ OPERATION ALUHUT-SCHMELZE & ZEITREISE',
        subtitle: 'Exklusiv für Anni („Mausi“) · Kein Zeitdruck · Anspruchsvoll & persönlich',
        icon: '📡',
        goal: 'Drei große Etappen für Klein-Tobi: <strong>(1)</strong> Bringe Werner im Schwurbel-Chalet auf 100 % Puls · <strong>(2)</strong> Schweiße seine Dach-Satellitenschüssel dauerhaft auf <em>Die Sendung mit der Maus</em> fest · <strong>(3)</strong> Reise durch das goldene Portal zu <strong>Klein-Tobi</strong> und tippe ihm deinen <strong>eigenen Satz</strong>!',
        controls: [
          '<strong>Stufe 1:</strong> Schleichen & Streiche platzieren (kein Zeitdruck-Abbruch!)',
          '<strong>Stufe 2:</strong> <strong>A/D</strong> oder <strong>◀/▶</strong> Antenne ausrichten · <strong>LEERTASTE halten</strong> = Schweißen',
          '<strong>Stufe 3:</strong> Zu Klein-Tobi gehen & deine persönliche Botschaft selbst eintippen!',
        ],
        risk: 'Anspruchsvolle Patrouillen & Windböen – aber kein Zeitdruck.',
        accentColor: '#f97316',
      },
      () => {
        if (!destroyed) startStage1();
      }
    );
  }

  // ===== STUFE 2: SATELLITENSCHÜSSEL AUF „DIE SENDUNG MIT DER MAUS“ (NO TIME LIMIT!) =====
  function startStage2Dish() {
    const CW = 740;
    const CH = 380;
    let dishAngle = -28;
    let targetAngle = 14;
    let bolts = [0, 0, 0, 0]; // 0..100 each
    let activeBolt = 0;
    let rafId = 0;
    let lastT = performance.now();
    let done = false;
    const keys = new Set();

    const getBadges = (doneBolts = 0, aligned = false) => [
      { icon: '📡', label: 'STUFE 2 / 3', tone: 'amber' },
      { icon: '🔩', label: `Bolzen: ${doneBolts} / 4`, tone: doneBolts >= 4 ? 'emerald' : 'ocean' },
      { icon: aligned ? '✅' : '↔️', label: aligned ? 'Maus-Signal OK' : 'Kegel suchen', tone: aligned ? 'emerald' : 'dark' },
    ];

    container.innerHTML = '';
    const shell = mountComicStageShell(container, {
      title: '📡 STUFE 2: SCHÜSSEL AUF „DIE SENDUNG MIT DER MAUS“',
      subtitle: 'Kein Zeitdruck · Windböen ausgleichen & alle 4 Bolzen festschweißen!',
      badges: getBadges(0, false),
      controlsHint: 'A / D oder ◀ / ▶ Antenne ausrichten · LEERTASTE halten = Schweißen',
      accent: '#f97316',
      hasHostAbort,
      onAbort: exitPaused,
    });

    const abortBtn = shell.headerEl.querySelector('[data-plf-abort="1"]');
    if (!hasHostAbort && abortBtn) abortBtn.id = 'wf-s2-abort';

    shell.stageEl.style.cssText = 'padding:10px; align-items:center; background:#090d16; display:flex; flex-direction:column; gap:6px;';
    shell.stageEl.innerHTML = `
      <span style="font-size:12px; font-weight:800; color:#fed7aa;" id="wf-s2-hud">Bolzen: 0 / 4 · Kein Zeitdruck · Windböen aktiv!</span>
      <canvas id="wf-s2-canvas" class="minigame-canvas" width="${CW}" height="${CH}" style="aspect-ratio:${CW} / ${CH}; border-radius:10px;"></canvas>
      <div style="display:flex; gap:8px; flex-wrap:wrap; justify-content:center;">
        <button class="btn" id="wf-left">◀ Links [A]</button>
        <button class="btn btn-amber" id="wf-weld">🔥 Schweißen halten [SPACE]</button>
        <button class="btn" id="wf-right">Rechts [D] ▶</button>
      </div>
    `;

    const canvas = shell.stageEl.querySelector('#wf-s2-canvas');
    const ctx = canvas.getContext('2d');
    const elHud = shell.stageEl.querySelector('#wf-s2-hud');
    let lastStage2BadgeKey = '';

    const onKD = (e) => {
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (k === 'escape' && !hasHostAbort) { e.preventDefault(); exitPaused(); return; }
      keys.add(k);
    };
    const onKU = (e) => keys.delete(e.key.toLowerCase());
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);

    const bindHold = (id, key) => {
      const btn = shell.stageEl.querySelector(id);
      if (!btn) return;
      btn.addEventListener('pointerdown', () => keys.add(key));
      btn.addEventListener('pointerup', () => keys.delete(key));
      btn.addEventListener('pointerleave', () => keys.delete(key));
    };
    bindHold('#wf-left', 'a');
    bindHold('#wf-right', 'd');
    bindHold('#wf-weld', ' ');

    function cleanup2() {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKD);
      window.removeEventListener('keyup', onKU);
      shell.destroy();
    }
    innerCleanup = cleanup2;

    function loop(now) {
      if (destroyed || done) return;
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;

      // Challenging wind drift & Werner shaking the pole (no timeout!)
      targetAngle = Math.sin(now / 1550) * 26 + Math.sin(now / 620) * 7;
      const steer = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
      dishAngle = Math.max(-42, Math.min(42, dishAngle + steer * 52 * dt));

      const aligned = Math.abs(dishAngle - targetAngle) < 9.5;
      const welding = keys.has(' ') || keys.has('enter');
      if (welding && aligned && activeBolt < 4) {
        bolts[activeBolt] = Math.min(100, bolts[activeBolt] + 58 * dt);
        if (Math.random() < 0.3) sound?.tone?.(980, 0.03, 'sawtooth', 0.035);
        if (bolts[activeBolt] >= 100) {
          activeBolt++;
          sound?.lockPinSet?.();
        }
      }

      const doneBolts = bolts.filter((b) => b >= 100).length;
      elHud.textContent = `Bolzen: ${doneBolts} / 4 · ${aligned ? '✅ Maus-Signal perfekt!' : '↔️ Im orangenen Kegel halten!'}`;
      const bKey = `${doneBolts}:${aligned ? 1 : 0}`;
      if (bKey !== lastStage2BadgeKey) {
        lastStage2BadgeKey = bKey;
        shell.setBadges(getBadges(doneBolts, aligned));
      }

      if (doneBolts >= 4) {
        done = true;
        sound?.loveFanfare?.();
        cleanup2();
        startStage3KleinTobi();
        return;
      }

      // Draw rooftop night scene with stars & tiled roof
      const night = ctx.createLinearGradient(0, 0, 0, 290);
      night.addColorStop(0, '#020617');
      night.addColorStop(1, '#1e293b');
      ctx.fillStyle = night;
      ctx.fillRect(0, 0, CW, CH);
      ctx.fillStyle = 'rgba(254,249,195,0.75)';
      for (let i = 0; i < 28; i++) ctx.fillRect((i * 89 + 17) % CW, (i * 37 + 11) % 210, 2, 2);

      // Sloped brick rooftop with shingle rows
      ctx.fillStyle = '#7c2d12';
      ctx.beginPath(); ctx.moveTo(0, 320); ctx.lineTo(CW / 2, 230); ctx.lineTo(CW, 320); ctx.lineTo(CW, CH); ctx.lineTo(0, CH); ctx.fill();
      ctx.strokeStyle = 'rgba(67,20,7,0.55)'; ctx.lineWidth = 2;
      for (let ry = 250; ry < CH; ry += 18) {
        ctx.beginPath(); ctx.moveTo(0, ry); ctx.lineTo(CW, ry); ctx.stroke();
      }
      ctx.strokeStyle = '#090d16'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 320); ctx.lineTo(CW / 2, 230); ctx.lineTo(CW, 320); ctx.stroke();

      // Target orange Maus beam
      const tx = CW / 2 + targetAngle * 5.2;
      const tGrad = ctx.createLinearGradient(CW / 2, 230, tx, 0);
      tGrad.addColorStop(0, 'rgba(249,115,22,0.34)');
      tGrad.addColorStop(1, 'rgba(249,115,22,0.06)');
      ctx.fillStyle = tGrad;
      ctx.beginPath(); ctx.moveTo(CW / 2, 230); ctx.lineTo(tx - 54, 0); ctx.lineTo(tx + 54, 0); ctx.fill();
      ctx.font = '34px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🧡🐭', tx, 44);

      // Dish aiming beam
      const dx = CW / 2 + dishAngle * 5.2;
      ctx.save();
      ctx.strokeStyle = aligned ? '#4ade80' : '#38bdf8';
      ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 10;
      ctx.lineWidth = 4;
      ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.moveTo(CW / 2, 230); ctx.lineTo(dx, 26); ctx.stroke();
      ctx.restore();

      // Steel mounting mast
      ctx.fillStyle = '#64748b'; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2.5;
      ctx.fillRect(CW / 2 - 7, 224, 14, 46); ctx.strokeRect(CW / 2 - 7, 224, 14, 46);

      // Detailed parabolic satellite dish with LNB feed horn
      ctx.save();
      ctx.translate(CW / 2, 228);
      ctx.rotate((dishAngle * Math.PI) / 180);
      const dGrad = ctx.createLinearGradient(-44, 0, 44, -22);
      dGrad.addColorStop(0, '#cbd5e1'); dGrad.addColorStop(0.5, '#f8fafc'); dGrad.addColorStop(1, '#94a3b8');
      ctx.fillStyle = dGrad; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(0, 0, 46, Math.PI, Math.PI * 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      // LNB feed arm & horn
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(-26, -12); ctx.lineTo(0, -48); ctx.moveTo(26, -12); ctx.lineTo(0, -48); ctx.stroke();
      ctx.fillStyle = aligned ? '#4ade80' : '#f97316'; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, -48, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Welding sparks
      if (welding && aligned) {
        for (let s = 0; s < 6; s++) {
          const sa = Math.random() * Math.PI * 2;
          const sr = 8 + Math.random() * 20;
          ctx.fillStyle = s % 2 === 0 ? '#fef08a' : '#f97316';
          ctx.beginPath(); ctx.arc(Math.cos(sa) * sr, -12 + Math.sin(sa) * sr, 3, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();

      // 4 labeled bolt progress bars
      for (let i = 0; i < 4; i++) {
        const bx = 166 + i * 106;
        ctx.fillStyle = '#090d16'; ctx.fillRect(bx - 2, 326, 90, 24);
        ctx.fillStyle = '#1e293b'; ctx.fillRect(bx, 328, 86, 20);
        ctx.fillStyle = bolts[i] >= 100 ? '#22c55e' : '#f97316';
        ctx.fillRect(bx + 2, 330, (82 * bolts[i]) / 100, 16);
        ctx.strokeStyle = bolts[i] >= 100 ? '#4ade80' : '#f8fafc'; ctx.lineWidth = 2; ctx.strokeRect(bx, 328, 86, 20);
        ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 10px "JetBrains Mono", monospace'; ctx.textAlign = 'center';
        ctx.fillText(`BOLZEN ${i + 1}`, bx + 43, 341);
      }

      rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);
  }

  // ===== STUFE 3: ZEITREISE FÜR KLEIN-TOBI + ANNI TIPPT IHREN EIGENEN SATZ EIN! =====
  function startStage3KleinTobi() {
    const CW = 740;
    const CH = 290;
    let anniX = 110;
    let reached = false;
    let rafId = 0;
    let lastT = performance.now();
    const keys = new Set();

    container.innerHTML = '';
    const shell = mountComicStageShell(container, {
      title: '🏆 STUFE 3: ZEITREISE FÜR KLEIN-TOBI',
      subtitle: 'Geh zu Klein-Tobi, überreiche Pokal Nr. 42 & schreibe ihm deinen eigenen Satz!',
      badges: [
        { icon: '🏆', label: 'FINALE · POKAL NR. 42', tone: 'amber' },
      ],
      controlsHint: 'A / D oder ◀ / ▶ (oder Klick) zu Klein-Tobi laufen · Eigene Botschaft eintippen!',
      accent: '#fde047',
      hasHostAbort,
      onAbort: exitPaused,
    });

    shell.stageEl.style.cssText = 'padding:12px; align-items:center; gap:10px; background:#090d16; display:flex; flex-direction:column;';
    shell.stageEl.innerHTML = `
      <canvas id="wf-s3-canvas" class="minigame-canvas" width="${CW}" height="${CH}" style="aspect-ratio:${CW} / ${CH}; border-radius:10px;"></canvas>
      <div id="wf-walk-hint" style="font-size:13.5px; color:#fde047; font-weight:700;">➡️ Laufe mit <strong>A/D</strong> / <strong>◀/▶</strong> (oder Klick auf das Portal) zu <strong>Klein-Tobi</strong>!</div>
      <div id="wf-msg-box" style="display:none; width:100%; max-width:620px; background:rgba(15,23,42,0.95); border:3px solid #fde047; border-radius:12px; padding:14px; flex-direction:column; gap:10px;">
        <strong style="font-size:16px; color:#fef08a;">💛 Was möchtest du Klein-Tobi sagen? (Dein ganz eigener Satz!)</strong>
        <textarea id="wf-custom-msg" rows="2" maxlength="280" placeholder="Tippe hier deine persönliche Botschaft für Klein-Tobi ein…" style="width:100%; box-sizing:border-box; padding:10px 12px; border-radius:8px; border:2px solid #f59e0b; background:#020617; color:#f8fafc; font-size:15px; font-family:inherit;"></textarea>
        <button id="wf-save-msg" class="btn btn-amber" style="align-self:flex-end; padding:10px 22px; font-size:15.5px;">🏆 Pokal Nr. 42 &amp; deinen Satz überreichen!</button>
      </div>
      <div id="wf-cert" style="display:none; width:100%; max-width:620px; background:linear-gradient(145deg, #451a03, #0f172a); border:3px solid #fde047; border-radius:14px; padding:18px; text-align:center;">
        <div style="font-family:Bangers, Impact, sans-serif; font-size:26px; color:#fde047;">🏆 EHREN-URKUNDE · MEISTERPOKAL NR. 42</div>
        <div id="wf-cert-text" style="font-size:18px; font-weight:800; color:#fef08a; margin:12px 0; line-height:1.45;"></div>
        <button id="wf-finish-btn" data-plf-finish-exit="1" class="btn btn-emerald" style="padding:11px 26px; font-size:16px;">✅ Finale abschließen &amp; EXIT [ENTER]</button>
      </div>
    `;

    const canvas = shell.stageEl.querySelector('#wf-s3-canvas');
    const ctx = canvas.getContext('2d');
    const msgBox = shell.stageEl.querySelector('#wf-msg-box');
    const inputEl = shell.stageEl.querySelector('#wf-custom-msg');
    const walkHint = shell.stageEl.querySelector('#wf-walk-hint');
    const certBox = shell.stageEl.querySelector('#wf-cert');
    const certText = shell.stageEl.querySelector('#wf-cert-text');

    const onKD = (e) => {
      if (document.activeElement === inputEl) return;
      if (certBox.style.display !== 'none' && (e.key === 'Enter' || e.code === 'Space' || e.key === 'Escape')) {
        e.preventDefault();
        e.stopPropagation();
        shell.stageEl.querySelector('#wf-finish-btn')?.click();
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'escape' && !hasHostAbort) {
        e.preventDefault();
        exitPaused();
        return;
      }
      if (['arrowleft', 'arrowright'].includes(k)) e.preventDefault();
      keys.add(k);
    };
    const onKU = (e) => keys.delete(e.key.toLowerCase());
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);
    canvas.addEventListener('pointerdown', () => {
      if (!reached) anniX = 520;
    });

    const submitMsg = () => {
      const txt = (inputEl.value || '').trim();
      const finalMsg = txt || 'Du bist genau richtig, so wie du bist – Pokal Nr. 42 gehört dir!';
      if (player) player.kleinTobiMessage = finalMsg;
      sound?.loveFanfare?.();
      msgBox.style.display = 'none';
      certText.textContent = `„${finalMsg}“`;
      certBox.style.display = 'block';
      shell.setBadges([
        { icon: '🏆', label: 'URKUNDE AUSGESTELLT ✓', tone: 'emerald' },
      ]);
      shell.stageEl.querySelector('#wf-finish-btn')?.focus();
    };
    inputEl?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        submitMsg();
      }
    });
    shell.stageEl.querySelector('#wf-save-msg')?.addEventListener('click', submitMsg);
    shell.stageEl.querySelector('#wf-finish-btn')?.addEventListener('click', () => {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKD);
      window.removeEventListener('keyup', onKU);
      shell.destroy();
      onFinish({
        won: true,
        headline: '🏆⚡ Operation Aluhut-Schmelze & Zeitreise abgeschlossen!',
        summary: `Schüssel auf Die Sendung mit der Maus festgeschweißt!\n💛 Annis Botschaft an Klein-Tobi: „${player?.kleinTobiMessage || ''}“`,
      });
    });

    innerCleanup = () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKD);
      window.removeEventListener('keyup', onKU);
      shell.destroy();
    };

    function loop(now) {
      if (destroyed) return;
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;

      if (!reached) {
        const dir = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
        anniX = Math.max(60, Math.min(545, anniX + dir * 240 * dt));
        if (anniX >= 490) {
          reached = true;
          walkHint.style.display = 'none';
          msgBox.style.display = 'flex';
          sound?.shinySparkle?.();
          setTimeout(() => inputEl?.focus(), 60);
        }
      }

      // Warm golden portal scene
      const bg = ctx.createLinearGradient(0, 0, CW, 0);
      bg.addColorStop(0, '#1e1b4b');
      bg.addColorStop(0.65, '#78350f');
      bg.addColorStop(1, '#f59e0b');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, CW, CH);

      // Golden portal glow
      const glow = 82 + Math.sin(now / 380) * 10;
      ctx.fillStyle = 'rgba(254,240,138,0.28)';
      ctx.beginPath(); ctx.arc(590, 155, glow, 0, Math.PI * 2); ctx.fill();

      // Floor
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 222, CW, CH - 222);

      // Anni
      ctx.fillStyle = '#ec4899'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(anniX - 18, 160, 36, 62, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f5cba7';
      ctx.beginPath(); ctx.arc(anniX, 142, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.font = '24px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🏆', anniX + 24, 182);

      // Klein-Tobi
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.roundRect(574, 176, 32, 46, 9); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f5cba7';
      ctx.beginPath(); ctx.arc(590, 160, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 13px "Space Grotesk", sans-serif';
      ctx.fillText('Klein-Tobi', 590, 246);
      ctx.fillText('Anni', anniX, 246);

      rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);
  }

  return () => {
    destroyed = true;
    closeBrief?.();
    innerCleanup?.();
  };
}
