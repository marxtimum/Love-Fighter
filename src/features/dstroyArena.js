// Project Love Fighter v1.4 – MS-DOS DSTROY (1995) Retro Hedge & Stone Bomb-Maze Arena
// Replaces the planned SmackDown vs. Raw entry at McFit / Park-Arena

import { getGameBindings, normalizeKey, formatKeyLabel, openKeybindingsModal, isRebindingOpen } from './keybindings.js';

const COLS = 15;
const ROWS = 11;
const TILE = 48;
const CW = COLS * TILE; // 720
const CH = ROWS * TILE; // 528

export function launchDstroyArena(container, options, deps, onFinish) {
  const { showBriefing, sound } = deps;
  let twoPlayer = Boolean(options?.twoPlayer);
  let destroyed = false;
  let innerCleanup = null;

  const kbInit = getGameBindings('dstroy');
  const closeBrief = showBriefing(
    container,
    {
      title: '💣 DSTROY (MS-DOS 1995 RETRO-ARENA)',
      subtitle: twoPlayer ? '2P Couch-Battle!' : '1P Monster-Jagd im Hecken-Labyrinth!',
      icon: '💣',
      goal: 'Ganz im Stil des MS-DOS-Klassikers <strong>Dstroy (1995)</strong>: Sprenge Büsche &amp; Holzkisten, sammle <strong>Power-Ups</strong> (💣 Extra-Bombe, 🔥 Mega-Flamme, 👟 Speed, ❄️ Monster-Freeze, 🛡️ Schild) und erledige alle Monster!',
      controls: [
        `<strong>P1:</strong> <strong>${formatKeyLabel(kbInit.p1.up)}${formatKeyLabel(kbInit.p1.left)}${formatKeyLabel(kbInit.p1.down)}${formatKeyLabel(kbInit.p1.right)}</strong> bewegen · <strong>${formatKeyLabel(kbInit.p1.bomb)}</strong> Bombe legen`,
        `<strong>P2 (2P):</strong> <strong>${formatKeyLabel(kbInit.p2.up)}${formatKeyLabel(kbInit.p2.left)}${formatKeyLabel(kbInit.p2.down)}${formatKeyLabel(kbInit.p2.right)}</strong> bewegen · <strong>${formatKeyLabel(kbInit.p2.bomb)}</strong> Bombe legen`,
        '<strong>⌨️ Steuerung:</strong> Alle Tasten frei anpassbar · <strong>[M]</strong> 1P/2P · <strong>ESC</strong> = Abbrechen',
      ],
      risk: 'Eigene Explosionen & Berührung mit aktiven Monstern kosten 1 Herz! Mit ❄️ Freeze frierst du alle Monster 5 Sekunden lang ein.',
      accentColor: '#22c55e',
    },
    () => {
      if (!destroyed) innerCleanup = startDstroy();
    }
  );

  function startDstroy() {
    let finished = false;
    let exitDispatched = false;
    let endTimerId = 0;
    let finishPayload = null;
    let cleanedUp = false;
    let rafId = 0;
    let lastT = performance.now();
    let freezeTimer = 0;
    let keys = new Set();
    let bombs = [];
    let flames = [];
    let powerups = [];
    const hasHostAbort = Boolean(container.closest('.modal-card')?.querySelector('.minigame-abort-bar'));

    // 0 = grass, 1 = stone wall, 2 = destructible hedge/crate
    const grid = [];
    for (let r = 0; r < ROWS; r++) {
      const row = [];
      for (let c = 0; c < COLS; c++) {
        if (r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1) row.push(1);
        else if (r % 2 === 0 && c % 2 === 0) row.push(1);
        else if ((r <= 2 && c <= 2) || (r >= ROWS - 3 && c >= COLS - 3)) row.push(0);
        else row.push(Math.random() < 0.62 ? 2 : 0);
      }
      grid.push(row);
    }

    const players = [
      { id: 1, name: 'Prollo', x: 1.5 * TILE, y: 1.5 * TILE, color: '#f59e0b', hp: 3, maxBombs: 1, range: 2, speed: 155, shield: 0, invuln: 1.2 },
    ];
    if (twoPlayer) {
      players.push({ id: 2, name: 'Mausi', x: (COLS - 1.5) * TILE, y: (ROWS - 1.5) * TILE, color: '#ec4899', hp: 3, maxBombs: 1, range: 2, speed: 155, shield: 0, invuln: 1.2 });
    }

    // Spawn classic MS-DOS monsters (slimes & bugs)
    const monsters = [
      { x: 12.5 * TILE, y: 1.5 * TILE, vx: 68, vy: 0, kind: 'slime', alive: true },
      { x: 1.5 * TILE, y: 8.5 * TILE, vx: 0, vy: -64, kind: 'bug', alive: true },
      { x: 7.5 * TILE, y: 5.5 * TILE, vx: 72, vy: 0, kind: 'slime', alive: true },
      { x: 11.5 * TILE, y: 7.5 * TILE, vx: -62, vy: 0, kind: 'bug', alive: true },
    ];

    container.innerHTML = `
      <div class="modal-header" style="padding:8px 14px; background:#052e16; border-bottom:3px solid #22c55e;">
        <div style="display:flex; align-items:center; gap:10px;">
          <span style="font-size:24px;">💣</span>
          <div>
            <h2 style="font-size:20px; color:#fde047; margin:0; font-family:monospace;">DSTROY · MS-DOS 1995</h2>
            <span style="font-size:12px; color:#bbf7d0;" id="ds-status">Monster: ${monsters.length} · P1: ❤️❤️❤️</span>
          </div>
        </div>
        <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
          <button id="ds-keys-btn" class="btn" style="padding:4px 10px; font-size:12px;">⌨️ Steuerung</button>
          <button id="ds-mode-btn" class="btn" style="padding:4px 10px; font-size:12px;">👥 ${twoPlayer ? '2P Duell' : '1P Monster-Jagd'}</button>
          ${hasHostAbort ? '' : `<button type="button" id="ds-abort-btn" class="btn" style="padding:4px 10px; font-size:12px;">✕ EXIT [ESC]</button>`}
        </div>
      </div>
      <div class="modal-body" style="padding:10px; align-items:center; gap:6px; background:#0a0f1a;">
        <canvas id="ds-canvas" class="minigame-canvas" width="${CW}" height="${CH}" style="aspect-ratio:${CW} / ${CH}; max-height:58vh;"></canvas>
        <div id="ds-end-bar" style="display:none; width:100%; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; padding:8px 14px; border-radius:10px; background:rgba(15,23,42,0.95); border:2.5px solid #22c55e;"></div>
        <div id="ds-kb-hint" style="font-size:12px; color:#bbf7d0;"></div>
      </div>
    `;
    const canvas = container.querySelector('#ds-canvas');
    const ctx = canvas.getContext('2d');
    const elStatus = container.querySelector('#ds-status');

    const tileBlocked = (c, r) => c < 0 || r < 0 || c >= COLS || r >= ROWS || grid[r][c] !== 0;

    function placeBomb(pl) {
      if (pl.hp <= 0) return;
      const active = bombs.filter((b) => b.owner === pl.id).length;
      if (active >= pl.maxBombs) return;
      const c = Math.floor(pl.x / TILE);
      const r = Math.floor(pl.y / TILE);
      if (bombs.some((b) => b.c === c && b.r === r)) return;
      bombs.push({ owner: pl.id, c, r, fuse: 2.1, range: pl.range });
      sound?.click?.();
    }

    function explode(b) {
      sound?.shot?.();
      const cells = [{ c: b.c, r: b.r }];
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        for (let step = 1; step <= b.range; step++) {
          const nc = b.c + dc * step;
          const nr = b.r + dr * step;
          if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS || grid[nr][nc] === 1) break;
          cells.push({ c: nc, r: nr });
          if (grid[nr][nc] === 2) {
            grid[nr][nc] = 0;
            if (Math.random() < 0.36) {
              const pKinds = ['bomb', 'flame', 'speed', 'freeze', 'shield'];
              powerups.push({ c: nc, r: nr, kind: pKinds[Math.floor(Math.random() * pKinds.length)] });
            }
            break;
          }
        }
      }
      for (const cell of cells) {
        flames.push({ c: cell.c, r: cell.r, life: 0.45 });
      }
      // Chain-detonate other bombs
      for (const other of bombs) {
        if (other !== b && other.fuse > 0.05 && cells.some((cl) => cl.c === other.c && cl.r === other.r)) {
          other.fuse = 0.04;
        }
      }
    }

    const elEndBar = container.querySelector('#ds-end-bar');

    function completeOnce(override = null) {
      if (exitDispatched || destroyed) return;
      exitDispatched = true;
      const p = override || finishPayload || { won: false, summary: 'MS-DOS Dstroy abgebrochen.' };
      cleanup();
      onFinish(p);
    }

    function finish(won, msg) {
      if (finished) return;
      finished = true;
      finishPayload = { won, summary: msg };
      won ? sound?.loveFanfare?.() : sound?.bump?.();
      if (elEndBar) {
        elEndBar.style.display = 'flex';
        elEndBar.style.borderColor = won ? '#22c55e' : '#ef4444';
        elEndBar.innerHTML = `
          <span style="font-size:14.5px; font-weight:800; color:${won ? '#4ade80' : '#fca5a5'};">${msg}</span>
          <button type="button" id="ds-exit-btn" data-plf-finish-exit="1" class="btn btn-emerald kb-focus" style="padding:8px 22px; font-size:15px; font-weight:900;">🚪 EXIT / Weiter [ENTER]</button>
        `;
        const exitBtn = elEndBar.querySelector('#ds-exit-btn');
        exitBtn?.addEventListener('click', () => completeOnce());
        exitBtn?.focus();
      }
      if (endTimerId) clearTimeout(endTimerId);
      endTimerId = window.setTimeout(() => completeOnce(), 2200);
    }

    function toggleMode() {
      if (finished) return;
      twoPlayer = !twoPlayer;
      if (twoPlayer) {
        if (!players[1]) {
          grid[ROWS - 2][COLS - 2] = 0;
          grid[ROWS - 2][COLS - 3] = 0;
          grid[ROWS - 3][COLS - 2] = 0;
          players.push({ id: 2, name: 'Mausi', x: (COLS - 1.5) * TILE, y: (ROWS - 1.5) * TILE, color: '#ec4899', hp: 3, maxBombs: 1, range: 2, speed: 155, shield: 0, invuln: 1.5 });
        }
      } else {
        players.length = 1;
        if (players[0].hp <= 0) {
          finish(false, 'Im MS-DOS Dstroy-Labyrinth erwischt!');
        } else if (monsters.every((m) => !m.alive)) {
          finish(true, 'Alle MS-DOS Dstroy-Monster weggesprengt!');
        }
      }
      const modeBtn = container.querySelector('#ds-mode-btn');
      if (modeBtn) modeBtn.textContent = `👥 ${twoPlayer ? '2P Duell' : '1P Monster-Jagd'}`;
    }

    const elKbHint = container.querySelector('#ds-kb-hint');
    const syncDsLabels = () => {
      const kb = getGameBindings('dstroy');
      if (elKbHint) {
        elKbHint.textContent = `P1: ${formatKeyLabel(kb.p1.up)}${formatKeyLabel(kb.p1.left)}${formatKeyLabel(kb.p1.down)}${formatKeyLabel(kb.p1.right)} + ${formatKeyLabel(kb.p1.bomb)} · P2: ${formatKeyLabel(kb.p2.up)}${formatKeyLabel(kb.p2.left)}${formatKeyLabel(kb.p2.down)}${formatKeyLabel(kb.p2.right)} + ${formatKeyLabel(kb.p2.bomb)} · [M]: Modus`;
      }
    };
    syncDsLabels();

    const onKeyDown = (e) => {
      if (isRebindingOpen()) return;
      const k = normalizeKey(e);
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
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
        completeOnce();
        return;
      }
      keys.add(k);
      const kb = getGameBindings('dstroy');
      if (k === kb.p1.bomb) placeBomb(players[0]);
      else if (k === kb.p2.bomb && players[1]) placeBomb(players[1]);
      else if (k === 'm') toggleMode();
    };
    const onKeyUp = (e) => keys.delete(normalizeKey(e));
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    container.querySelector('#ds-keys-btn')?.addEventListener('click', () => {
      keys.clear();
      openKeybindingsModal('dstroy', syncDsLabels);
    });
    container.querySelector('#ds-mode-btn')?.addEventListener('click', toggleMode);
    container.querySelector('#ds-abort-btn')?.addEventListener('click', () => completeOnce());

    function movePlayer(pl, dt, dx, dy) {
      if (pl.hp <= 0) return;
      const nx = pl.x + dx * pl.speed * dt;
      const ny = pl.y + dy * pl.speed * dt;
      const r = 13;
      if (!tileBlocked(Math.floor((nx - r) / TILE), Math.floor((pl.y - r) / TILE)) &&
          !tileBlocked(Math.floor((nx + r) / TILE), Math.floor((pl.y + r) / TILE))) {
        pl.x = nx;
      }
      if (!tileBlocked(Math.floor((pl.x - r) / TILE), Math.floor((ny - r) / TILE)) &&
          !tileBlocked(Math.floor((pl.x + r) / TILE), Math.floor((ny + r) / TILE))) {
        pl.y = ny;
      }
      // Power-ups
      const pc = Math.floor(pl.x / TILE);
      const pr = Math.floor(pl.y / TILE);
      for (let i = powerups.length - 1; i >= 0; i--) {
        const pu = powerups[i];
        if (pu.c === pc && pu.r === pr) {
          if (pu.kind === 'bomb') pl.maxBombs++;
          else if (pu.kind === 'flame') pl.range++;
          else if (pu.kind === 'speed') pl.speed = Math.min(250, pl.speed + 26);
          else if (pu.kind === 'freeze') freezeTimer = 5.0;
          else if (pu.kind === 'shield') pl.shield = 6.0;
          sound?.shinySparkle?.();
          powerups.splice(i, 1);
        }
      }
    }

    function hurtPlayer(pl) {
      if (pl.invuln > 0 || pl.shield > 0 || pl.hp <= 0) return;
      pl.hp--;
      pl.invuln = 1.6;
      sound?.bump?.();
      if (!twoPlayer) {
        if (players[0].hp <= 0) {
          finish(false, 'Im MS-DOS Dstroy-Labyrinth erwischt!');
        }
      } else {
        const aliveP = players.filter((x) => x.hp > 0);
        if (aliveP.length <= 1) {
          const w = aliveP[0];
          finish(Boolean(w && w.id === 1), w ? `${w.name} gewinnt das Dstroy-Duell!` : 'Unentschieden im Dstroy-Labyrinth!');
        }
      }
    }

    function loop(now) {
      if (destroyed) return;
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;

      if (!finished) {
        if (freezeTimer > 0) freezeTimer -= dt;
        players.forEach((pl) => {
          if (pl.invuln > 0) pl.invuln -= dt;
          if (pl.shield > 0) pl.shield -= dt;
        });

        const kb = getGameBindings('dstroy');
        const dx1 = (keys.has(kb.p1.right) || (!twoPlayer && keys.has('arrowright')) ? 1 : 0) - (keys.has(kb.p1.left) || (!twoPlayer && keys.has('arrowleft')) ? 1 : 0);
        const dy1 = (keys.has(kb.p1.down) || (!twoPlayer && keys.has('arrowdown')) ? 1 : 0) - (keys.has(kb.p1.up) || (!twoPlayer && keys.has('arrowup')) ? 1 : 0);
        movePlayer(players[0], dt, dx1, dy1);

        if (players[1]) {
          const dx2 = (keys.has(kb.p2.right) ? 1 : 0) - (keys.has(kb.p2.left) ? 1 : 0);
          const dy2 = (keys.has(kb.p2.down) ? 1 : 0) - (keys.has(kb.p2.up) ? 1 : 0);
          movePlayer(players[1], dt, dx2, dy2);
        }

        // Bombs
        for (let i = bombs.length - 1; i >= 0; i--) {
          bombs[i].fuse -= dt;
          if (bombs[i].fuse <= 0) {
            const b = bombs.splice(i, 1)[0];
            explode(b);
          }
        }
        // Flames
        flames.forEach((fl) => (fl.life -= dt));
        flames = flames.filter((fl) => fl.life > 0);

        for (const fl of flames) {
          for (const pl of players) {
            if (Math.floor(pl.x / TILE) === fl.c && Math.floor(pl.y / TILE) === fl.r) hurtPlayer(pl);
          }
          for (const m of monsters) {
            if (m.alive && Math.floor(m.x / TILE) === fl.c && Math.floor(m.y / TILE) === fl.r) {
              m.alive = false;
              sound?.cashRegister?.();
            }
          }
        }

        // Monsters
        if (freezeTimer <= 0) {
          for (const m of monsters) {
            if (!m.alive) continue;
            const nx = m.x + m.vx * dt;
            const ny = m.y + m.vy * dt;
            if (tileBlocked(Math.floor(nx / TILE), Math.floor(ny / TILE)) || Math.random() < 0.008) {
              const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dc, dr]) => !tileBlocked(Math.floor(m.x / TILE) + dc, Math.floor(m.y / TILE) + dr));
              if (dirs.length > 0) {
                const d = dirs[Math.floor(Math.random() * dirs.length)];
                m.vx = d[0] * 68;
                m.vy = d[1] * 68;
              }
            } else {
              m.x = nx;
              m.y = ny;
            }
            for (const pl of players) {
              if (Math.hypot(pl.x - m.x, pl.y - m.y) < 26) hurtPlayer(pl);
            }
          }
        }

        const aliveM = monsters.filter((m) => m.alive).length;
        const p2Txt = twoPlayer && players[1] ? ` · P2: ${'🩷'.repeat(Math.max(0, players[1].hp))}` : '';
        elStatus.textContent = `Monster: ${aliveM}${freezeTimer > 0 ? ' (❄️ FROST)' : ''} · P1: ${'❤️'.repeat(Math.max(0, players[0].hp))}${p2Txt}`;
        if (aliveM === 0 && !twoPlayer) {
          finish(true, 'Alle MS-DOS Dstroy-Monster weggesprengt!');
        } else if (aliveM === 0 && twoPlayer) {
          const aliveP = players.filter((x) => x.hp > 0);
          if (aliveP.length <= 1) {
            const w = aliveP[0];
            finish(Boolean(w && w.id === 1), w ? `${w.name} gewinnt das Dstroy-Duell!` : 'Alle Monster weggesprengt!');
          }
        }
      }

      // ===== RENDER (Rich Retro Pop-Art MS-DOS 1995) =====
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const x = c * TILE;
          const y = r * TILE;
          ctx.fillStyle = (r + c) % 2 === 0 ? '#166534' : '#14532d';
          ctx.fillRect(x, y, TILE, TILE);
          // Subtle grass tufts
          ctx.fillStyle = 'rgba(134,239,172,0.16)';
          ctx.fillRect(x + 8, y + 14, 3, 6);
          ctx.fillRect(x + 30, y + 32, 3, 5);
          if (grid[r][c] === 1) {
            // Beveled cobblestone masonry block
            ctx.fillStyle = '#334155';
            ctx.fillRect(x, y, TILE, TILE);
            ctx.fillStyle = '#64748b';
            ctx.fillRect(x + 2, y + 2, TILE - 4, 20);
            ctx.fillRect(x + 2, y + 25, 21, 20);
            ctx.fillRect(x + 26, y + 25, 20, 20);
            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(x + 4, y + 4, TILE - 8, 5);
            ctx.fillRect(x + 4, y + 27, 17, 4);
            ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2;
            ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
          } else if (grid[r][c] === 2) {
            // Nailed wooden crate with diagonal cross-brace
            ctx.fillStyle = '#92400e';
            ctx.beginPath(); ctx.roundRect(x + 3, y + 3, TILE - 6, TILE - 6, 5); ctx.fill();
            ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2.4; ctx.stroke();
            ctx.fillStyle = '#d97706';
            ctx.fillRect(x + 7, y + 7, TILE - 14, TILE - 14);
            ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(x + 7, y + 7); ctx.lineTo(x + TILE - 7, y + TILE - 7);
            ctx.moveTo(x + TILE - 7, y + 7); ctx.lineTo(x + 7, y + TILE - 7);
            ctx.stroke();
            ctx.fillStyle = '#fde68a';
            for (const [rx, ry] of [[8,8],[TILE-8,8],[8,TILE-8],[TILE-8,TILE-8]]) {
              ctx.beginPath(); ctx.arc(x + rx, y + ry, 1.6, 0, Math.PI * 2); ctx.fill();
            }
          }
        }
      }

      // Power-ups (glowing badges)
      const pEmoji = { bomb: '💣', flame: '🔥', speed: '👟', freeze: '❄️', shield: '🛡️' };
      ctx.font = '22px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const pu of powerups) {
        const px = pu.c * TILE + TILE / 2;
        const py = pu.r * TILE + TILE / 2;
        ctx.fillStyle = 'rgba(250,204,21,0.28)';
        ctx.beginPath(); ctx.arc(px, py, 20 + Math.sin(now / 150) * 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(px, py, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillText(pEmoji[pu.kind], px, py + 1);
      }

      // Glossy bombs with sparking fuse
      for (const b of bombs) {
        const pulse = 1 + Math.sin(now / 70) * 0.12;
        const bx = b.c * TILE + TILE / 2;
        const by = b.r * TILE + TILE / 2;
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.beginPath(); ctx.ellipse(bx, by + 13, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
        const bg = ctx.createRadialGradient(bx - 5, by - 5, 2, bx, by, 16);
        bg.addColorStop(0, '#64748b'); bg.addColorStop(0.5, '#0f172a'); bg.addColorStop(1, '#020617');
        ctx.fillStyle = bg; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(bx, by, 14.5 * pulse, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = b.fuse < 0.7 ? '#ef4444' : '#fde047';
        ctx.beginPath(); ctx.arc(bx + 7, by - 14, 5 + Math.random() * 2, 0, Math.PI * 2); ctx.fill();
      }

      // Layered glowing cross-flames
      for (const fl of flames) {
        ctx.fillStyle = 'rgba(239,68,68,0.85)';
        ctx.beginPath(); ctx.roundRect(fl.c * TILE + 2, fl.r * TILE + 2, TILE - 4, TILE - 4, 10); ctx.fill();
        ctx.fillStyle = 'rgba(249,115,22,0.95)';
        ctx.beginPath(); ctx.roundRect(fl.c * TILE + 7, fl.r * TILE + 7, TILE - 14, TILE - 14, 8); ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.roundRect(fl.c * TILE + 14, fl.r * TILE + 14, TILE - 28, TILE - 28, 6); ctx.fill();
      }

      // Expressive detailed Monsters
      for (const m of monsters) {
        if (!m.alive) continue;
        const bob = Math.sin(now / 140 + m.x) * 2.5;
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath(); ctx.ellipse(m.x, m.y + 13, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = freezeTimer > 0 ? '#38bdf8' : m.kind === 'slime' ? '#84cc16' : '#ef4444';
        ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(m.x, m.y + bob, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(m.x - 5, m.y + bob - 4, 4, 0, Math.PI * 2); ctx.arc(m.x + 5, m.y + bob - 4, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#090d16';
        ctx.beginPath(); ctx.arc(m.x - 5, m.y + bob - 3, 2, 0, Math.PI * 2); ctx.arc(m.x + 5, m.y + bob - 3, 2, 0, Math.PI * 2); ctx.fill();
      }

      // Detailed Dstroy helmet heroes
      for (const pl of players) {
        if (pl.hp <= 0) continue;
        if (pl.invuln > 0 && Math.floor(now / 90) % 2 === 0) continue;
        ctx.fillStyle = 'rgba(0,0,0,0.38)';
        ctx.beginPath(); ctx.ellipse(pl.x, pl.y + 14, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = pl.color;
        ctx.strokeStyle = '#090d16'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(pl.x, pl.y, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath(); ctx.roundRect(pl.x - 9, pl.y - 5, 18, 10, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#090d16';
        ctx.fillRect(pl.x - 5, pl.y - 2, 3, 4);
        ctx.fillRect(pl.x + 2, pl.y - 2, 3, 4);
        if (pl.shield > 0) {
          ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(pl.x, pl.y, 21, 0, Math.PI * 2); ctx.stroke();
        }
      }

      if (finished) {
        const won = players.some((x) => x.hp > 0);
        ctx.fillStyle = 'rgba(15,23,42,0.88)';
        ctx.fillRect(140, 200, CW - 280, 120);
        ctx.strokeStyle = won ? '#22c55e' : '#ef4444';
        ctx.lineWidth = 4;
        ctx.strokeRect(140, 200, CW - 280, 120);
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 30px Bangers, Impact, sans-serif';
        ctx.fillText(won ? '🏆 LABYRINTH GESPRENGT!' : '💥 ERWISCHT!', CW / 2, 266);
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

    window.__PLF_DSTROY_STATE__ = () => ({
      finished,
      twoPlayer,
      playerCount: players.length,
      hasExitBtn: Boolean(container.querySelector('#ds-exit-btn')),
      forceFinish: (w = true) => finish(w, 'Test-Ende'),
    });

    return cleanup;
  }

  return () => {
    destroyed = true;
    closeBrief?.();
    innerCleanup?.();
  };
}
