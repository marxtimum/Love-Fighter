// Project Love Fighter v4.0 – Wasserleitung 2.0 (Pop-Art Pipe Dream Upgrade)
// Clean title „Wasserleitung“, 10x7 copper-and-tile board, scurrying Rohr-Maus obstacle,
// jammed Zahnbürste pipe (click/Space to unclog for +120 & free pipe!), golden Druck-Ventil & rare Pokéball.

import { mountComicStageShell } from '../ui/comicStageShell.js';
import { mountReadyOverlay } from '../ui/readyOverlay.js';
import { showCenteredResultOverlay } from '../ui/centeredResultOverlay.js';
import {
  shouldSpawnRarePokeball,
  pickRarePokeballKind,
  getRarePokeballLabel,
  drawPopArtPokeballPickup,
} from './rarePokeballHelper.js';

const COLS = 10;
const ROWS = 7;
const CELL = 60;
const GRID_X = 24;
const GRID_Y = 58;
const CW = 820;
const CH = 524;
const INK = '#090d16';

const PIPE_DIRS = {
  straight_h: 2 | 8,
  straight_v: 1 | 4,
  elbow_tr: 1 | 2,
  elbow_br: 4 | 2,
  elbow_bl: 4 | 8,
  elbow_tl: 1 | 8,
  cross: 1 | 2 | 4 | 8,
};
const OPP = { 1: 4, 4: 1, 2: 8, 8: 2 };
const DELTA = { 1: [0, -1], 2: [1, 0], 4: [0, 1], 8: [-1, 0] };

function randomPipe() {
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
  const { showBriefing, portraits, sound } = deps || {};
  const host = options?.host === 'monika' ? 'monika' : 'christiane';
  const isMonika = host === 'monika';
  const difficulty = Math.max(1, Math.min(3, options?.difficulty || 1));

  const theme = isMonika
    ? {
        title: '🔧 WASSERLEITUNG',
        subtitle: 'Am Brunnenweg 2 · Verbinde Monikas Samowar mit der Thermoskanne',
        goal: 'Verlege die <strong>Kupferrohre</strong> vom Start-Ventil links bis zur <strong>Kanne rechts</strong>! Ziehe verklemmte <strong>Zahnbürsten</strong> per Klick/Leertaste aus vorinstallierten Rohren, scheuche die <strong>Rohr-Maus</strong> weg und nutze <strong>Kreuzrohre</strong> für <strong>+300 Loopz-Bonus</strong>!',
        liquidColor: '#10b981',
        liquidGlow: '#6ee7b7',
        liquidName: 'Kräutertee',
        accent: '#22c55e',
        bg1: '#064e3b',
        wallA: '#0f2f24',
        wallB: '#164030',
        portraitKey: 'monika',
        goalIcon: '🫖',
        goalLabel: 'KANNE',
      }
    : {
        title: '🔧 WASSERLEITUNG',
        subtitle: 'Ladenburger Str. 80 · Verbinde Christianes Siebträger mit der Goldtasse',
        goal: 'Leite das heiße <strong>Espresso-Wasser</strong> vom Start-Ventil links bis zur <strong>Goldtasse rechts</strong>! Ziehe verklemmte <strong>Zahnbürsten</strong> per Klick/Leertaste aus dem Rohr (+120 Bonus!), pass auf die flinke <strong>Rohr-Maus</strong> auf und baue <strong>Loopz (+300)</strong>!',
        liquidColor: '#f59e0b',
        liquidGlow: '#fde047',
        liquidName: 'Espresso-Wasser',
        accent: '#f59e0b',
        bg1: '#451a03',
        wallA: '#2b1d14',
        wallB: '#38251a',
        portraitKey: 'christiane',
        goalIcon: '☕',
        goalLabel: 'TASSE',
      };

  let destroyed = false;
  let innerCleanup = null;

  const startInner = () => {
    if (!destroyed) innerCleanup = startGame();
  };

  const closeBrief =
    typeof showBriefing === 'function'
      ? showBriefing(
          container,
          {
            title: '🔧 Wasserleitung',
            subtitle: theme.subtitle,
            icon: '🔧',
            goal: theme.goal,
            controls: [
              '<strong>Maus-Klick oder WASD/Pfeile + SPACE:</strong> Rohr setzen / Zahnbürste rausziehen / Maus verscheuchen',
              '<strong>[F] / ⚡ Turbo:</strong> Wasser sofort mit Hochdruck durchleiten',
              '<strong>ESC:</strong> Abbrechen',
            ],
            risk: `16 Sekunden Bauvorsprung! Verklemmte Zahnbürsten blockieren den Fluss, bis du sie herausziehst!`,
            accentColor: theme.accent,
          },
          startInner
        )
      : (startInner(), () => {});

  function startGame() {
    let finished = false;
    let rafId = 0;
    let lastT = performance.now();
    let animTime = 0;
    let score = 0;
    let loopzCount = 0;
    let segmentsPassed = 0;
    let uncloggedBrushes = 0;
    let gotPokeball = null;
    let headStart = 16;
    let turbo = false;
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

    const grid = Array.from({ length: ROWS }, () =>
      Array.from({ length: COLS }, () => ({
        pipe: null,
        blocked: false,
        hasToothbrush: false,
        hasBonusValve: false,
        hasPokeball: false,
        pokeballKind: 'pokeball',
        visited: 0,
        flowList: [],
      }))
    );

    const startR = 3;
    const startC = 0;
    const goalR = Math.max(1, Math.min(ROWS - 2, 1 + Math.floor(Math.random() * (ROWS - 2))));
    const goalC = COLS - 1;
    grid[startR][startC].isStart = true;
    grid[startR][startC].pipe = 'straight_h';
    grid[goalR][goalC].isGoal = true;
    grid[goalR][goalC].pipe = 'straight_h';

    // 2 solid tile pillars
    let placedObs = 0;
    for (let tries = 0; tries < 60 && placedObs < 2; tries++) {
      const oc = 2 + Math.floor(Math.random() * (COLS - 4));
      const or = Math.floor(Math.random() * ROWS);
      if (grid[or][oc].blocked || grid[or][oc].isStart || grid[or][oc].isGoal) continue;
      if (or === startR && oc <= 2) continue;
      if (or === goalR && oc >= COLS - 3) continue;
      grid[or][oc].blocked = true;
      placedObs++;
    }

    // 2 pre-installed brass pipes clogged with a jammed Zahnbürste!
    const brushPipes = ['straight_h', 'cross'];
    let placedBrushes = 0;
    for (let tries = 0; tries < 80 && placedBrushes < 2; tries++) {
      const bc = 2 + Math.floor(Math.random() * (COLS - 4));
      const br = 1 + Math.floor(Math.random() * (ROWS - 2));
      const cell = grid[br][bc];
      if (cell.blocked || cell.pipe || cell.isStart || cell.isGoal) continue;
      cell.pipe = brushPipes[placedBrushes % brushPipes.length];
      cell.hasToothbrush = true;
      placedBrushes++;
    }

    // 1 Golden Bonus Pressure Valve tile (empty cell — routing through it gives +250!)
    for (let tries = 0; tries < 50; tries++) {
      const vc = 3 + Math.floor(Math.random() * (COLS - 5));
      const vr = 1 + Math.floor(Math.random() * (ROWS - 2));
      const cell = grid[vr][vc];
      if (!cell.blocked && !cell.pipe) {
        cell.hasBonusValve = true;
        if (shouldSpawnRarePokeball(0.22)) {
          cell.hasPokeball = true;
          cell.pokeballKind = pickRarePokeballKind(0.28);
        }
        break;
      }
    }

    // Animated Scurrying Rohr-Maus! Moves every ~4.2s between empty cells; clicking/Space shoos her!
    const pipeMouse = {
      c: 5,
      r: 2,
      moveTimer: 4.2,
      facing: 1,
      scaredJump: 0,
    };
    for (let tries = 0; tries < 40; tries++) {
      const mc = 2 + Math.floor(Math.random() * (COLS - 4));
      const mr = Math.floor(Math.random() * ROWS);
      if (!grid[mr][mc].blocked && !grid[mr][mc].pipe) {
        pipeMouse.c = mc;
        pipeMouse.r = mr;
        break;
      }
    }

    function relocateMouse() {
      const candidates = [];
      for (let r = 0; r < ROWS; r++) {
        for (let c = 1; c < COLS - 1; c++) {
          const cell = grid[r][c];
          if (!cell.blocked && !cell.pipe && (c !== pipeMouse.c || r !== pipeMouse.r)) {
            candidates.push([c, r]);
          }
        }
      }
      if (candidates.length > 0) {
        candidates.sort(
          (a, b) =>
            Math.hypot(a[0] - pipeMouse.c, a[1] - pipeMouse.r) -
            Math.hypot(b[0] - pipeMouse.c, b[1] - pipeMouse.r)
        );
        const pick = candidates[Math.floor(Math.random() * Math.min(4, candidates.length))];
        pipeMouse.facing = pick[0] >= pipeMouse.c ? 1 : -1;
        pipeMouse.c = pick[0];
        pipeMouse.r = pick[1];
      }
      pipeMouse.moveTimer = 4.0 + Math.random() * 1.4;
    }

    const queue = [randomPipe(), randomPipe(), randomPipe(), randomPipe(), randomPipe()];

    let flowing = false;
    let flowC = startC;
    let flowR = startR;
    let flowFromDir = 8;
    let flowToDir = 2;
    let flowProgress = 0;
    const baseFlowSpeed = 0.24 + difficulty * 0.035;

    const hasHostAbort = Boolean(container.closest?.('.modal-card')?.querySelector?.('.minigame-abort-bar'));
    const getBadges = () => [
      flowing
        ? { icon: '💧', label: `Fluss: ${segmentsPassed} Segm.`, tone: segmentsPassed >= 8 ? 'emerald' : 'ocean' }
        : { icon: '⏱️', label: `Start: ${Math.max(0, Math.ceil(headStart))}s`, tone: 'amber' },
      { icon: '⭐', label: `${score} Pkt.`, tone: 'emerald' },
      { icon: '🪥', label: `Frei: ${uncloggedBrushes}/2`, tone: uncloggedBrushes >= 2 ? 'emerald' : 'coral' },
    ];

    container.innerHTML = '';
    const shell = mountComicStageShell(container, {
      title: theme.title,
      subtitle: theme.subtitle,
      portraitUrl: portraits?.[theme.portraitKey] || '',
      badges: getBadges(),
      controlsHint: 'Klick oder WASD/Pfeile + SPACE: Rohr setzen / Zahnbürste ziehen / Maus scheuchen · [F] Turbo!',
      accent: theme.accent,
      hasHostAbort,
      onAbort: () => {
        finished = true;
        completeOnce({
          won: segmentsPassed >= 8,
          score,
          segments: segmentsPassed,
          loopz: loopzCount,
          gotPokeball: null,
          summary: 'Wasserleitung abgebrochen.',
        });
      },
    });

    const headerRight = shell.headerEl.querySelector('.comic-shell-header-right');
    const abortBtn = shell.headerEl.querySelector('[data-plf-abort="1"]');
    if (!hasHostAbort && abortBtn) abortBtn.id = 'pd-quit-btn';

    const elTurbo = document.createElement('button');
    elTurbo.type = 'button';
    elTurbo.id = 'pd-turbo-btn';
    elTurbo.className = 'btn btn-amber';
    elTurbo.style.cssText =
      'padding:5px 11px; font-size:12px; font-weight:800; border:2.5px solid #090d16; box-shadow:2px 2px 0 #090d16; border-radius:9px; cursor:pointer;';
    elTurbo.textContent = '⚡ Turbo [F]';
    if (headerRight) {
      if (abortBtn) headerRight.insertBefore(elTurbo, abortBtn);
      else headerRight.appendChild(elTurbo);
    }

    shell.stageEl.style.cssText =
      'padding:8px 12px; align-items:center; background:#090d16; display:flex; flex-direction:column; gap:6px;';
    shell.stageEl.innerHTML = `
      <span id="pd-hud" style="display:none;"></span>
      <div id="pd-stage" style="position:relative; width:100%; max-width:${CW}px; display:flex; justify-content:center;">
        <canvas id="pd-canvas" class="minigame-canvas" style="width:100%; max-width:${CW}px; height:auto; aspect-ratio:${CW} / ${CH}; border-radius:10px; display:block;"></canvas>
      </div>
    `;

    const stageEl = shell.stageEl.querySelector('#pd-stage');
    const canvas = shell.stageEl.querySelector('#pd-canvas');
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2.5);
    canvas.width = Math.round(CW * dpr);
    canvas.height = Math.round(CH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const elHud = shell.stageEl.querySelector('#pd-hud');
    let lastBadgeKey = '';
    const syncPipeBadges = () => {
      const key = `${flowing ? 1 : 0}:${Math.max(0, Math.ceil(headStart))}:${segmentsPassed}:${score}:${uncloggedBrushes}`;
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
      title: 'Wasserleitung',
      badge: '16s BAUVORSPRUNG',
      playerColor: '#38bdf8',
      playerLabel: 'ZAHNBÜRSTEN RAUSZIEHEN · ROHR-MAUS SCHEUCHEN',
      accentColor: '#38bdf8',
      controls: [
        'Klick / SPACE: Rohr setzen oder Zahnbürste entfernen',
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

      // 1. Clicking on the scurrying Rohr-Maus shoos her immediately (+40 bonus)!
      if (pipeMouse.c === c && pipeMouse.r === r) {
        pipeMouse.scaredJump = 1;
        score += 40;
        spawnSparks(GRID_X + c * CELL + CELL / 2, GRID_Y + r * CELL + CELL / 2, '#fda4af', 10);
        sound?.tone?.(980, 0.06, 'triangle', 0.08, 1340);
        relocateMouse();
        return;
      }

      // 2. Clicking on a jammed Zahnbürste pulls it out and frees the pre-installed brass pipe (+120 bonus)!
      if (cell.hasToothbrush) {
        cell.hasToothbrush = false;
        uncloggedBrushes++;
        score += 120;
        spawnSparks(GRID_X + c * CELL + CELL / 2, GRID_Y + r * CELL + CELL / 2, '#38bdf8', 16);
        sound?.shinySparkle?.();
        return;
      }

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
        score += 20;
        sound?.click?.();
      }
      spawnSparks(GRID_X + c * CELL + CELL / 2, GRID_Y + r * CELL + CELL / 2, theme.accent, 6);
    }

    function completeOnce(override = null) {
      if (exitDispatched || destroyed) return;
      exitDispatched = true;
      const p = override ||
        finishPayload || {
          won: segmentsPassed >= 8,
          score,
          segments: segmentsPassed,
          loopz: loopzCount,
          gotPokeball,
          summary: 'Wasserleitung beendet.',
        };
      cleanup();
      onFinish?.(p);
    }

    function finishGame(won, reason) {
      if (finished) return;
      finished = true;
      readyOverlay?.destroy();
      finishPayload = {
        won,
        score,
        segments: segmentsPassed,
        loopz: loopzCount,
        gotPokeball: won ? gotPokeball : null,
        summary: reason,
      };
      won ? sound?.loveFanfare?.() : sound?.bump?.();
      resultOverlay = showCenteredResultOverlay(stageEl, {
        won,
        stampText: won ? 'DICHT & PERFEKT!' : 'ROHRBRUCH',
        summaryHtml: reason,
        exitBtnId: 'pd-exit-btn',
        onExit: () => completeOnce(),
      });
    }

    function advanceFlow(dt) {
      // Update Rohr-Maus wandering
      pipeMouse.moveTimer -= dt;
      if (pipeMouse.scaredJump > 0) pipeMouse.scaredJump = Math.max(0, pipeMouse.scaredJump - dt * 3.5);
      if (pipeMouse.moveTimer <= 0) relocateMouse();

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
        score += 55;

        if (cur.hasBonusValve) {
          cur.hasBonusValve = false;
          score += 250;
          if (cur.hasPokeball) {
            cur.hasPokeball = false;
            gotPokeball = cur.pokeballKind || 'pokeball';
          }
          spawnSparks(GRID_X + flowC * CELL + CELL / 2, GRID_Y + flowR * CELL + CELL / 2, '#fde047', 22);
          sound?.cashRegister?.();
        }

        if (cur.isGoal) {
          score += 380 + loopzCount * 300;
          const ballMsg = gotPokeball ? ` · +1 ${getRarePokeballLabel(gotPokeball)}!` : '';
          spawnSparks(GRID_X + goalC * CELL + CELL / 2, GRID_Y + goalR * CELL + CELL / 2, '#fde047', 26);
          finishGame(
            true,
            `🎉 Wasserleitung sitzt! ${theme.liquidName} strömt in die ${theme.goalLabel} (${score} Pkt., ${loopzCount}× Loopz${ballMsg})!`
          );
          return;
        }

        const [dx, dy] = DELTA[flowToDir];
        const nc = flowC + dx;
        const nr = flowR + dy;
        const enterFrom = OPP[flowToDir];

        if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS) {
          const won = segmentsPassed >= 8;
          finishGame(
            won,
            won ? `✅ ${segmentsPassed} Segmente geschafft (${score} Pkt.)!` : `💦 Leck am Rand nach ${segmentsPassed} Segmenten!`
          );
          return;
        }
        const next = grid[nr][nc];
        if (next.hasToothbrush) {
          const won = segmentsPassed >= 8;
          spawnSparks(GRID_X + nc * CELL + CELL / 2, GRID_Y + nr * CELL + CELL / 2, '#ef4444', 20);
          finishGame(
            won,
            won
              ? `✅ ${segmentsPassed} Segmente geleitet (${score} Pkt., Zahnbürste bremste am Ende)!`
              : `🪥 Verstopft! Eine verklemmte Zahnbürste hat das Rohr blockiert (${segmentsPassed} Segm.)!`
          );
          return;
        }
        if (next.blocked || !next.pipe) {
          const won = segmentsPassed >= 8;
          spawnSparks(GRID_X + nc * CELL + CELL / 2, GRID_Y + nr * CELL + CELL / 2, '#38bdf8', 18);
          finishGame(
            won,
            won ? `✅ ${segmentsPassed} Segmente geleitet (${score} Pkt.)!` : `💦 Offenes Rohrende nach ${segmentsPassed} Segmenten!`
          );
          return;
        }
        const mask = PIPE_DIRS[next.pipe];
        if (!(mask & enterFrom)) {
          const won = segmentsPassed >= 8;
          spawnSparks(GRID_X + nc * CELL + CELL / 2, GRID_Y + nr * CELL + CELL / 2, '#ef4444', 18);
          finishGame(
            won,
            won ? `✅ ${segmentsPassed} Segmente geleitet (${score} Pkt.)!` : `💦 Rohrbruch! Anschluss passt nicht (${segmentsPassed} Segm.).`
          );
          return;
        }

        let exitDir;
        if (next.pipe === 'cross') {
          exitDir = OPP[enterFrom];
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

    function drawToothbrushObstacle(tx, ty) {
      const cx = tx + CELL / 2;
      const cy = ty + CELL / 2;
      const wiggle = Math.sin(animTime * 7) * 0.08;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.55 + wiggle);

      // Warning halo
      ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
      ctx.beginPath();
      ctx.arc(0, 0, 23, 0, Math.PI * 2);
      ctx.fill();

      // Toothbrush handle
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-22, -3.5, 36, 7, 3.5);
      ctx.fill();
      ctx.stroke();

      // White & mint bristles
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.roundRect(8, -10, 13, 7, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#34d399';
      ctx.fillRect(11, -9, 4, 5);

      ctx.restore();

      ctx.fillStyle = '#fef08a';
      ctx.font = '900 8.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('KLICK!', cx, ty + CELL - 4);
    }

    function drawPipeMouse(tx, ty) {
      const cx = tx + CELL / 2;
      const cy = ty + CELL / 2 - pipeMouse.scaredJump * 10;
      const tailWag = Math.sin(animTime * 11) * 4;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(pipeMouse.facing, 1);

      // Pink tail
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-12, 4);
      ctx.quadraticCurveTo(-22, -2 + tailWag, -25, 6);
      ctx.stroke();

      // Plump mouse body
      ctx.fillStyle = '#94a3b8';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(-1, 3, 13, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Round Pop-Art ears
      for (const [ex, ey] of [[4, -6], [9, -5]]) {
        ctx.fillStyle = '#64748b';
        ctx.beginPath();
        ctx.arc(ex, ey, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f9a8d4';
        ctx.beginPath();
        ctx.arc(ex, ey, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Snout & nose
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(13, 3, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(7, 1, 1.7, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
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
          : [[...[1, 2, 4, 8].filter((d) => mask & d)]];

      ctx.save();
      for (const [d1, d2] of pairs) {
        drawSeg(d1, d2, 23, INK, true);
        drawSeg(d1, d2, 18, '#b45309', true);
        drawSeg(d1, d2, 12, '#d97706', true);
        drawSeg(d1, d2, 5.5, '#fcd34d', true);
      }

      for (const d of [1, 2, 4, 8]) {
        if (!(mask & d)) continue;
        const [dx, dy] = DELTA[d];
        const fx = cx + dx * (r - 4);
        const fy = cy + dy * (r - 4);
        ctx.fillStyle = '#475569';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        if (dx !== 0) {
          ctx.beginPath();
          ctx.roundRect(fx - 4, fy - 13, 8, 26, 3);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.roundRect(fx - 13, fy - 4, 26, 8, 3);
          ctx.fill();
          ctx.stroke();
        }
      }

      if (fillList && fillList.length > 0) {
        for (const fl of fillList) {
          drawSeg(fl.from, fl.to, 10.5, theme.liquidColor, true);
          drawSeg(fl.from, fl.to, 4.5, theme.liquidGlow, true);
        }
      }

      if (activeFrom && activeTo && activeProg > 0) {
        const [dx1, dy1] = DELTA[activeFrom];
        const [dx2, dy2] = DELTA[activeTo];
        const sx = cx + dx1 * r;
        const sy = cy + dy1 * r;
        const ex = cx + dx2 * r;
        const ey = cy + dy2 * r;

        ctx.strokeStyle = theme.liquidColor;
        ctx.lineWidth = 10.5;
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
        ctx.strokeStyle = theme.liquidGlow;
        ctx.lineWidth = 4.2;
        ctx.stroke();
      }

      if (pipeKey === 'cross' && !isVisited) {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(cx, cy, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(cx, cy, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function render(now) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const bg = ctx.createLinearGradient(0, 0, CW, CH);
      bg.addColorStop(0, theme.bg1);
      bg.addColorStop(1, INK);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, CW, CH);

      ctx.fillStyle = 'rgba(255,255,255,0.035)';
      for (let xx = 12; xx < CW; xx += 20) {
        for (let yy = 12; yy < CH; yy += 20) {
          ctx.beginPath();
          ctx.arc(xx, yy, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const boardW = COLS * CELL;
      const boardH = ROWS * CELL;
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.roundRect(GRID_X - 8, GRID_Y - 8, boardW + 16, boardH + 16, 14);
      ctx.fill();
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 3;
      ctx.stroke();

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const tx = GRID_X + c * CELL;
          const ty = GRID_Y + r * CELL;
          ctx.fillStyle = (r + c) % 2 === 0 ? theme.wallA : theme.wallB;
          ctx.fillRect(tx, ty, CELL, CELL);
          ctx.strokeStyle = 'rgba(255,255,255,0.07)';
          ctx.lineWidth = 1;
          ctx.strokeRect(tx + 0.5, ty + 0.5, CELL - 1, CELL - 1);

          const cell = grid[r][c];
          const hasMouseHere = pipeMouse.c === c && pipeMouse.r === r;
          const placeable =
            !finished &&
            !readyOverlay?.isWaiting() &&
            !cell.blocked &&
            !cell.hasToothbrush &&
            !hasMouseHere &&
            !cell.isStart &&
            !cell.isGoal &&
            cell.visited === 0 &&
            !(flowing && c === flowC && r === flowR);
          const isCursor = c === cursorC && r === cursorR;
          const isFlashing = c === justPlacedC && r === justPlacedR && now < justPlacedUntil;
          const showPreview = isCursor && placeable && !isFlashing;

          if (cell.hasBonusValve) {
            ctx.save();
            ctx.translate(tx + CELL / 2, ty + CELL / 2);
            ctx.rotate(now / 650);
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.arc(0, 0, 17, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
            if (cell.hasPokeball) {
              drawPopArtPokeballPickup(ctx, tx + CELL / 2, ty + CELL / 2, 11, cell.pokeballKind, animTime);
            }
          }

          if (cell.blocked) {
            ctx.fillStyle = '#334155';
            ctx.beginPath();
            ctx.roundRect(tx + 6, ty + 6, CELL - 12, CELL - 12, 8);
            ctx.fill();
            ctx.strokeStyle = INK;
            ctx.lineWidth = 2.5;
            ctx.stroke();
            ctx.strokeStyle = '#64748b';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(tx + 14, ty + 14);
            ctx.lineTo(tx + CELL - 14, ty + CELL - 14);
            ctx.moveTo(tx + CELL - 14, ty + 14);
            ctx.lineTo(tx + 14, ty + CELL - 14);
            ctx.stroke();
          } else if (cell.pipe) {
            const isAct = flowing && c === flowC && r === flowR;
            ctx.save();
            if (showPreview) ctx.globalAlpha = 0.2;
            drawPipeShape(
              tx,
              ty,
              CELL,
              cell.pipe,
              cell.flowList,
              isAct ? flowFromDir : 0,
              isAct ? flowToDir : 0,
              isAct ? flowProgress : 0,
              cell.visited > 0
            );
            ctx.restore();
          }

          if (cell.hasToothbrush) {
            drawToothbrushObstacle(tx, ty);
          }

          if (hasMouseHere) {
            drawPipeMouse(tx, ty);
          }

          if (cell.isStart) {
            ctx.save();
            ctx.translate(tx + 17, ty + CELL / 2);
            ctx.rotate(flowing ? now / 220 : 0);
            ctx.strokeStyle = INK;
            ctx.lineWidth = 5.5;
            ctx.beginPath();
            ctx.arc(0, 0, 13, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 3.2;
            ctx.stroke();
            ctx.restore();
            ctx.fillStyle = '#fef08a';
            ctx.font = 'bold 8.5px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText('START', tx + CELL / 2, ty + 12);
          }
          if (cell.isGoal) {
            ctx.font = '25px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(theme.goalIcon, tx + CELL / 2 + 5, ty + CELL / 2);
            ctx.textBaseline = 'alphabetic';
            ctx.fillStyle = '#fef08a';
            ctx.font = 'bold 8.5px "JetBrains Mono", monospace';
            ctx.fillText(theme.goalLabel, tx + CELL / 2, ty + CELL - 6);
          }

          if (isFlashing && cell.pipe) {
            ctx.strokeStyle = '#4ade80';
            ctx.lineWidth = 3.5;
            ctx.strokeRect(tx + 2.5, ty + 2.5, CELL - 5, CELL - 5);
          } else if (isCursor && (cell.hasToothbrush || hasMouseHere)) {
            ctx.strokeStyle = '#fb7185';
            ctx.lineWidth = 3;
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
          }
        }
      }

      // Top status bar
      ctx.fillStyle = 'rgba(9,13,22,0.9)';
      ctx.beginPath();
      ctx.roundRect(GRID_X, 12, boardW, 34, 8);
      ctx.fill();
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = flowing ? theme.liquidGlow : '#38bdf8';
      ctx.font = 'bold 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(
        flowing
          ? `💧 ${theme.liquidName.toUpperCase()} FLIESST (${segmentsPassed} Segm.)`
          : `⏱️ VENTIL ÖFFNET IN ${headStart.toFixed(1)}s`,
        GRID_X + 12,
        34
      );
      ctx.textAlign = 'right';
      ctx.fillStyle = '#fde047';
      ctx.fillText(`★ ${score} PKT · LOOPZ: ${loopzCount}×`, GRID_X + boardW - 12, 34);

      // Right sidebar: Next Pipes Queue
      const sx = GRID_X + boardW + 20;
      const sw = CW - sx - 16;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(sx, 12, sw, CH - 24, 14);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 2;
      ctx.stroke();

      if (imgHost.complete && imgHost.naturalWidth > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(sx + 12, 22, 48, 48, 10);
        ctx.clip();
        ctx.drawImage(imgHost, sx + 12, 22, 48, 48);
        ctx.restore();
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(sx + 12, 22, 48, 48, 10);
        ctx.stroke();
      }
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 13px Bangers, Impact, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(isMonika ? 'MONIKA' : 'CHRISTIANE', sx + 68, 42);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '11px "Space Grotesk", sans-serif';
      ctx.fillText('NÄCHSTE ROHRE:', sx + 68, 60);

      ctx.save();
      ctx.beginPath();
      ctx.rect(sx + 2, 80, sw - 4, CH - 98);
      ctx.clip();
      const slideOffset = queueSlideAnim * 76;
      for (let i = 0; i < queue.length; i++) {
        const px = sx + (sw - 64) / 2;
        const py = 88 + i * 76 + slideOffset;
        ctx.fillStyle = i === 0 ? 'rgba(250,204,21,0.16)' : 'rgba(30,41,59,0.75)';
        ctx.beginPath();
        ctx.roundRect(px, py, 64, 64, 10);
        ctx.fill();
        ctx.strokeStyle = i === 0 ? '#fde047' : '#334155';
        ctx.lineWidth = i === 0 ? 3 : 1.5;
        ctx.stroke();
        drawPipeShape(px + 2, py + 2, 60, queue[i]);
        if (i === 0) {
          ctx.fillStyle = '#fde047';
          ctx.font = 'bold 9.5px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('AKTIV', px + 32, py + 11);
        }
      }
      ctx.restore();

      for (const st of steamPuffs) {
        ctx.fillStyle = `rgba(241,245,249,${Math.max(0, st.life * 0.65)})`;
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const sp of sparks) {
        ctx.fillStyle = sp.color;
        ctx.globalAlpha = Math.max(0, sp.life * 2);
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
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
        completeOnce({
          won: segmentsPassed >= 8,
          score,
          segments: segmentsPassed,
          loopz: loopzCount,
          gotPokeball: null,
          summary: 'Wasserleitung abgebrochen.',
        });
        return;
      }
      if (readyOverlay?.isWaiting()) return;
      if (k === 'arrowleft' || k === 'a') cursorC = Math.max(0, cursorC - 1);
      else if (k === 'arrowright' || k === 'd') cursorC = Math.min(COLS - 1, cursorC + 1);
      else if (k === 'arrowup' || k === 'w') cursorR = Math.max(0, cursorR - 1);
      else if (k === 'arrowdown' || k === 's') cursorR = Math.min(ROWS - 1, cursorR + 1);
      else if (k === ' ' || k === 'enter' || k === 'e') placePipe(cursorC, cursorR);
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
      if (destroyed || cleanedUp) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
      lastT = now;
      animTime += dt;
      if (queueSlideAnim > 0) queueSlideAnim = Math.max(0, queueSlideAnim - dt * 6.5);
      if (!finished && !readyOverlay?.isWaiting()) advanceFlow(dt);
      steamPuffs.forEach((s) => {
        s.y += s.vy * dt;
        s.r += 5 * dt;
        s.life -= dt;
      });
      steamPuffs = steamPuffs.filter((s) => s.life > 0);
      sparks.forEach((s) => {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 170 * dt;
        s.life -= dt;
      });
      sparks = sparks.filter((s) => s.life > 0);
      if (elHud) {
        elHud.textContent = `${flowing ? `Fluss: ${segmentsPassed} Segm.` : `Start: ${headStart.toFixed(0)}s`} · Punkte: ${score} · Zahnbürsten frei: ${uncloggedBrushes}/2 · Maus auf (${pipeMouse.c + 1},${pipeMouse.r + 1})`;
      }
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
      uncloggedBrushes,
      mouseCell: { c: pipeMouse.c, r: pipeMouse.r },
      gotPokeball,
      flowing,
      activePipe: queue[0],
      previewPipe: queue[0],
      justPlacedUntil,
      cursorC,
      cursorR,
      finished,
      readyWaiting: Boolean(readyOverlay?.isWaiting()),
      hasExitBtn: Boolean(container.querySelector('#pd-exit-btn')),
      forceFinish: (w = true) => finishGame(w, w ? 'Wasserleitung dicht!' : 'Rohrbruch!'),
    });
    return cleanup;
  }

  return () => {
    destroyed = true;
    closeBrief?.();
    innerCleanup?.();
  };
}
