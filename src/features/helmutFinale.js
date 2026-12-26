// Project Love Fighter v1.3 – Tobi's Finale: „Helmut – Das Draufgänger-Abenteuer für Anni“
// No invented stories, no letter, no time pressure. Built around:
// Draufgänger · Pokémon · IKEA · Schriftsteller · Investigativjournalist

import { mountComicStageShell } from '../ui/comicStageShell.js';

export function launchHelmutFinale(container, player, deps, onFinish) {
  const { showBriefing, portraits, sound } = deps;
  let destroyed = false;
  let innerCleanup = null;
  const hasHostAbort = Boolean(container.closest('.modal-card')?.querySelector('.minigame-abort-bar'));
  const exitPaused = () => {
    if (destroyed) return;
    destroyed = true;
    innerCleanup?.();
    onFinish({ won: false, headline: 'Finale pausiert', summary: 'Jederzeit erneut spielbar!' });
  };

  const closeBrief = showBriefing(
    container,
    {
      title: '🌟 HELMUT: DAS DRAUFGÄNGER-ABENTEUER',
      subtitle: 'Exklusiv für Tobi · Kein Zeitdruck · Anspruchsvoll & voller Herz',
      icon: '⚡',
      goal: 'Drei besondere Etappen für Anni: <strong>(1)</strong> Sammle bei <strong>IKEA</strong> alle 5 Recherche-Artefakte (Bleistift, Notizblock, Kamera, Pokémon-Anhänger &amp; Schlüssel) · <strong>(2)</strong> Meistern der <strong>Draufgänger-Schlittenfahrt</strong> mit 12 Pokéball-Sternen · <strong>(3)</strong> Öffne das goldene Ehren-Abzeichen!',
      controls: [
        '<strong>Etappe 1 (IKEA):</strong> <strong>WASD / Pfeiltasten</strong> durch das Showroom-Labyrinth bewegen',
        '<strong>Etappe 2 (Schlittenfahrt):</strong> <strong>A/D</strong> oder <strong>◀/▶</strong> lenken · <strong>LEERTASTE</strong> über Schanzen/Hindernisse springen',
        '<strong>Kein Zeitdruck!</strong> Bei Patrouillen- oder Baumkontakt setzt es dich sanft zurück.',
      ],
      risk: 'Anspruchsvolle Patrouillen & Slaloms – aber kein frustrierendes Game Over.',
      accentColor: '#fbbf24',
    },
    () => {
      if (!destroyed) startStage1Ikea();
    }
  );

  // ===== ETAPPE 1: IKEA INVESTIGATIV-SHOWROOM =====
  function startStage1Ikea() {
    const COLS = 15;
    const ROWS = 11;
    const T = 48;
    const CW = COLS * T; // 720
    const CH = ROWS * T; // 528

    // 0 = aisle, 1 = blue/yellow IKEA wall, 2 = Köttbullar bistro floor
    const map = [
      [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
      [1,0,0,0,1,0,0,0,0,0,1,0,0,0,1],
      [1,0,1,0,0,0,1,0,1,0,0,0,1,0,1],
      [1,0,1,1,1,0,1,0,1,1,1,0,1,0,1],
      [1,0,0,0,0,0,0,2,0,0,0,0,0,0,1],
      [1,1,1,0,1,0,2,2,2,0,1,0,1,1,1],
      [1,0,0,0,1,0,0,2,0,0,1,0,0,0,1],
      [1,0,1,0,1,1,0,0,0,1,1,0,1,0,1],
      [1,0,1,0,0,0,0,1,0,0,0,0,1,0,1],
      [1,0,0,0,1,0,0,0,0,0,1,0,0,0,1],
      [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    ];

    const artifacts = [
      { id: 'pencil', emoji: '✏️', name: 'Gelber IKEA-Bleistift', c: 13, r: 1, got: false },
      { id: 'notebook', emoji: '📓', name: 'Reporter-Notizblock', c: 1, r: 9, got: false },
      { id: 'camera', emoji: '📷', name: 'Investigativ-Kamera', c: 7, r: 5, got: false },
      { id: 'pokemon', emoji: '⚡', name: 'Pokémon-Anhänger', c: 13, r: 9, got: false },
      { id: 'key', emoji: '🔑', name: 'Schlitten-Schlüssel', c: 7, r: 1, got: false },
    ];
    const exit = { c: 13, r: 4 };

    const carts = [
      { x: 5.5 * T, y: 2.5 * T, vx: 0, vy: 115, minY: 1.5 * T, maxY: 6.5 * T },
      { x: 3.5 * T, y: 4.5 * T, vx: 120, vy: 0, minX: 1.5 * T, maxX: 12.5 * T },
      { x: 9.5 * T, y: 6.5 * T, vx: 0, vy: -110, minY: 2.5 * T, maxY: 9.5 * T },
      { x: 5.5 * T, y: 9.5 * T, vx: 115, vy: 0, minX: 5.5 * T, maxX: 9.5 * T },
    ];

    const hero = { x: 1.5 * T, y: 1.5 * T, speed: 185 };
    const keys = new Set();
    let rafId = 0;
    let lastT = performance.now();
    let note = 'Sammle alle 5 Artefakte im IKEA-Showroom (kein Zeitdruck!).';
    let done = false;

    const getBadges = (gotCount = 0) => [
      { icon: '🛋️', label: 'ETAPPE 1 / 3', tone: 'amber' },
      { icon: '📦', label: `Artefakte: ${gotCount} / 5`, tone: gotCount === 5 ? 'emerald' : 'ocean' },
    ];

    container.innerHTML = '';
    const shell = mountComicStageShell(container, {
      title: '🛋️ ETAPPE 1: INVESTIGATIV-SPURENSUCHE BEI IKEA',
      subtitle: 'Sammle alle 5 Recherche-Artefakte im Showroom · Kein Zeitdruck',
      portraitUrl: portraits?.helmut || '',
      badges: getBadges(0),
      controlsHint: 'WASD / Pfeiltasten durch das Showroom-Labyrinth bewegen · Einkaufswagen ausweichen!',
      accent: '#fbbf24',
      hasHostAbort,
      onAbort: exitPaused,
    });

    const abortBtn = shell.headerEl.querySelector('[data-plf-abort="1"]');
    if (!hasHostAbort && abortBtn) abortBtn.id = 'hl-s1-abort';

    shell.stageEl.style.cssText = 'padding:10px; align-items:center; background:#0f172a; display:flex; flex-direction:column; gap:6px;';
    shell.stageEl.innerHTML = `
      <span style="font-size:12px; font-weight:800; color:#e0f2fe;" id="hl-status">Artefakte: 0 / 5 · Kein Zeitdruck</span>
      <canvas id="hl-canvas" class="minigame-canvas" width="${CW}" height="${CH}" style="aspect-ratio:${CW} / ${CH}; max-height:58vh; border-radius:10px;"></canvas>
      <div id="hl-note" style="font-size:13px; font-weight:700; color:#ffda1a; text-align:center;">${note}</div>
    `;

    const canvas = shell.stageEl.querySelector('#hl-canvas');
    const ctx = canvas.getContext('2d');
    const elStatus = shell.stageEl.querySelector('#hl-status');
    const elNote = shell.stageEl.querySelector('#hl-note');
    let lastGotBadge = -1;

    const blocked = (x, y) => {
      const c = Math.floor(x / T);
      const r = Math.floor(y / T);
      return c < 0 || r < 0 || c >= COLS || r >= ROWS || map[r][c] === 1;
    };

    const onKD = (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (k === 'escape' && !hasHostAbort) { e.preventDefault(); exitPaused(); return; }
      keys.add(k);
    };
    const onKU = (e) => keys.delete(e.key.toLowerCase());
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);

    function cleanupStage1() {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKD);
      window.removeEventListener('keyup', onKU);
      shell.destroy();
    }
    innerCleanup = cleanupStage1;

    function loop(now) {
      if (destroyed || done) return;
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;

      const dx = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
      const dy = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
      const rad = 12;
      const nx = hero.x + dx * hero.speed * dt;
      const ny = hero.y + dy * hero.speed * dt;
      if (!blocked(nx - rad, hero.y - rad) && !blocked(nx + rad, hero.y + rad) && !blocked(nx - rad, hero.y + rad) && !blocked(nx + rad, hero.y - rad)) hero.x = nx;
      if (!blocked(hero.x - rad, ny - rad) && !blocked(hero.x + rad, ny + rad) && !blocked(hero.x - rad, ny + rad) && !blocked(hero.x + rad, ny - rad)) hero.y = ny;

      for (const ct of carts) {
        ct.x += ct.vx * dt;
        ct.y += ct.vy * dt;
        if (ct.minX !== undefined && (ct.x < ct.minX || ct.x > ct.maxX)) ct.vx *= -1;
        if (ct.minY !== undefined && (ct.y < ct.minY || ct.y > ct.maxY)) ct.vy *= -1;
        if (Math.hypot(hero.x - ct.x, hero.y - ct.y) < 26) {
          hero.x = 1.5 * T;
          hero.y = 1.5 * T;
          sound?.bump?.();
          elNote.textContent = '🛒 Ups, Einkaufswagen gestreift! Kurz zurück an den Eingang – deine Artefakte bleiben sicher!';
        }
      }

      let gotCount = 0;
      for (const a of artifacts) {
        if (!a.got && Math.hypot(hero.x - (a.c + 0.5) * T, hero.y - (a.r + 0.5) * T) < 26) {
          a.got = true;
          sound?.shinySparkle?.();
          elNote.textContent = `✨ Gefunden: ${a.emoji} ${a.name}!`;
        }
        if (a.got) gotCount++;
      }
      elStatus.textContent = `Artefakte: ${gotCount} / 5 · ${gotCount === 5 ? 'Ab zur Warenausgabe 🚪!' : 'Kein Zeitdruck'}`;
      if (gotCount !== lastGotBadge) {
        lastGotBadge = gotCount;
        shell.setBadges(getBadges(gotCount));
      }

      if (gotCount === 5 && Math.hypot(hero.x - (exit.c + 0.5) * T, hero.y - (exit.r + 0.5) * T) < 30) {
        done = true;
        sound?.loveFanfare?.();
        cleanupStage1();
        startStage2Sleigh();
        return;
      }

      // Render blue-yellow IKEA showroom with detailed wooden racking
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const x = c * T;
          const y = r * T;
          if (map[r][c] === 1) {
            ctx.fillStyle = '#0051ba';
            ctx.fillRect(x, y, T, T);
            ctx.fillStyle = '#003e91';
            ctx.fillRect(x + 4, y + 6, T - 8, T - 12);
            // Flat-pack cardboard boxes on shelves
            ctx.fillStyle = '#d97706';
            ctx.fillRect(x + 6, y + 9, 14, 12);
            ctx.fillStyle = '#b45309';
            ctx.fillRect(x + 23, y + 11, 13, 10);
            ctx.fillStyle = '#ffda1a';
            ctx.fillRect(x + 2, y + 2, T - 4, 4);
            ctx.fillRect(x + 2, y + T - 6, T - 4, 4);
            ctx.strokeStyle = '#090d16';
            ctx.lineWidth = 1.6;
            ctx.strokeRect(x + 1, y + 1, T - 2, T - 2);
          } else if (map[r][c] === 2) {
            ctx.fillStyle = '#fef3c7';
            ctx.fillRect(x, y, T, T);
            ctx.fillStyle = '#fde68a';
            ctx.fillRect(x + 4, y + 4, T - 8, T - 8);
            ctx.strokeStyle = '#e5e7eb';
            ctx.lineWidth = 1;
            ctx.strokeRect(x, y, T, T);
          } else {
            ctx.fillStyle = '#e2e8f0';
            ctx.fillRect(x, y, T, T);
            ctx.strokeStyle = 'rgba(15,23,42,0.09)';
            ctx.lineWidth = 1;
            ctx.strokeRect(x, y, T, T);
          }
        }
      }
      // Subtle floor arrows (classic IKEA vibe!)
      ctx.fillStyle = 'rgba(0,81,186,0.22)';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('→', 3.5 * T, 4.5 * T);
      ctx.fillText('→', 10.5 * T, 4.5 * T);
      ctx.fillText('🍖', 7.5 * T, 4.5 * T);

      // Exit door
      const exX = (exit.c + 0.5) * T;
      const exY = (exit.r + 0.5) * T;
      ctx.fillStyle = gotCount === 5 ? '#22c55e' : '#64748b';
      ctx.beginPath();
      ctx.roundRect(exX - 20, exY - 20, 40, 40, 8);
      ctx.fill();
      ctx.font = '22px sans-serif';
      ctx.fillText(gotCount === 5 ? '🚪' : '🔒', exX, exY + 1);

      // Artifacts
      for (const a of artifacts) {
        if (a.got) continue;
        const ax = (a.c + 0.5) * T;
        const ay = (a.r + 0.5) * T + Math.sin(now / 250 + a.c) * 3;
        ctx.fillStyle = '#ffda1a';
        ctx.beginPath(); ctx.arc(ax, ay, 16, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#0051ba'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.font = '20px sans-serif';
        ctx.fillText(a.emoji, ax, ay + 1);
      }

      // Patrolling carts (wire-grid metal shopping carts!)
      for (const ct of carts) {
        ctx.save();
        ctx.translate(ct.x, ct.y);
        const ang = Math.atan2(ct.vy || 0, ct.vx || 1);
        ctx.rotate(ang);
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath(); ctx.roundRect(-14, -9, 30, 22, 4); ctx.fill();
        // Steel basket frame
        ctx.fillStyle = 'rgba(226,232,240,0.82)';
        ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.roundRect(-13, -11, 26, 20, 3); ctx.fill(); ctx.stroke();
        // Wire grid mesh
        ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1.2;
        for (let gx = -8; gx <= 8; gx += 6) {
          ctx.beginPath(); ctx.moveTo(gx, -10); ctx.lineTo(gx, 8); ctx.stroke();
        }
        for (let gy = -6; gy <= 4; gy += 5) {
          ctx.beginPath(); ctx.moveTo(-12, gy); ctx.lineTo(12, gy); ctx.stroke();
        }
        // Bright blue/red IKEA handle bar
        ctx.fillStyle = '#ef4444'; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.roundRect(-16, -9, 5, 16, 2); ctx.fill(); ctx.stroke();
        // Front rubber bumpers / wheels
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(9, -13, 6, 3); ctx.fillRect(9, 8, 6, 3);
        ctx.restore();
      }

      // Hero (Tobi)
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(hero.x, hero.y, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(hero.x - 4, hero.y - 3, 2.5, 3);
      ctx.fillRect(hero.x + 2, hero.y - 3, 2.5, 3);

      rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);
  }

  // ===== ETAPPE 2: DRAUFGÄNGER-SCHLITTENFAHRT UNTERM POLARLICHT =====
  function startStage2Sleigh() {
    const CW = 760;
    const CH = 440;
    const GOAL_DIST = 1800;
    let dist = 0;
    let stars = 0;
    let laneX = CW / 2;
    let jumpZ = 0;
    let jumpVz = 0;
    let hearts = 4;
    let invuln = 0;
    let checkpoint = 0;
    let rafId = 0;
    let lastT = performance.now();
    let done = false;
    const keys = new Set();
    const obstacles = [];
    const snow = Array.from({ length: 60 }, () => ({ x: Math.random() * CW, y: Math.random() * CH, s: 1.5 + Math.random() * 2.5 }));
    let spawnT = 0.5;
    let starT = 0.6;

    const getStage2Badges = () => [
      { icon: '🛷', label: 'ETAPPE 2 / 3', tone: 'ocean' },
      { icon: '📏', label: `${Math.min(GOAL_DIST, Math.round(dist))} / ${GOAL_DIST} m`, tone: 'amber' },
      { icon: '🔴', label: `Sterne: ${stars}`, tone: 'emerald' },
      { icon: '❤️', label: `${Math.max(0, hearts)}`, tone: hearts <= 1 ? 'coral' : 'dark' },
    ];

    container.innerHTML = '';
    const shell = mountComicStageShell(container, {
      title: '🛷 ETAPPE 2: DRAUFGÄNGER-SCHLITTENFAHRT',
      subtitle: 'Unterm Polarlicht · Weiche Bäumen aus & springe über Stämme',
      portraitUrl: portraits?.helmut || '',
      badges: getStage2Badges(),
      controlsHint: 'A / D oder ◀ / ▶ lenken · LEERTASTE: Schanzen-Sprung über Baumstämme!',
      accent: '#38bdf8',
      hasHostAbort,
      onAbort: exitPaused,
    });

    const abortBtn = shell.headerEl.querySelector('[data-plf-abort="1"]');
    if (!hasHostAbort && abortBtn) abortBtn.id = 'hl-s2-abort';

    shell.stageEl.style.cssText = 'padding:10px; align-items:center; background:#050b24; display:flex; flex-direction:column; gap:6px;';
    shell.stageEl.innerHTML = `
      <span style="font-size:12px; font-weight:800; color:#bae6fd;" id="sl-hud">Strecke: 0 / ${GOAL_DIST} m · 🔴 Pokéball-Sterne: 0/12 · ❤️❤️❤️❤️</span>
      <canvas id="sl-canvas" class="minigame-canvas" width="${CW}" height="${CH}" style="aspect-ratio:${CW} / ${CH}; border-radius:10px;"></canvas>
    `;

    const canvas = shell.stageEl.querySelector('#sl-canvas');
    const ctx = canvas.getContext('2d');
    const elHud = shell.stageEl.querySelector('#sl-hud');
    let lastSleighBadgeKey = '';

    const onKD = (e) => {
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (k === 'escape' && !hasHostAbort) { e.preventDefault(); exitPaused(); return; }
      keys.add(k);
      if (k === ' ' && jumpZ <= 1) {
        jumpVz = 410;
        jumpZ = 2;
        sound?.tone?.(460, 0.08, 'sine', 0.06);
      }
    };
    const onKU = (e) => keys.delete(e.key.toLowerCase());
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);

    function cleanupStage2() {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKD);
      window.removeEventListener('keyup', onKU);
      shell.destroy();
    }
    innerCleanup = cleanupStage2;

    function loop(now) {
      if (destroyed || done) return;
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;

      const steer = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
      laneX = Math.max(95, Math.min(CW - 95, laneX + steer * 340 * dt));
      if (jumpZ > 0 || jumpVz > 0) {
        jumpZ += jumpVz * dt;
        jumpVz -= 1050 * dt;
        if (jumpZ <= 0) { jumpZ = 0; jumpVz = 0; }
      }
      if (invuln > 0) invuln -= dt;

      const speed = 220 + (dist / GOAL_DIST) * 90;
      dist += speed * dt * 0.65;
      if (dist >= 600 && checkpoint < 600) checkpoint = 600;
      if (dist >= 1200 && checkpoint < 1200) checkpoint = 1200;

      spawnT -= dt;
      if (spawnT <= 0) {
        spawnT = 0.72 + Math.random() * 0.55;
        const kind = Math.random() < 0.35 ? 'log' : 'tree';
        obstacles.push({ kind, x: 100 + Math.random() * (CW - 200), y: 120, hit: false });
      }
      starT -= dt;
      if (starT <= 0) {
        starT = 0.95;
        obstacles.push({ kind: 'pokestar', x: 110 + Math.random() * (CW - 220), y: 120, hit: false });
      }

      for (const ob of obstacles) {
        ob.y += speed * dt;
        if (!ob.hit && Math.abs(ob.y - 348) < 26 && Math.abs(ob.x - laneX) < (ob.kind === 'pokestar' ? 32 : 28)) {
          if (ob.kind === 'pokestar') {
            ob.hit = true;
            stars++;
            sound?.shinySparkle?.();
          } else if (ob.kind === 'log' && jumpZ > 18) {
            // Cleared cleanly with jump!
          } else if (invuln <= 0) {
            ob.hit = true;
            hearts--;
            invuln = 1.4;
            sound?.bump?.();
            if (hearts <= 0) {
              // Gentle checkpoint recovery (never a harsh game over!)
              hearts = 4;
              dist = checkpoint;
              obstacles.length = 0;
            }
          }
        }
      }
      for (let i = obstacles.length - 1; i >= 0; i--) {
        if (obstacles[i].y > CH + 40 || obstacles[i].hit) obstacles.splice(i, 1);
      }

      elHud.textContent = `Strecke: ${Math.min(GOAL_DIST, Math.round(dist))} / ${GOAL_DIST} m · Pokéball-Sterne: ${stars} · ${'❤️'.repeat(Math.max(0, hearts))}`;
      const bKey = `${Math.floor(dist / 25)}:${stars}:${hearts}`;
      if (bKey !== lastSleighBadgeKey) {
        lastSleighBadgeKey = bKey;
        shell.setBadges(getStage2Badges());
      }
      if (dist >= GOAL_DIST) {
        done = true;
        sound?.loveFanfare?.();
        cleanupStage2();
        startStage3Badge(stars);
        return;
      }

      // Render aurora sky & snowy forest road
      const sky = ctx.createLinearGradient(0, 0, 0, 140);
      sky.addColorStop(0, '#020617');
      sky.addColorStop(1, '#0c4a6e');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, CW, 140);
      // Aurora waves
      ctx.fillStyle = 'rgba(52,211,153,0.22)';
      ctx.beginPath();
      ctx.moveTo(0, 80);
      for (let x = 0; x <= CW; x += 40) ctx.lineTo(x, 65 + Math.sin(now / 700 + x / 100) * 18);
      ctx.lineTo(CW, 140); ctx.lineTo(0, 140); ctx.fill();

      // Snow road
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(0, 130, CW, CH - 130);
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(0, 130, 75, CH - 130);
      ctx.fillRect(CW - 75, 130, 75, CH - 130);

      // Towed black Mustang silhouette ahead!
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.roundRect(CW / 2 - 22, 118, 44, 24, 6); ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(CW / 2 - 18, 136, 8, 4);
      ctx.fillRect(CW / 2 + 10, 136, 8, 4);
      // Hemp rope
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(CW / 2, 142); ctx.lineTo(laneX, 348 - jumpZ); ctx.stroke();

      // Obstacles & Pokéball stars
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const ob of obstacles) {
        if (ob.kind === 'pokestar') {
          ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(ob.x, ob.y, 13, Math.PI, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ob.x, ob.y, 13, 0, Math.PI); ctx.fill();
          ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(ob.x, ob.y, 13, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(ob.x, ob.y, 4, 0, Math.PI * 2); ctx.fill();
        } else if (ob.kind === 'log') {
          ctx.fillStyle = '#78350f'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.roundRect(ob.x - 28, ob.y - 9, 56, 18, 5); ctx.fill(); ctx.stroke();
        } else {
          ctx.font = '34px sans-serif';
          ctx.fillText('🌲', ob.x, ob.y);
        }
      }

      // Sleigh & riders (Tobi + Anni)
      if (!(invuln > 0 && Math.floor(now / 80) % 2 === 0)) {
        ctx.fillStyle = 'rgba(15,23,42,0.3)';
        ctx.beginPath(); ctx.ellipse(laneX, 358, 28, 9, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#b45309'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(laneX - 24, 330 - jumpZ, 48, 26, 8); ctx.fill(); ctx.stroke();
        ctx.font = '20px sans-serif';
        ctx.fillText('🥰', laneX, 342 - jumpZ);
      }

      // Snowfall
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (const s of snow) {
        s.y = (s.y + s.s * 35 * dt) % CH;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.s, 0, Math.PI * 2); ctx.fill();
      }

      rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);
  }

  // ===== ETAPPE 3: GOLDEN POKÉBALL TRIBUTE EMBLEM (NO MADE-UP LETTER!) =====
  function startStage3Badge(starsCollected) {
    container.innerHTML = '';
    const shell = mountComicStageShell(container, {
      title: '⚡ ETAPPE 3: DAS GOLDENE EHREN-ABZEICHEN',
      subtitle: 'Draufgänger · Investigativjournalist · Schriftsteller · IKEA · Pokémon',
      portraitUrl: portraits?.helmut || '',
      badges: [
        { icon: '🏆', label: 'FINALE', tone: 'amber' },
        { icon: '⭐', label: `${starsCollected} Pokéball-Sterne`, tone: 'emerald' },
      ],
      controlsHint: 'Klick oder ENTER / LEERTASTE zum Öffnen & Abschließen',
      accent: '#fbbf24',
      hasHostAbort,
      onAbort: exitPaused,
    });

    shell.stageEl.style.cssText = 'padding:20px; align-items:center; gap:14px; background:linear-gradient(180deg, #090d16, #1e1b4b); text-align:center; display:flex; flex-direction:column;';
    shell.stageEl.innerHTML = `
      <div id="hl-pokeball" style="font-size:74px; cursor:pointer; transition:transform 0.2s;">🔴</div>
      <div id="hl-reveal" style="display:none; max-width:560px; background:rgba(15,23,42,0.92); border:3px solid #fbbf24; border-radius:14px; padding:18px; box-shadow:0 0 28px rgba(251,191,36,0.35);">
        <div style="display:flex; justify-content:center; align-items:center; gap:14px; margin-bottom:10px;">
          ${portraits?.helmut ? `<img src="${portraits.helmut}" alt="Helmut" style="width:72px; height:72px; border-radius:50%; border:3px solid #fbbf24; object-fit:cover;" />` : ''}
          <div style="text-align:left;">
            <div style="font-family:Bangers, Impact, sans-serif; font-size:26px; color:#fde047;">HELMUT · EHREN-ABZEICHEN</div>
            <div style="font-size:13px; color:#bae6fd; font-weight:700;">Draufgänger · Investigativjournalist · Schriftsteller · IKEA · Pokémon</div>
          </div>
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap; justify-content:center; margin-top:8px;">
          <span class="plf-stat-pill">✏️ IKEA-Bleistift</span>
          <span class="plf-stat-pill">📓 Notizblock</span>
          <span class="plf-stat-pill">📷 Kamera</span>
          <span class="plf-stat-pill">⚡ Pokémon</span>
          <span class="plf-stat-pill">🛷 Draufgänger</span>
          <span class="plf-stat-pill">⭐ ${starsCollected} Pokéball-Sterne</span>
        </div>
      </div>
      <button id="hl-open-btn" class="btn btn-amber" style="padding:12px 24px; font-size:16px;">⚡ Goldenen Pokéball öffnen [ENTER / SPACE]</button>
      <button id="hl-done-btn" data-plf-finish-exit="1" class="btn btn-emerald" style="display:none; padding:12px 28px; font-size:16px;">🏆 Abschließen &amp; EXIT [ENTER]</button>
    `;

    let opened = false;
    const openBall = () => {
      if (opened) return;
      opened = true;
      sound?.loveFanfare?.();
      shell.stageEl.querySelector('#hl-pokeball').textContent = '✨🏆✨';
      shell.stageEl.querySelector('#hl-reveal').style.display = 'block';
      shell.stageEl.querySelector('#hl-open-btn').style.display = 'none';
      const doneBtn = shell.stageEl.querySelector('#hl-done-btn');
      if (doneBtn) {
        doneBtn.style.display = 'inline-flex';
        doneBtn.focus();
      }
    };
    const finishAll = () => {
      if (destroyed) return;
      destroyed = true;
      window.removeEventListener('keydown', onKey);
      shell.destroy();
      onFinish({
        won: true,
        headline: `🏆 Helmuts Ehren-Abzeichen errungen! (${starsCollected} Pokéball-Sterne)`,
        summary: 'IKEA-Spurensuche & Draufgänger-Schlittenfahrt unterm Polarlicht gemeistert – mit viel Herz für Anni!',
      });
    };
    const onKey = (e) => {
      if (e.key === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        opened ? finishAll() : openBall();
      } else if (e.key === 'Escape' && opened) {
        e.preventDefault();
        e.stopPropagation();
        finishAll();
      }
    };
    window.addEventListener('keydown', onKey);
    shell.stageEl.querySelector('#hl-pokeball')?.addEventListener('click', openBall);
    shell.stageEl.querySelector('#hl-open-btn')?.addEventListener('click', openBall);
    shell.stageEl.querySelector('#hl-done-btn')?.addEventListener('click', finishAll);
    innerCleanup = () => {
      window.removeEventListener('keydown', onKey);
      shell.destroy();
    };
  }

  window.__PLF_HELMUT_STATE__ = () => ({
    jumpToStage3: () => {
      closeBrief?.();
      innerCleanup?.();
      startStage3Badge(12);
    },
  });

  return () => {
    destroyed = true;
    closeBrief?.();
    innerCleanup?.();
  };
}
