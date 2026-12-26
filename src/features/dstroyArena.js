// Project Love Fighter v1.4 – MS-DOS DSTROY (1995) Retro Hedge & Stone Bomb-Maze Arena
// Replaces the planned SmackDown vs. Raw entry at McFit / Park-Arena

import { getGameBindings, normalizeKey, formatKeyLabel, openKeybindingsModal, isRebindingOpen } from './keybindings.js';
import { mountComicStageShell } from '../ui/comicStageShell.js';
import { mountReadyOverlay } from '../ui/readyOverlay.js';
import { showCenteredResultOverlay } from '../ui/centeredResultOverlay.js';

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
      title: '💣 SPIND-CHAOS IM MCFIT: SPRENG DEN WEG ZU DEINEM SCHATZ FREI!',
      subtitle: twoPlayer ? '2P Couch-Duell!' : '1P vs. Spind-Rivale Benni (KI-Bomber) & Monster!',
      icon: '💣',
      goal: 'Sprenge Büsche &amp; Holzkisten, sammle <strong>Power-Ups</strong> (💣 Extra-Bombe, 🔥 Mega-Flamme, 👟 Speed, ❄️ Monster-Freeze, 🛡️ Schild) und besiege <strong>Spind-Rivale Benni (KI)</strong> sowie alle Monster!',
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
    let finishPayload = null;
    let resultOverlay = null;
    let cleanedUp = false;
    let rafId = 0;
    let lastT = performance.now();
    let freezeTimer = 0;
    let keys = new Set();
    let bombs = [];
    let flames = [];
    let powerups = [];
    let readyOverlay = null;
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

    function clearCorner(r0, c0) {
      grid[r0][c0] = 0;
      if (r0 - 1 >= 0 && grid[r0 - 1][c0] === 2) grid[r0 - 1][c0] = 0;
      if (c0 - 1 >= 0 && grid[r0][c0 - 1] === 2) grid[r0][c0 - 1] = 0;
    }

    function createAiBomber() {
      clearCorner(ROWS - 2, COLS - 2);
      return {
        id: 'ai',
        name: 'Spind-Rivale Benni (KI)',
        x: (COLS - 1.5) * TILE,
        y: (ROWS - 1.5) * TILE,
        color: '#06b6d4',
        accent: '#fb7185',
        hp: 3,
        maxBombs: 1,
        range: 2,
        speed: 138,
        shield: 0,
        invuln: 1.4,
        bombCooldown: 0.9,
        thinkTimer: 0,
        targetDir: null,
      };
    }

    const players = [
      { id: 1, name: 'Prollo', x: 1.5 * TILE, y: 1.5 * TILE, color: '#f59e0b', hp: 3, maxBombs: 1, range: 2, speed: 155, shield: 0, invuln: 1.2 },
    ];
    let aiBomber = null;
    if (twoPlayer) {
      players.push({ id: 2, name: 'Mausi', x: (COLS - 1.5) * TILE, y: (ROWS - 1.5) * TILE, color: '#ec4899', hp: 3, maxBombs: 1, range: 2, speed: 155, shield: 0, invuln: 1.2 });
    } else {
      aiBomber = createAiBomber();
    }

    // Spawn classic MS-DOS monsters (slimes & bugs)
    const monsters = [
      { x: 12.5 * TILE, y: 1.5 * TILE, vx: 68, vy: 0, kind: 'slime', alive: true },
      { x: 1.5 * TILE, y: 8.5 * TILE, vx: 0, vy: -64, kind: 'bug', alive: true },
      { x: 7.5 * TILE, y: 5.5 * TILE, vx: 72, vy: 0, kind: 'slime', alive: true },
      { x: 11.5 * TILE, y: 7.5 * TILE, vx: -62, vy: 0, kind: 'bug', alive: true },
    ];

    const getBadges = () => {
      const aliveMons = monsters.filter((m) => m.alive).length;
      const list = [
        { icon: '👾', label: `Monster: ${aliveMons}`, tone: aliveMons === 0 ? 'emerald' : 'amber' },
        { icon: '❤️', label: `P1: ${Math.max(0, players[0]?.hp ?? 0)}`, tone: 'emerald' },
      ];
      if (players[1]) {
        list.push({ icon: '💗', label: `P2: ${Math.max(0, players[1].hp)}`, tone: 'coral' });
      } else if (aiBomber) {
        list.push({ icon: '🤖', label: `Benni: ${Math.max(0, aiBomber.hp)}`, tone: aiBomber.hp <= 0 ? 'emerald' : 'ocean' });
      }
      if (freezeTimer > 0) list.push({ icon: '❄️', label: `${Math.ceil(freezeTimer)}s`, tone: 'ocean' });
      return list;
    };

    container.innerHTML = '';
    const shell = mountComicStageShell(container, {
      title: '💣 SPIND-CHAOS IM MCFIT',
      subtitle: 'Spreng Büsche & Kisten frei · Besiege Spind-Rivale Benni & alle Monster!',
      badges: getBadges(),
      controlsHint: `P1: ${formatKeyLabel(kbInit.p1.up)}${formatKeyLabel(kbInit.p1.left)}${formatKeyLabel(kbInit.p1.down)}${formatKeyLabel(kbInit.p1.right)} + ${formatKeyLabel(kbInit.p1.bomb)} · [M]: Modus`,
      accent: '#22c55e',
      hasHostAbort,
      onAbort: () => completeOnce(),
    });

    const headerRight = shell.headerEl.querySelector('.comic-shell-header-right');
    const abortBtn = shell.headerEl.querySelector('[data-plf-abort="1"]');
    if (!hasHostAbort && abortBtn) abortBtn.id = 'ds-abort-btn';

    const keysBtn = document.createElement('button');
    keysBtn.type = 'button';
    keysBtn.id = 'ds-keys-btn';
    keysBtn.className = 'btn';
    keysBtn.style.cssText = 'padding:5px 10px; font-size:12px; font-weight:800; border:2.5px solid #090d16; box-shadow:2px 2px 0 #090d16; border-radius:9px; background:#1e293b; color:#f8fafc; cursor:pointer;';
    keysBtn.textContent = '⌨️ Steuerung';

    const modeBtn = document.createElement('button');
    modeBtn.type = 'button';
    modeBtn.id = 'ds-mode-btn';
    modeBtn.className = 'btn';
    modeBtn.style.cssText = 'padding:5px 10px; font-size:12px; font-weight:800; border:2.5px solid #090d16; box-shadow:2px 2px 0 #090d16; border-radius:9px; background:#1e293b; color:#f8fafc; cursor:pointer;';
    modeBtn.textContent = twoPlayer ? '👥 2P Duell' : '🤖 1P vs. KI-Bomber';

    if (headerRight) {
      if (abortBtn) {
        headerRight.insertBefore(keysBtn, abortBtn);
        headerRight.insertBefore(modeBtn, abortBtn);
      } else {
        headerRight.appendChild(keysBtn);
        headerRight.appendChild(modeBtn);
      }
    }

    const hintDom = shell.bodyEl.querySelector('.comic-shell-hint');
    if (hintDom) hintDom.id = 'ds-kb-hint';

    shell.stageEl.style.cssText = 'padding:10px; align-items:center; gap:6px; background:#0a0f1a; display:flex; flex-direction:column;';
    shell.stageEl.innerHTML = `
      <span style="font-size:12px; font-weight:800; color:#bbf7d0;" id="ds-status">Monster: ${monsters.length} · P1: ❤️❤️❤️${aiBomber ? ' · Benni (KI): ❤️❤️❤️' : ''}</span>
      <div id="ds-stage" style="position:relative; width:100%; display:flex; justify-content:center;">
        <canvas id="ds-canvas" class="minigame-canvas" width="${CW}" height="${CH}" style="aspect-ratio:${CW} / ${CH}; max-height:58vh; border-radius:10px;"></canvas>
      </div>
    `;
    const stageEl = shell.stageEl.querySelector('#ds-stage');
    const canvas = shell.stageEl.querySelector('#ds-canvas');
    const ctx = canvas.getContext('2d');
    const elStatus = shell.stageEl.querySelector('#ds-status');

    let lastBadgeKey = '';
    const syncDstroyBadges = () => {
      const aliveMons = monsters.filter((m) => m.alive).length;
      const key = `${aliveMons}:${players[0]?.hp ?? 0}:${players[1]?.hp ?? -1}:${aiBomber?.hp ?? -1}:${Math.ceil(freezeTimer)}:${twoPlayer ? 1 : 0}`;
      if (key !== lastBadgeKey) {
        lastBadgeKey = key;
        shell.setBadges(getBadges());
      }
    };

    readyOverlay = mountReadyOverlay(stageEl, {
      title: 'Spind-Chaos im McFit',
      badge: '1P vs. KI-BOMBER [M]',
      playerColor: '#fbbf24',
      playerLabel: 'DU BIST P1 (Oben links)',
      accentColor: '#fbbf24',
      controls: [
        `P1: ${formatKeyLabel(kbInit.p1.up)}${formatKeyLabel(kbInit.p1.left)}${formatKeyLabel(kbInit.p1.down)}${formatKeyLabel(kbInit.p1.right)} + ${formatKeyLabel(kbInit.p1.bomb)} Bombe`,
        twoPlayer ? `P2: ${formatKeyLabel(kbInit.p2.up)}${formatKeyLabel(kbInit.p2.left)}${formatKeyLabel(kbInit.p2.down)}${formatKeyLabel(kbInit.p2.right)} + ${formatKeyLabel(kbInit.p2.bomb)}` : 'KI-Bomber Benni startet unten rechts',
        '[M] 1P vs. KI / 2P Duell wechseln',
      ],
      onStart: () => {
        lastT = performance.now();
      },
    });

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
      readyOverlay?.destroy();
      finishPayload = { won, summary: msg };
      won ? sound?.loveFanfare?.() : sound?.bump?.();
      resultOverlay = showCenteredResultOverlay(stageEl, {
        won,
        stampText: won ? 'SIEG!' : 'NIEDERLAGE',
        summaryHtml: msg,
        exitBtnId: 'ds-exit-btn',
        onExit: () => completeOnce(),
      });
    }

    function toggleMode() {
      if (finished) return;
      twoPlayer = !twoPlayer;
      if (twoPlayer) {
        aiBomber = null;
        if (!players[1]) {
          clearCorner(ROWS - 2, COLS - 2);
          players.push({ id: 2, name: 'Mausi', x: (COLS - 1.5) * TILE, y: (ROWS - 1.5) * TILE, color: '#ec4899', hp: 3, maxBombs: 1, range: 2, speed: 155, shield: 0, invuln: 1.5 });
        }
      } else {
        players.length = 1;
        aiBomber = createAiBomber();
        if (players[0].hp <= 0) {
          finish(false, 'Im McFit-Spind-Chaos erwischt!');
        }
      }
      const modeBtn = container.querySelector('#ds-mode-btn');
      if (modeBtn) modeBtn.textContent = twoPlayer ? '👥 2P Duell' : '🤖 1P vs. KI-Bomber';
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
      if (readyOverlay?.isWaiting()) return;
      keys.add(k);
      const kb = getGameBindings('dstroy');
      if (k === kb.p1.bomb) placeBomb(players[0]);
      else if (k === kb.p2.bomb && players[1]) placeBomb(players[1]);
      else if (k === 'm') toggleMode();
    };
    const onKeyUp = (e) => keys.delete(normalizeKey(e));
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    keysBtn.addEventListener('click', () => {
      keys.clear();
      openKeybindingsModal('dstroy', syncDsLabels);
    });
    modeBtn.addEventListener('click', toggleMode);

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
          finish(false, 'Im McFit-Spind-Chaos erwischt!');
        }
      } else {
        const aliveP = players.filter((x) => x.hp > 0);
        if (aliveP.length <= 1) {
          const w = aliveP[0];
          finish(Boolean(w && w.id === 1), w ? `${w.name} gewinnt das Dstroy-Duell!` : 'Unentschieden im Dstroy-Labyrinth!');
        }
      }
    }

    function hurtAiBomber() {
      if (!aiBomber || aiBomber.invuln > 0 || aiBomber.shield > 0 || aiBomber.hp <= 0) return;
      aiBomber.hp--;
      aiBomber.invuln = 1.6;
      sound?.bump?.();
    }

    function addBombDanger(dangerSet, bc, br, range) {
      dangerSet.add(`${bc},${br}`);
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        for (let step = 1; step <= range; step++) {
          const nc = bc + dc * step;
          const nr = br + dr * step;
          if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS || grid[nr][nc] === 1) break;
          dangerSet.add(`${nc},${nr}`);
          if (grid[nr][nc] === 2) break;
        }
      }
    }

    function buildDangerSet(extraBomb = null) {
      const danger = new Set();
      for (const fl of flames) danger.add(`${fl.c},${fl.r}`);
      for (const b of bombs) addBombDanger(danger, b.c, b.r, b.range);
      if (extraBomb) addBombDanger(danger, extraBomb.c, extraBomb.r, extraBomb.range);
      return danger;
    }

    function isAiWalkable(c, r, curC, curR) {
      if (tileBlocked(c, r)) return false;
      if (c === curC && r === curR) return true;
      return !bombs.some((b) => b.c === c && b.r === r);
    }

    function bfsFirstStep(startC, startR, goalFn, dangerAvoidSet = null, maxDepth = 9) {
      const q = [{ c: startC, r: startR, first: null, d: 0 }];
      const seen = new Set([`${startC},${startR}`]);
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      while (q.length > 0) {
        const cur = q.shift();
        if (cur.d > 0 && goalFn(cur.c, cur.r)) return cur.first;
        if (cur.d >= maxDepth) continue;
        for (const [dc, dr] of dirs) {
          const nc = cur.c + dc;
          const nr = cur.r + dr;
          const key = `${nc},${nr}`;
          if (seen.has(key)) continue;
          if (!isAiWalkable(nc, nr, startC, startR)) continue;
          if (dangerAvoidSet && dangerAvoidSet.has(key)) continue;
          seen.add(key);
          q.push({ c: nc, r: nr, first: cur.first || [dc, dr], d: cur.d + 1 });
        }
      }
      return null;
    }

    function canAiEscapeBomb(bc, br, range) {
      const futureDanger = buildDangerSet({ c: bc, r: br, range });
      return Boolean(bfsFirstStep(bc, br, (c, r) => !futureDanger.has(`${c},${r}`), null, 6));
    }

    function hasClearBlastLine(c1, r1, c2, r2, range) {
      if (c1 === c2 && Math.abs(r1 - r2) <= range) {
        const dr = Math.sign(r2 - r1);
        for (let r = r1 + dr; r !== r2; r += dr) if (tileBlocked(c1, r)) return false;
        return true;
      }
      if (r1 === r2 && Math.abs(c1 - c2) <= range) {
        const dc = Math.sign(c2 - c1);
        for (let c = c1 + dc; c !== c2; c += dc) if (tileBlocked(c, r1)) return false;
        return true;
      }
      return false;
    }

    function updateAiBomber(dt) {
      if (!aiBomber || aiBomber.hp <= 0) return;
      if (aiBomber.invuln > 0) aiBomber.invuln -= dt;
      if (aiBomber.shield > 0) aiBomber.shield -= dt;
      if (aiBomber.bombCooldown > 0) aiBomber.bombCooldown -= dt;

      const curC = Math.floor(aiBomber.x / TILE);
      const curR = Math.floor(aiBomber.y / TILE);
      const danger = buildDangerSet();
      const inDanger = danger.has(`${curC},${curR}`);
      const onBomb = bombs.some((b) => b.c === curC && b.r === curR);

      aiBomber.thinkTimer -= dt;
      if (aiBomber.thinkTimer <= 0 || inDanger || onBomb) {
        aiBomber.thinkTimer = inDanger ? 0.08 : 0.16;

        // 1. Escape active bomb blast lines / flames immediately
        if (inDanger || onBomb) {
          aiBomber.targetDir = bfsFirstStep(curC, curR, (c, r) => !danger.has(`${c},${r}`), null, 7) || aiBomber.targetDir;
        } else {
          // 2. Drop a bomb if threatening crate / player / monster AND escape exists
          const adjCrate = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => {
            const nc = curC + dc;
            const nr = curR + dr;
            return nc >= 0 && nr >= 0 && nc < COLS && nr < ROWS && grid[nr][nc] === 2;
          });
          const p1C = Math.floor(players[0].x / TILE);
          const p1R = Math.floor(players[0].y / TILE);
          const hitsPlayer = players[0].hp > 0 && hasClearBlastLine(curC, curR, p1C, p1R, aiBomber.range);
          const hitsMonster = monsters.some((m) => m.alive && hasClearBlastLine(curC, curR, Math.floor(m.x / TILE), Math.floor(m.y / TILE), aiBomber.range));
          const activeOwnBombs = bombs.filter((b) => b.owner === aiBomber.id).length;

          if (
            aiBomber.bombCooldown <= 0 &&
            activeOwnBombs < aiBomber.maxBombs &&
            (hitsPlayer || hitsMonster || adjCrate) &&
            canAiEscapeBomb(curC, curR, aiBomber.range)
          ) {
            placeBomb(aiBomber);
            aiBomber.bombCooldown = 1.8;
            const nextDanger = buildDangerSet();
            aiBomber.targetDir = bfsFirstStep(curC, curR, (c, r) => !nextDanger.has(`${c},${r}`), null, 6);
          } else {
            // 3. Collect nearby safe power-up
            let step = null;
            if (powerups.length > 0) {
              step = bfsFirstStep(curC, curR, (c, r) => powerups.some((pu) => pu.c === c && pu.r === r), danger, 6);
            }
            // 4. Advance toward destructible crates, monsters, or P1
            if (!step) {
              step = bfsFirstStep(
                curC,
                curR,
                (c, r) =>
                  (Math.abs(c - p1C) + Math.abs(r - p1R) <= 2) ||
                  [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => {
                    const nc = c + dc;
                    const nr = r + dr;
                    return nc >= 0 && nr >= 0 && nc < COLS && nr < ROWS && grid[nr][nc] === 2;
                  }),
                danger,
                9
              );
            }
            if (!step) {
              step = bfsFirstStep(
                curC,
                curR,
                (c, r) => monsters.some((m) => m.alive && Math.abs(Math.floor(m.x / TILE) - c) + Math.abs(Math.floor(m.y / TILE) - r) <= 2),
                danger,
                9
              );
            }
            aiBomber.targetDir = step;
          }
        }
      }

      if (aiBomber.targetDir) {
        const [dc, dr] = aiBomber.targetDir;
        const centerX = (curC + 0.5) * TILE;
        const centerY = (curR + 0.5) * TILE;
        let dx = dc;
        let dy = dr;
        // Center onto corridor axis so AI turns cleanly without catching masonry corners
        if (dc !== 0 && Math.abs(aiBomber.y - centerY) > 4) dy = Math.sign(centerY - aiBomber.y) * 0.85;
        if (dr !== 0 && Math.abs(aiBomber.x - centerX) > 4) dx = Math.sign(centerX - aiBomber.x) * 0.85;
        movePlayer(aiBomber, dt, dx, dy);
      }
    }

    function loop(now) {
      if (destroyed) return;
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;

      if (!finished && !readyOverlay?.isWaiting()) {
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
        } else if (aiBomber) {
          updateAiBomber(dt);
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
          if (aiBomber && aiBomber.hp > 0 && Math.floor(aiBomber.x / TILE) === fl.c && Math.floor(aiBomber.y / TILE) === fl.r) {
            hurtAiBomber();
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
            if (aiBomber && aiBomber.hp > 0 && Math.hypot(aiBomber.x - m.x, aiBomber.y - m.y) < 26) {
              hurtAiBomber();
            }
          }
        }

        const aliveM = monsters.filter((m) => m.alive).length;
        const p2Txt = twoPlayer && players[1]
          ? ` · P2: ${'🩷'.repeat(Math.max(0, players[1].hp))}`
          : aiBomber
            ? ` · Benni (KI): ${aiBomber.hp > 0 ? '🩵'.repeat(aiBomber.hp) : 'K.O.'}`
            : '';
        if (elStatus) {
          elStatus.textContent = `Monster: ${aliveM}${freezeTimer > 0 ? ' (❄️ FROST)' : ''} · P1: ${'❤️'.repeat(Math.max(0, players[0].hp))}${p2Txt}`;
        }
        syncDstroyBadges();
        if (!twoPlayer && aliveM === 0 && (!aiBomber || aiBomber.hp <= 0)) {
          finish(true, 'Spind-Rivale Benni (KI) & alle Monster weggesprengt!');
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

      // Distinct cyan/coral Pop-Art sprite for Spind-Rivale Benni (KI-Bomber)
      if (aiBomber && aiBomber.hp > 0 && !(aiBomber.invuln > 0 && Math.floor(now / 90) % 2 === 0)) {
        const ax = aiBomber.x;
        const ay = aiBomber.y;
        const bob = Math.sin(now / 120) * 1.5;
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.beginPath(); ctx.ellipse(ax, ay + 14, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
        // Antenna tip glowing coral
        ctx.strokeStyle = '#090d16'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(ax, ay - 14 + bob); ctx.lineTo(ax, ay - 21 + bob); ctx.stroke();
        ctx.fillStyle = '#fb7185'; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(ax, ay - 22 + bob, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Cyan armored helmet body
        ctx.fillStyle = '#06b6d4'; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(ax, ay + bob, 15.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Coral headband stripe
        ctx.fillStyle = '#fb7185';
        ctx.fillRect(ax - 13, ay - 10 + bob, 26, 4.5);
        ctx.strokeRect(ax - 13, ay - 10 + bob, 26, 4.5);
        // Glowing visor plate
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.roundRect(ax - 10, ay - 4 + bob, 20, 9, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fb7185';
        ctx.fillRect(ax - 6, ay - 1 + bob, 4.5, 3);
        ctx.fillRect(ax + 1.5, ay - 1 + bob, 4.5, 3);
        // Tiny heart pips above rival
        ctx.fillStyle = '#22d3ee';
        for (let i = 0; i < aiBomber.hp; i++) {
          ctx.beginPath(); ctx.arc(ax - (aiBomber.hp - 1) * 4.5 + i * 9, ay - 30 + bob, 3, 0, Math.PI * 2); ctx.fill();
        }
        if (aiBomber.shield > 0) {
          ctx.strokeStyle = '#fb7185'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(ax, ay, 21, 0, Math.PI * 2); ctx.stroke();
        }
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

    window.__PLF_DSTROY_STATE__ = () => ({
      finished,
      twoPlayer,
      playerCount: players.length,
      hasAiBomber: Boolean(aiBomber),
      readyWaiting: Boolean(readyOverlay?.isWaiting()),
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
