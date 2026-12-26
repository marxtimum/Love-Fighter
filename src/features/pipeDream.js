// Project Love Fighter v1.5 – Retro Pop-Art „Loopz / Pipe Dream“ Minigame
// Placed at Christiane (Heidelberg: Espresso-Rohrpost) & Monika (Hunding: Tee- & Tupper-Rohrpost)

import { mountComicStageShell } from '../ui/comicStageShell.js';
import { mountReadyOverlay } from '../ui/readyOverlay.js';
import { showCenteredResultOverlay } from '../ui/centeredResultOverlay.js';

const COLS = 9;
const ROWS = 7;
const CELL = 64;
const GRID_X = 28;
const GRID_Y = 58;
const CW = 800;
const CH = 530;

// Connections bitmask: N=1, E=2, S=4, W=8
const PIPE_DIRS = {
  straight_h: 2 | 8,
  straight_v: 1 | 4,
  elbow_tr: 1 | 2,
  elbow_br: 4 | 2,
  elbow_bl: 4 | 8,
  elbow_tl: 1 | 8,
  cross: 1 | 2 | 4 | 8,
};
const PIPE_KEYS = Object.keys(PIPE_DIRS);
const OPP = { 1: 4, 4: 1, 2: 8, 8: 2 };
const DELTA = { 1: [0, -1], 2: [1, 0], 4: [0, 1], 8: [-1, 0] };

function randomPipe() {
  // Slightly favor elbows & straights; include cross for Loopz bonus!
  const bag = [
    'straight_h', 'straight_v',
    'straight_h', 'straight_v',
    'elbow_tr', 'elbow_br', 'elbow_bl', 'elbow_tl',
    'elbow_tr', 'elbow_br', 'elbow_bl', 'elbow_tl',
    'cross', 'cross',
  ];
  return bag[Math.floor(Math.random() * bag.length)];
}

export function launchPipeDream(container, options, deps, onFinish) {
  const { showBriefing, portraits, sound } = deps;
  const host = options?.host === 'monika' ? 'monika' : 'christiane';
  const isMonika = host === 'monika';
  const difficulty = Math.max(1, Math.min(3, options?.difficulty || 1));

  const theme = isMonika
    ? {
        title: '🫖 MONIKAS TUPPER- & TEE-ROHRPOST: KEIN TROPFEN DANEBEN!',
        subtitle: 'Hunding · Verbinde den Samowar mit der Thermoskanne!',
        goal: 'Verlege die <strong>Kupferrohre</strong> vom Start-Ventil links bis zur <strong>Ziel-Kanne rechts</strong>, bevor der dampfende Kräutertee ausläuft! Überquere <strong>Kreuzrohre (┼) zweimal</strong> für den <strong>+300 LOOPZ-BONUS</strong>!',
        liquidColor: '#10b981',
        liquidGlow: '#6ee7b7',
        liquidName: 'Kräutertee',
        accent: '#22c55e',
        bg1: '#064e3b',
        bg2: '#022c22',
        wallA: '#0f2f24',
        wallB: '#164030',
        portraitKey: 'monika',
        goalIcon: '🫖',
        goalLabel: 'KANNE',
      }
    : {
        title: '☕ RETTE CHRISTIANES ESPRESSO-LEITUNG VORM SONNTAGS-KAFFEE!',
        subtitle: 'Heidelberg · Verbinde die Siebträgermaschine mit der Goldtasse!',
        goal: 'Leite den heißen <strong>Gold-Espresso</strong> durch ein geschlossenes Kupferrohr-Netz vom Start-Ventil links bis zur <strong>Tasse rechts</strong>! Nutze <strong>Kreuzrohre (┼)</strong> für echte <strong>Loopz (+300 Bonus)</strong>!',
        liquidColor: '#f59e0b',
        liquidGlow: '#fde047',
        liquidName: 'Gold-Espresso',
        accent: '#f59e0b',
        bg1: '#451a03',
        bg2: '#1c1917',
        wallA: '#2b1d14',
        wallB: '#38251a',
        portraitKey: 'christiane',
        goalIcon: '☕',
        goalLabel: 'TASSE',
      };

  let destroyed = false;
  let innerCleanup = null;

  const closeBrief = showBriefing(
    container,
    {
      title: theme.title,
      subtitle: theme.subtitle,
      icon: theme.goalIcon,
      goal: theme.goal,
      controls: [
        '<strong>Maus-Klick:</strong> Nächstes Rohrstück aus der rechten Warteschlange ins Raster setzen (Überbauen unbenutzter Rohre kostet -25 Pkt.)',
        '<strong>WASD / Pfeiltasten + SPACE/ENTER:</strong> Cursor bewegen &amp; Rohr platzieren',
        '<strong>[F] / ⚡ Turbo-Fluss:</strong> Lässt die Flüssigkeit sofort schnell durchströmen!',
        '<strong>ESC:</strong> Spiel abbrechen',
      ],
      risk: `Du hast <strong>16 Sekunden Bauvorsprung</strong>, bevor das Ventil öffnet! Mindest-Ziel: <strong>8 verlegte Segmente</strong> oder direkte Verbindung zur ${theme.goalLabel}!`,
      accentColor: theme.accent,
    },
    () => {
      if (!destroyed) innerCleanup = startGame();
    }
  );

  function startGame() {
    let finished = false;
    let rafId = 0;
    let lastT = performance.now();
    let score = 0;
    let loopzCount = 0;
    let segmentsPassed = 0;
    let headStart = 16;
    let turbo = false;
    let leakMsg = '';
    let steamPuffs = [];
    let sparks = [];
    let cursorC = 2;
    let cursorR = 3;
    let justPlacedC = -1;
    let justPlacedR = -1;
    let justPlacedUntil = 0;
    let queueSlideAnim = 0;
    let readyOverlay = null;
    let resultOverlay = null;

    // Grid cells: { pipe: string|null, blocked: bool, visitedDirs: Set<number>, isStart?:bool, isGoal?:bool }
    const grid = Array.from({ length: ROWS }, () =>
      Array.from({ length: COLS }, () => ({ pipe: null, blocked: false, visited: 0, flowProg: 0, enterDir: 0, exitDir: 0, flowList: [] }))
    );

    const startR = 3;
    const startC = 0;
    const goalR = Math.max(1, Math.min(ROWS - 2, 1 + Math.floor(Math.random() * (ROWS - 2))));
    const goalC = COLS - 1;
    grid[startR][startC].isStart = true;
    grid[startR][startC].pipe = 'straight_h';
    grid[goalR][goalC].isGoal = true;
    grid[goalR][goalC].pipe = 'straight_h';

    // 2-3 vintage tile obstacles (never block start/goal or adjacent lane)
    const obsCount = difficulty >= 2 ? 3 : 2;
    let placedObs = 0;
    for (let tries = 0; tries < 60 && placedObs < obsCount; tries++) {
      const oc = 2 + Math.floor(Math.random() * (COLS - 4));
      const or = Math.floor(Math.random() * ROWS);
      if (grid[or][oc].blocked || grid[or][oc].isStart || grid[or][oc].isGoal) continue;
      if (or === startR && oc <= 2) continue;
      if (or === goalR && oc >= COLS - 3) continue;
      grid[or][oc].blocked = true;
      placedObs++;
    }

    // Queue of 5 upcoming pipes (index 0 is active)
    const queue = [randomPipe(), randomPipe(), randomPipe(), randomPipe(), randomPipe()];

    // Active liquid state
    let flowing = false;
    let flowC = startC;
    let flowR = startR;
    let flowFromDir = 8; // enters start from west
    let flowToDir = 2;   // exits start to east
    let flowProgress = 0; // 0..1 inside current tile
    const baseFlowSpeed = 0.24 + difficulty * 0.04;

    const hasHostAbort = Boolean(container.closest('.modal-card')?.querySelector('.minigame-abort-bar'));
    const getBadges = () => [
      flowing
        ? { icon: '💧', label: `Fluss: ${segmentsPassed} Segm.`, tone: segmentsPassed >= 8 ? 'emerald' : 'ocean' }
        : { icon: '⏱️', label: `Start: ${Math.max(0, Math.ceil(headStart))}s`, tone: 'amber' },
      { icon: '⭐', label: `${score} Pkt.`, tone: 'emerald' },
      { icon: '🔄', label: `Loopz: ${loopzCount}×`, tone: 'dark' },
    ];

    container.innerHTML = '';
    const shell = mountComicStageShell(container, {
      title: theme.title,
      subtitle: theme.subtitle,
      portraitUrl: portraits?.[theme.portraitKey] || '',
      badges: getBadges(),
      controlsHint: 'Klick oder WASD/Pfeile + SPACE: Rohr setzen · [F] Turbo-Fluss · Kreuzrohre (┼) = +300 Loopz-Bonus!',
      accent: theme.accent,
      hasHostAbort,
      onAbort: () => {
        finished = true;
        completeOnce({ won: segmentsPassed >= 8, score, segments: segmentsPassed, loopz: loopzCount, summary: 'Rohrpost abgebrochen.' });
      },
    });

    const headerRight = shell.headerEl.querySelector('.comic-shell-header-right');
    const abortBtn = shell.headerEl.querySelector('[data-plf-abort="1"]');
    if (!hasHostAbort && abortBtn) abortBtn.id = 'pd-quit-btn';

    const elTurbo = document.createElement('button');
    elTurbo.type = 'button';
    elTurbo.id = 'pd-turbo-btn';
    elTurbo.className = 'btn btn-amber';
    elTurbo.style.cssText = 'padding:5px 11px; font-size:12px; font-weight:800; border:2.5px solid #090d16; box-shadow:2px 2px 0 #090d16; border-radius:9px; cursor:pointer;';
    elTurbo.textContent = '⚡ Turbo [F]';
    if (headerRight) {
      if (abortBtn) headerRight.insertBefore(elTurbo, abortBtn);
      else headerRight.appendChild(elTurbo);
    }

    shell.stageEl.style.cssText = 'padding:8px 12px; align-items:center; background:#090d16; display:flex; flex-direction:column; gap:6px;';
    shell.stageEl.innerHTML = `
      <span id="pd-hud" style="font-size:12px; font-weight:800; color:#cbd5e1;">Start in 16s · Punkte: 0 · Loopz: 0×</span>
      <div id="pd-stage" style="position:relative; width:100%; display:flex; justify-content:center;">
        <canvas id="pd-canvas" class="minigame-canvas" width="${CW}" height="${CH}" style="aspect-ratio:${CW} / ${CH}; border-radius:10px;"></canvas>
      </div>
    `;

    const stageEl = shell.stageEl.querySelector('#pd-stage');
    const canvas = shell.stageEl.querySelector('#pd-canvas');
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(CW * dpr);
    canvas.height = Math.round(CH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const elHud = shell.stageEl.querySelector('#pd-hud');
    let lastBadgeKey = '';
    const syncPipeBadges = () => {
      const key = `${flowing ? 1 : 0}:${Math.max(0, Math.ceil(headStart))}:${segmentsPassed}:${score}:${loopzCount}`;
      if (key !== lastBadgeKey) {
        lastBadgeKey = key;
        shell.setBadges(getBadges());
      }
    };
    let exitDispatched = false;
    let finishPayload = null;
    let cleanedUp = false;
    const imgHost = new Image();
    if (portraits?.[theme.portraitKey]) imgHost.src = portraits[theme.portraitKey];

    readyOverlay = mountReadyOverlay(stageEl, {
      title: isMonika ? 'Tee-Rohrpost' : 'Espresso-Rohrpost',
      badge: '16s BAUVORSPRUNG',
      playerColor: '#38bdf8',
      playerLabel: 'START-VENTIL: LINKS (Wasser / Espresso)',
      accentColor: '#38bdf8',
      controls: [
        'Klick / SPACE: Rohr aus der Warteschlange setzen',
        'WASD / Pfeiltasten: Cursor bewegen',
        '[F] Turbo-Fluss starten',
      ],
      onStart: () => {
        lastT = performance.now();
      },
    });

    function spawnSparks(x, y, color, count = 14) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 55 + Math.random() * 130;
        sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, color, life: 0.45 + Math.random() * 0.25 });
      }
    }

    function placePipe(c, r) {
      if (finished || readyOverlay?.isWaiting()) return;
      if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return;
      const cell = grid[r][c];
      if (cell.blocked || cell.isStart || cell.isGoal) {
        sound?.bump?.();
        return;
      }
      if (cell.visited > 0 || (flowing && c === flowC && r === flowR)) {
        sound?.bump?.();
        return;
      }
      const overwriting = Boolean(cell.pipe);
      cell.pipe = queue.shift();
      queue.push(randomPipe());
      justPlacedC = c;
      justPlacedR = r;
      justPlacedUntil = performance.now() + 240;
      queueSlideAnim = 1.0;
      if (overwriting) {
        score = Math.max(0, score - 25);
        sound?.tone?.(210, 0.05, 'sawtooth', 0.05);
      } else {
        score += 15;
        sound?.click?.();
      }
      spawnSparks(GRID_X + c * CELL + CELL / 2, GRID_Y + r * CELL + CELL / 2, theme.accent, 6);
    }

    function completeOnce(override = null) {
      if (exitDispatched || destroyed) return;
      exitDispatched = true;
      const p = override || finishPayload || { won: segmentsPassed >= 8, score, segments: segmentsPassed, loopz: loopzCount, summary: 'Rohrpost abgebrochen.' };
      cleanup();
      onFinish(p);
    }

    function finishGame(won, reason) {
      if (finished) return;
      finished = true;
      readyOverlay?.destroy();
      leakMsg = reason;
      finishPayload = {
        won,
        score,
        segments: segmentsPassed,
        loopz: loopzCount,
        summary: reason,
      };
      won ? sound?.loveFanfare?.() : sound?.bump?.();
      resultOverlay = showCenteredResultOverlay(stageEl, {
        won,
        stampText: won ? 'SIEG!' : 'NIEDERLAGE',
        summaryHtml: reason,
        exitBtnId: 'pd-exit-btn',
        onExit: () => completeOnce(),
      });
    }

    function advanceFlow(dt) {
      if (!flowing) {
        headStart -= dt * (turbo ? 12 : 1);
        if (headStart <= 0) {
          headStart = 0;
          flowing = true;
          grid[startR][startC].visited = 1;
          sound?.shinySparkle?.();
        }
        return;
      }

      const speed = baseFlowSpeed * (turbo ? 4.2 : 1);
      flowProgress += dt * speed;

      // Ambient steam at start valve
      if (Math.random() < 0.22) {
        steamPuffs.push({
          x: GRID_X + startC * CELL + 18 + (Math.random() - 0.5) * 10,
          y: GRID_Y + startR * CELL + 14,
          vy: -28 - Math.random() * 18,
          r: 4 + Math.random() * 4,
          life: 0.7,
        });
      }

      if (flowProgress >= 1) {
        flowProgress = 0;
        const cur = grid[flowR][flowC];
        cur.flowList.push({ from: flowFromDir, to: flowToDir, prog: 1 });
        segmentsPassed++;
        score += 50;

        if (cur.isGoal) {
          score += 350 + loopzCount * 300;
          spawnSparks(GRID_X + goalC * CELL + CELL / 2, GRID_Y + goalR * CELL + CELL / 2, '#fde047', 26);
          finishGame(true, `🎉 Perfekte Rohrpost! ${theme.liquidName} erreicht die ${theme.goalLabel} (${score} Pkt., ${loopzCount}× Loopz)!`);
          return;
        }

        // Next tile along flowToDir
        const [dx, dy] = DELTA[flowToDir];
        const nc = flowC + dx;
        const nr = flowR + dy;
        const enterFrom = OPP[flowToDir];

        if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS) {
          const won = segmentsPassed >= 8;
          finishGame(won, won ? `✅ ${segmentsPassed} Segmente geschafft (${score} Pkt.)!` : `💦 Leck am Rand nach ${segmentsPassed} Segmenten!`);
          return;
        }
        const next = grid[nr][nc];
        if (next.blocked || !next.pipe) {
          const won = segmentsPassed >= 8;
          spawnSparks(GRID_X + nc * CELL + CELL / 2, GRID_Y + nr * CELL + CELL / 2, '#38bdf8', 18);
          finishGame(won, won ? `✅ ${segmentsPassed} Segmente geleitet (${score} Pkt.)!` : `💦 Offenes Rohrende nach ${segmentsPassed} Segmenten!`);
          return;
        }
        const mask = PIPE_DIRS[next.pipe];
        if (!(mask & enterFrom)) {
          const won = segmentsPassed >= 8;
          spawnSparks(GRID_X + nc * CELL + CELL / 2, GRID_Y + nr * CELL + CELL / 2, '#ef4444', 18);
          finishGame(won, won ? `✅ ${segmentsPassed} Segmente geleitet (${score} Pkt.)!` : `💦 Rohrbruch! Anschluss passt nicht (${segmentsPassed} Segm.).`);
          return;
        }

        // Valid connection! Determine exit direction
        let exitDir;
        if (next.pipe === 'cross') {
          exitDir = OPP[enterFrom]; // straight across!
          if (next.visited >= 1) {
            loopzCount++;
            score += 300;
            sound?.cashRegister?.();
            spawnSparks(GRID_X + nc * CELL + CELL / 2, GRID_Y + nr * CELL + CELL / 2, '#fde047', 22);
          }
        } else {
          exitDir = mask ^ enterFrom;
        }

        next.visited++;
        flowC = nc;
        flowR = nr;
        flowFromDir = enterFrom;
        flowToDir = exitDir;
        sound?.tone?.(360 + Math.min(400, segmentsPassed * 26), 0.05, 'triangle', 0.05);
      }
    }

    function drawPipeShape(x, y, size, pipeKey, fillList = null, activeFrom = 0, activeTo = 0, activeProg = 0, isVisited = false) {
      const cx = x + size / 2;
      const cy = y + size / 2;
      const r = size * 0.5;
      const mask = PIPE_DIRS[pipeKey];
      if (!mask) return;

      const drawSeg = (d1, d2, width, style, isCap = false) => {
        ctx.strokeStyle = style;
        ctx.lineWidth = width;
        ctx.lineCap = isCap ? 'butt' : 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        const [dx1, dy1] = DELTA[d1];
        const [dx2, dy2] = DELTA[d2];
        ctx.moveTo(cx + dx1 * r, cy + dy1 * r);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx + dx2 * r, cy + dy2 * r);
        ctx.stroke();
      };

      const pairs =
        pipeKey === 'cross'
          ? [
              [8, 2],
              [1, 4],
            ]
          : [[...([1, 2, 4, 8].filter((d) => mask & d))]];

      ctx.save();
      for (const [d1, d2] of pairs) {
        // Thick black Pop-Art outline
        drawSeg(d1, d2, 24, '#090d16', true);
        // Brushed copper / brass body
        drawSeg(d1, d2, 19, '#b45309', true);
        drawSeg(d1, d2, 13, '#d97706', true);
        drawSeg(d1, d2, 6, '#fcd34d', true);
      }

      // Riveted flange collars at each open side
      for (const d of [1, 2, 4, 8]) {
        if (!(mask & d)) continue;
        const [dx, dy] = DELTA[d];
        const fx = cx + dx * (r - 4);
        const fy = cy + dy * (r - 4);
        ctx.fillStyle = '#475569';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2;
        if (dx !== 0) {
          ctx.beginPath(); ctx.roundRect(fx - 4, fy - 14, 8, 28, 3); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(fx - 2, fy - 10, 3, 20);
        } else {
          ctx.beginPath(); ctx.roundRect(fx - 14, fy - 4, 28, 8, 3); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(fx - 10, fy - 2, 20, 3);
        }
      }

      // Draw completed liquid fills
      if (fillList && fillList.length > 0) {
        for (const fl of fillList) {
          drawSeg(fl.from, fl.to, 11, theme.liquidColor, true);
          drawSeg(fl.from, fl.to, 5, theme.liquidGlow, true);
        }
      }

      // Draw live advancing liquid
      if (activeFrom && activeTo && activeProg > 0) {
        const [dx1, dy1] = DELTA[activeFrom];
        const [dx2, dy2] = DELTA[activeTo];
        const sx = cx + dx1 * r;
        const sy = cy + dy1 * r;
        const ex = cx + dx2 * r;
        const ey = cy + dy2 * r;

        ctx.strokeStyle = theme.liquidColor;
        ctx.lineWidth = 11;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        if (activeProg <= 0.5) {
          const p = activeProg * 2;
          ctx.lineTo(sx + (cx - sx) * p, sy + (cy - sy) * p);
        } else {
          const p = (activeProg - 0.5) * 2;
          ctx.lineTo(cx, cy);
          ctx.lineTo(cx + (ex - cx) * p, cy + (ey - cy) * p);
        }
        ctx.stroke();

        // Inner bright highlight
        ctx.strokeStyle = theme.liquidGlow;
        ctx.lineWidth = 4.5;
        ctx.stroke();
      }
      // Subtle center nut on cross pipes
      if (pipeKey === 'cross' && !isVisited) {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(cx, cy, 2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    function render(now) {
      // Rich tiled workshop background
      const bg = ctx.createLinearGradient(0, 0, CW, CH);
      bg.addColorStop(0, theme.bg1);
      bg.addColorStop(1, '#090d16');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, CW, CH);

      // Subtle Ben-Day dots backdrop
      ctx.fillStyle = 'rgba(255,255,255,0.035)';
      for (let xx = 12; xx < CW; xx += 20) {
        for (let yy = 12; yy < CH; yy += 20) {
          ctx.beginPath(); ctx.arc(xx, yy, 1.5, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Main board frame (heavy Pop-Art comic frame)
      const boardW = COLS * CELL;
      const boardH = ROWS * CELL;
      ctx.fillStyle = '#090d16';
      ctx.beginPath(); ctx.roundRect(GRID_X - 8, GRID_Y - 8, boardW + 16, boardH + 16, 14); ctx.fill();
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 3;
      ctx.stroke();

      // Tiles
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const tx = GRID_X + c * CELL;
          const ty = GRID_Y + r * CELL;
          ctx.fillStyle = (r + c) % 2 === 0 ? theme.wallA : theme.wallB;
          ctx.fillRect(tx, ty, CELL, CELL);
          ctx.strokeStyle = 'rgba(255,255,255,0.06)';
          ctx.lineWidth = 1;
          ctx.strokeRect(tx + 0.5, ty + 0.5, CELL - 1, CELL - 1);

          const cell = grid[r][c];
          const placeable = !finished && !readyOverlay?.isWaiting() && !cell.blocked && !cell.isStart && !cell.isGoal && cell.visited === 0 && !(flowing && c === flowC && r === flowR);
          const isCursor = c === cursorC && r === cursorR;
          const isFlashing = c === justPlacedC && r === justPlacedR && now < justPlacedUntil;
          const showPreview = isCursor && placeable && !isFlashing;

          if (cell.blocked) {
            // Detailed brick/wood pillar block
            ctx.fillStyle = '#334155';
            ctx.beginPath(); ctx.roundRect(tx + 6, ty + 6, CELL - 12, CELL - 12, 8); ctx.fill();
            ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2.5; ctx.stroke();
            ctx.strokeStyle = '#64748b'; ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(tx + 14, ty + 14); ctx.lineTo(tx + CELL - 14, ty + CELL - 14);
            ctx.moveTo(tx + CELL - 14, ty + 14); ctx.lineTo(tx + 14, ty + CELL - 14);
            ctx.stroke();
            ctx.fillStyle = '#fbbf24';
            for (const [bx, by] of [[11,11],[CELL-11,11],[11,CELL-11],[CELL-11,CELL-11]]) {
              ctx.beginPath(); ctx.arc(tx + bx, ty + by, 2.2, 0, Math.PI * 2); ctx.fill();
            }
          } else if (cell.pipe) {
            const isAct = flowing && c === flowC && r === flowR;
            if (showPreview) {
              ctx.save();
              ctx.globalAlpha = 0.18;
              drawPipeShape(
                tx, ty, CELL, cell.pipe,
                cell.flowList,
                isAct ? flowFromDir : 0,
                isAct ? flowToDir : 0,
                isAct ? flowProgress : 0,
                cell.visited > 0
              );
              ctx.restore();
            } else {
              drawPipeShape(
                tx, ty, CELL, cell.pipe,
                cell.flowList,
                isAct ? flowFromDir : 0,
                isAct ? flowToDir : 0,
                isAct ? flowProgress : 0,
                cell.visited > 0
              );
            }
          }

          if (cell.isStart) {
            // Brass start valve wheel
            ctx.save();
            ctx.translate(tx + 18, ty + CELL / 2);
            ctx.rotate(flowing ? now / 220 : 0);
            ctx.strokeStyle = '#090d16'; ctx.lineWidth = 6;
            ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.stroke();
            ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3.5; ctx.stroke();
            ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(12, 0); ctx.moveTo(0, -12); ctx.lineTo(0, 12); ctx.stroke();
            ctx.restore();
            ctx.fillStyle = '#fef08a'; ctx.font = 'bold 9px "JetBrains Mono", monospace'; ctx.textAlign = 'center';
            ctx.fillText('START', tx + CELL / 2, ty + 13);
          }
          if (cell.isGoal) {
            const pulse = 0.7 + 0.3 * Math.sin(now / 180);
            ctx.fillStyle = `rgba(250,204,21,${0.18 * pulse})`;
            ctx.beginPath(); ctx.arc(tx + CELL / 2, ty + CELL / 2, 26, 0, Math.PI * 2); ctx.fill();
            ctx.font = '28px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(theme.goalIcon, tx + CELL / 2 + 6, ty + CELL / 2);
            ctx.textBaseline = 'alphabetic';
            ctx.fillStyle = '#fef08a'; ctx.font = 'bold 9px "JetBrains Mono", monospace';
            ctx.fillText(theme.goalLabel, tx + CELL / 2, ty + CELL - 7);
          }

          // Placement confirmation flash OR exact AKTIV ghost preview
          if (isFlashing && cell.pipe) {
            ctx.strokeStyle = '#4ade80';
            ctx.lineWidth = 3.5;
            ctx.strokeRect(tx + 2.5, ty + 2.5, CELL - 5, CELL - 5);
          } else if (showPreview) {
            ctx.save();
            ctx.globalAlpha = 0.85;
            drawPipeShape(tx, ty, CELL, queue[0]);
            ctx.restore();
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 3;
            ctx.setLineDash([6, 4]);
            ctx.strokeRect(tx + 3, ty + 3, CELL - 6, CELL - 6);
            ctx.setLineDash([]);
            ctx.fillStyle = 'rgba(9, 13, 22, 0.86)';
            ctx.fillRect(tx + 12, ty + 2, CELL - 24, 12);
            ctx.fillStyle = '#fde047';
            ctx.font = 'bold 8.5px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText('AKTIV', tx + CELL / 2, ty + 11);
          }
        }
      }

      // Top status bar inside canvas
      ctx.fillStyle = 'rgba(9,13,22,0.88)';
      ctx.beginPath(); ctx.roundRect(GRID_X, 12, boardW, 34, 8); ctx.fill();
      ctx.strokeStyle = theme.accent; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = flowing ? theme.liquidGlow : '#38bdf8';
      ctx.font = 'bold 14px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(
        flowing ? `💧 ${theme.liquidName.toUpperCase()} FLIESST! (${segmentsPassed} Segm.)` : `⏱️ VENTIL ÖFFNET IN ${headStart.toFixed(1)}s`,
        GRID_X + 12, 34
      );
      ctx.textAlign = 'right';
      ctx.fillStyle = '#fde047';
      ctx.fillText(`★ ${score} PKT · LOOPZ: ${loopzCount}×`, GRID_X + boardW - 12, 34);

      // Right sidebar: Next Pipes Queue & Host portrait
      const sx = GRID_X + boardW + 24;
      const sw = CW - sx - 16;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.roundRect(sx, 12, sw, CH - 24, 14); ctx.fill();
      ctx.strokeStyle = '#090d16'; ctx.lineWidth = 4; ctx.stroke();
      ctx.strokeStyle = theme.accent; ctx.lineWidth = 2; ctx.stroke();

      // Host portrait badge
      if (imgHost.complete && imgHost.naturalWidth > 0) {
        ctx.save();
        ctx.beginPath(); ctx.roundRect(sx + 14, 22, 52, 52, 10); ctx.clip();
        ctx.drawImage(imgHost, sx + 14, 22, 52, 52);
        ctx.restore();
        ctx.strokeStyle = theme.accent; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.roundRect(sx + 14, 22, 52, 52, 10); ctx.stroke();
      }
      ctx.fillStyle = '#fef08a'; ctx.font = 'bold 13px Bangers, Impact, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(isMonika ? 'MONIKA' : 'CHRISTIANE', sx + 74, 44);
      ctx.fillStyle = '#cbd5e1'; ctx.font = '11px "Space Grotesk", sans-serif';
      ctx.fillText('NÄCHSTE', sx + 74, 60);
      ctx.fillText('ROHRE:', sx + 74, 73);

      // 5 preview pipes (top-down with active highlighted + smooth slide-up on place)
      ctx.save();
      ctx.beginPath();
      ctx.rect(sx + 2, 84, sw - 4, CH - 102);
      ctx.clip();
      const slideOffset = queueSlideAnim * 78;
      for (let i = 0; i < queue.length; i++) {
        const px = sx + (sw - 68) / 2;
        const py = 92 + i * 78 + slideOffset;
        ctx.fillStyle = i === 0 ? 'rgba(250,204,21,0.16)' : 'rgba(30,41,59,0.75)';
        ctx.beginPath(); ctx.roundRect(px, py, 68, 68, 10); ctx.fill();
        ctx.strokeStyle = i === 0 ? '#fde047' : '#334155';
        ctx.lineWidth = i === 0 ? 3 : 1.5;
        ctx.stroke();
        drawPipeShape(px + 2, py + 2, 64, queue[i]);
        if (i === 0) {
          ctx.fillStyle = '#fde047';
          ctx.font = 'bold 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('AKTIV', px + 34, py + 11);
        }
      }
      ctx.restore();

      // Steam & Sparks
      for (const st of steamPuffs) {
        ctx.fillStyle = `rgba(241,245,249,${Math.max(0, st.life * 0.65)})`;
        ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2); ctx.fill();
      }
      for (const sp of sparks) {
        ctx.fillStyle = sp.color;
        ctx.globalAlpha = Math.max(0, sp.life * 2);
        ctx.beginPath(); ctx.arc(sp.x, sp.y, 3.5, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    const onPointerMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      const mx = ((e.clientX - rect.left) / rect.width) * CW;
      const my = ((e.clientY - rect.top) / rect.height) * CH;
      const c = Math.floor((mx - GRID_X) / CELL);
      const r = Math.floor((my - GRID_Y) / CELL);
      if (c >= 0 && c < COLS && r >= 0 && r < ROWS) {
        cursorC = c;
        cursorR = r;
      }
    };
    const onPointerDown = (e) => {
      onPointerMove(e);
      placePipe(cursorC, cursorR);
    };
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
      if (k === 'escape' && !hasHostAbort) {
        e.preventDefault();
        e.stopPropagation();
        finished = true;
        completeOnce({ won: segmentsPassed >= 8, score, segments: segmentsPassed, loopz: loopzCount, summary: 'Rohrpost abgebrochen.' });
        return;
      }
      if (readyOverlay?.isWaiting()) return;
      if (k === 'arrowleft' || k === 'a') cursorC = Math.max(0, cursorC - 1);
      else if (k === 'arrowright' || k === 'd') cursorC = Math.min(COLS - 1, cursorC + 1);
      else if (k === 'arrowup' || k === 'w') cursorR = Math.max(0, cursorR - 1);
      else if (k === 'arrowdown' || k === 's') cursorR = Math.min(ROWS - 1, cursorR + 1);
      else if (k === ' ' || k === 'enter') placePipe(cursorC, cursorR);
      else if (k === 'f') {
        turbo = !turbo;
        elTurbo.classList.toggle('btn-emerald', turbo);
        elTurbo.textContent = turbo ? '⚡ Turbo AN [F]' : '⚡ Turbo [F]';
      }
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    elTurbo?.addEventListener('click', () => {
      turbo = !turbo;
      elTurbo.classList.toggle('btn-emerald', turbo);
      elTurbo.textContent = turbo ? '⚡ Turbo AN [F]' : '⚡ Turbo [F]';
    });

    function loop(now) {
      if (destroyed) return;
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      if (queueSlideAnim > 0) queueSlideAnim = Math.max(0, queueSlideAnim - dt * 6.5);
      if (!finished && !readyOverlay?.isWaiting()) advanceFlow(dt);
      steamPuffs.forEach((s) => { s.y += s.vy * dt; s.r += 5 * dt; s.life -= dt; });
      steamPuffs = steamPuffs.filter((s) => s.life > 0);
      sparks.forEach((s) => { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 170 * dt; s.life -= dt; });
      sparks = sparks.filter((s) => s.life > 0);
      if (elHud) elHud.textContent = `${flowing ? `Fluss: ${segmentsPassed} Segm.` : `Start: ${headStart.toFixed(0)}s`} · Punkte: ${score} · Loopz: ${loopzCount}×`;
      syncPipeBadges();
      render(now);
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
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      shell.destroy();
    }
    window.__PLF_PIPEDREAM_STATE__ = () => ({
      score,
      segmentsPassed,
      loopzCount,
      flowing,
      activePipe: queue[0],
      previewPipe: queue[0],
      justPlacedUntil,
      cursorC,
      cursorR,
      finished,
      readyWaiting: Boolean(readyOverlay?.isWaiting()),
      hasExitBtn: Boolean(container.querySelector('#pd-exit-btn')),
      forceFinish: (w = true) => finishGame(w, w ? 'Test-Rohrpost geschafft!' : 'Test-Rohrbruch!'),
    });
    return cleanup;
  }

  return () => {
    destroyed = true;
    closeBrief?.();
    innerCleanup?.();
  };
}
