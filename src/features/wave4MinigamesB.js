// Project Love Fighter v4.0 — Wave 4 Pop-Art Minigames Pack B
// 1. launchPatrickMarioParcours  — Super-Mario-style platformer with 3 courses to the Eicher-Traktor
// 2. launchGefuehlsknotenMini    — Variant 1 fixed 4x3 node-swap untangling puzzle around the Iceberg
// 3. launchContainerKunstwerkMini— 3-layer Pop-Art stencil & spray-can mural game at Bahnwärter Thiel
// 4. launchChoreografieMini      — Mirror-studio beat-synced partner choreography at SoneBite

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
// 1. PATRICK INS TEAM HOLEN (Super-Mario-Style Eicher-Traktor Parcours)
// ===========================================================================

const PARCOURS_COURSES = [
  {
    id: 'streuobst',
    name: 'Bayerwald-Streuobstwiese',
    skyTop: '#0284c7',
    skyBot: '#bae6fd',
    hillColor: '#16a34a',
    groundTop: '#22c55e',
    groundBody: '#92400e',
    goalX: 2580,
    pits: [
      [560, 650],
      [1140, 1245],
      [1780, 1895],
    ],
    platforms: [
      { x: 340, y: 285, w: 130 },
      { x: 540, y: 250, w: 135 },
      { x: 860, y: 270, w: 150 },
      { x: 1125, y: 245, w: 145 },
      { x: 1470, y: 265, w: 140 },
      { x: 1765, y: 235, w: 155 },
      { x: 2100, y: 275, w: 140 },
    ],
    qBlocks: [
      { x: 390, y: 205, reward: 'coin' },
      { x: 920, y: 185, reward: 'wrench' },
      { x: 1525, y: 180, reward: 'pokeball' },
      { x: 2150, y: 190, reward: 'coin' },
    ],
    enemies: [
      { x: 470, minX: 390, maxX: 540, kind: 'hay' },
      { x: 780, minX: 680, maxX: 980, kind: 'hen' },
      { x: 1380, minX: 1270, maxX: 1620, kind: 'hay' },
      { x: 2020, minX: 1920, maxX: 2260, kind: 'hen' },
      { x: 2360, minX: 2260, maxX: 2470, kind: 'hay' },
    ],
  },
  {
    id: 'saegewerk',
    name: 'Sägewerk-Brücken & Holzstapel',
    skyTop: '#1d4ed8',
    skyBot: '#fde68a',
    hillColor: '#15803d',
    groundTop: '#d97706',
    groundBody: '#78350f',
    goalX: 2680,
    pits: [
      [490, 595],
      [990, 1115],
      [1540, 1665],
      [2040, 2155],
    ],
    platforms: [
      { x: 470, y: 275, w: 145 },
      { x: 720, y: 230, w: 130 },
      { x: 975, y: 260, w: 160 },
      { x: 1290, y: 225, w: 140 },
      { x: 1525, y: 255, w: 165 },
      { x: 1840, y: 220, w: 135 },
      { x: 2025, y: 265, w: 155 },
    ],
    qBlocks: [
      { x: 525, y: 190, reward: 'wrench' },
      { x: 1040, y: 175, reward: 'coin' },
      { x: 1590, y: 170, reward: 'pokeball' },
      { x: 2085, y: 180, reward: 'coin' },
    ],
    enemies: [
      { x: 380, minX: 280, maxX: 460, kind: 'hen' },
      { x: 830, minX: 640, maxX: 960, kind: 'hay' },
      { x: 1350, minX: 1160, maxX: 1500, kind: 'hen' },
      { x: 1820, minX: 1700, maxX: 2000, kind: 'hay' },
      { x: 2350, minX: 2190, maxX: 2520, kind: 'hay' },
    ],
  },
  {
    id: 'almweg',
    name: 'Steilhang-Almweg nach Hunding',
    skyTop: '#312e81',
    skyBot: '#fb923c',
    hillColor: '#065f46',
    groundTop: '#10b981',
    groundBody: '#57534e',
    goalX: 2740,
    pits: [
      [520, 635],
      [1050, 1180],
      [1620, 1755],
      [2160, 2275],
    ],
    platforms: [
      { x: 505, y: 265, w: 150 },
      { x: 785, y: 215, w: 130 },
      { x: 1035, y: 255, w: 165 },
      { x: 1360, y: 210, w: 145 },
      { x: 1605, y: 250, w: 170 },
      { x: 1930, y: 215, w: 140 },
      { x: 2145, y: 260, w: 155 },
    ],
    qBlocks: [
      { x: 560, y: 180, reward: 'wrench' },
      { x: 1100, y: 170, reward: 'pokeball' },
      { x: 1675, y: 165, reward: 'coin' },
      { x: 2205, y: 175, reward: 'coin' },
    ],
    enemies: [
      { x: 410, minX: 290, maxX: 490, kind: 'hay' },
      { x: 850, minX: 670, maxX: 1015, kind: 'hen' },
      { x: 1410, minX: 1210, maxX: 1585, kind: 'hay' },
      { x: 1950, minX: 1790, maxX: 2125, kind: 'hen' },
      { x: 2450, minX: 2310, maxX: 2600, kind: 'hay' },
    ],
  },
];

export function launchPatrickMarioParcours(container, player, deps = {}, onFinish = () => {}) {
  if (!container) return () => {};
  const CW = 840;
  const CH = 460;
  const GROUND_Y = 382;
  const sound = deps?.sound || null;
  const isAnni = player?.id === 'mausi';
  const hasHostAbort = Boolean(container.closest?.('.modal-card')?.querySelector?.('.minigame-abort-bar'));

  // Rotate across 3 distinct courses + scale physics/time by player stats!
  if (player && typeof player._patrickCourseIdx !== 'number') player._patrickCourseIdx = 0;
  const courseIdx =
    typeof deps?.courseIndex === 'number'
      ? Math.abs(Math.floor(deps.courseIndex)) % PARCOURS_COURSES.length
      : (player?._patrickCourseIdx ?? 0) % PARCOURS_COURSES.length;
  if (player) player._patrickCourseIdx = courseIdx + 1;
  const course = PARCOURS_COURSES[courseIdx];

  const kraft = clamp(Number(player?.stats?.kraft) || 42, 20, 100);
  const hirn = clamp(Number(player?.stats?.hirn) || 42, 20, 100);
  const charme = clamp(Number(player?.stats?.charme) || 42, 20, 100);
  const avgStat = (kraft + hirn + charme) / 3;

  // Higher stats make the parcours measurably more forgiving & agile!
  const jumpSpeed = 595 + kraft * 0.9;
  const enemySpeedScale = clamp(1.18 - avgStat * 0.004, 0.76, 1.15);
  let hearts = avgStat >= 65 ? 4 : 3;
  let timeLeft = 44 + Math.round(hirn * 0.14);

  let cleanedUp = false;
  let finished = false;
  let exitDispatched = false;
  let finishPayload = null;
  let readyOverlay = null;
  let resultOverlay = null;
  let rafId = 0;
  let lastT = performance.now();
  let animTime = 0;

  let score = 0;
  let wrenchShield = 0;
  let invulnTimer = 0;
  let gotPokeball = null;
  const wantBall = shouldSpawnRarePokeball(0.26);
  const ballKind = pickRarePokeballKind(0.3);

  const hero = {
    x: 90,
    y: GROUND_Y - 22,
    vx: 0,
    vy: 0,
    onGround: true,
    facing: 1,
    coyote: 0,
    checkpointX: 90,
  };

  let camX = 0;
  const keys = new Set();

  const qBlocks = course.qBlocks.map((b) => ({
    ...b,
    w: 38,
    h: 38,
    hit: false,
    bumpY: 0,
  }));

  const pickups = [];
  // Sprinkle golden coins along the course
  for (let cx = 220; cx < course.goalX - 160; cx += 165) {
    const overPit = course.pits.some(([a, b]) => cx >= a && cx <= b);
    pickups.push({
      x: cx,
      y: overPit ? 210 : GROUND_Y - 46,
      kind: 'coin',
      taken: false,
    });
  }

  const enemies = course.enemies.map((e, idx) => ({
    ...e,
    y: GROUND_Y - 18,
    vx: (idx % 2 === 0 ? -1 : 1) * (82 + idx * 9) * enemySpeedScale,
    alive: true,
  }));

  const alreadyInCrew = Boolean(player?.gangMembers?.includes?.('patrick'));
  const cleanTitle = alreadyInCrew ? 'Patricks Traktor-Parcours' : 'Patrick ins Team holen';

  const getBadges = () => {
    const progressPct = Math.min(100, Math.max(0, Math.round((hero.x / course.goalX) * 100)));
    const list = [
      { icon: '🚜', label: `${progressPct} % zum Eicher`, tone: progressPct >= 80 ? 'emerald' : 'amber' },
      { icon: '❤️', label: `${hearts} Herzen`, tone: hearts <= 1 ? 'coral' : 'emerald' },
      { icon: '⏱️', label: `${Math.max(0, Math.ceil(timeLeft))}s`, tone: timeLeft <= 9 ? 'coral' : 'ocean' },
    ];
    if (wrenchShield > 0) list.push({ icon: '🔧', label: 'SCHRAUBER-BOOST', tone: 'amber' });
    if (gotPokeball) list.push({ icon: '🔴', label: '+1 BALL', tone: 'coral' });
    return list;
  };

  container.innerHTML = '';
  const shell = mountComicStageShell(container, {
    title: `🚜 ${cleanTitle.toUpperCase()}`,
    subtitle: `${course.name} · Springe wie in Super Mario bis zum blau-roten Eicher-Traktor, wo Patrick wartet!`,
    portraitUrl: deps?.portraits?.patrick || '',
    badges: getBadges(),
    controlsHint: 'A / D oder ◀ / ▶: Laufen · W / ▲ / [LEERTASTE]: Springen (Gegner von oben plattmachen & ?-Blöcke anstoßen!)',
    accent: '#22c55e',
    hasHostAbort,
    onAbort: () =>
      completeOnce({
        won: false,
        score,
        headline: 'Traktor-Parcours abgebrochen',
        summary: 'Vor dem Eicher-Traktor umgekehrt.',
      }),
  });

  shell.stageEl.style.cssText =
    'padding:8px 12px; background:#090d16; display:flex; flex-direction:column; align-items:center; gap:6px;';
  shell.stageEl.innerHTML = `
    <div id="pmp-stage" style="position:relative; width:100%; max-width:${CW}px; display:flex; justify-content:center;">
      <canvas
        id="pmp-canvas"
        class="minigame-canvas"
        style="width:100%; max-width:${CW}px; height:auto; aspect-ratio:${CW} / ${CH}; border-radius:12px; border:3.5px solid ${INK}; box-shadow:6px 6px 0 ${INK}; display:block; background:#38bdf8;"
      ></canvas>
    </div>
  `;

  const stageWrap = shell.stageEl.querySelector('#pmp-stage');
  const canvas = shell.stageEl.querySelector('#pmp-canvas');
  const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2.5);
  canvas.width = Math.round(CW * dpr);
  canvas.height = Math.round(CH * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  readyOverlay = mountReadyOverlay(stageWrap, {
    title: cleanTitle,
    badge: `STRECKE ${courseIdx + 1}: ${course.name.toUpperCase()}`,
    playerColor: isAnni ? '#ec4899' : '#f59e0b',
    playerLabel: `${isAnni ? 'ANNI' : 'TOBI'} · ERREICHE PATRICK AM EICHER-TRAKTOR`,
    rewardText: alreadyInCrew ? '+4 Kraft, +180 € & ❤️' : '+4 Kraft & Patrick kommt ins Team!',
    accentColor: '#22c55e',
    controls: [
      'A / D oder ◀ / ▶: Laufen',
      'W / ▲ / LEERTASTE: Springen',
      '?-Blöcke von unten anstoßen!',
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
        won: false,
        score,
        courseId: course.id,
        headline: 'Parcours beendet',
        summary: 'Parcours beendet.',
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
      courseId: course.id,
      gotPokeball: won ? gotPokeball : null,
      headline: won ? '🚜 Eicher-Traktor erreicht!' : '🚜 Auf halber Strecke gestoppt',
      summary: `${msg}${ballNote}`,
    };
    won ? sound?.loveFanfare?.() : sound?.bump?.();
    resultOverlay = showCenteredResultOverlay(stageWrap, {
      won,
      stampText: won ? 'EICHER ERREICHT!' : 'STOLPERER!',
      summaryHtml: `${msg}${ballNote}`,
      exitBtnId: 'pmp-exit-btn',
      onExit: () => completeOnce(),
    });
  }

  function triggerJump() {
    if (finished || readyOverlay?.isWaiting()) return;
    if (hero.onGround || hero.coyote > 0) {
      hero.vy = -jumpSpeed;
      hero.onGround = false;
      hero.coyote = 0;
      sound?.tone?.(380, 0.07, 'triangle', 0.08, 660);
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
    keys.add(k);
    if ((k === ' ' || k === 'w' || k === 'arrowup') && !e.repeat) triggerJump();
  };
  const onKeyUp = (e) => keys.delete(e.key.toLowerCase());

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', triggerJump);

  function isOverPit(x) {
    return course.pits.some(([a, b]) => x > a + 8 && x < b - 8);
  }

  function hurtHero(reason) {
    if (invulnTimer > 0) return;
    if (wrenchShield > 0) {
      wrenchShield = 0;
      invulnTimer = 1.4;
      sound?.tone?.(300, 0.08, 'sawtooth', 0.08, 220);
      return;
    }
    hearts--;
    invulnTimer = 1.7;
    sound?.bump?.();
    if (hearts <= 0) {
      finishGame(false, reason);
    }
  }

  let lastBadgeKey = '';
  function syncBadges() {
    const key = `${Math.round(hero.x / 40)}:${hearts}:${Math.ceil(timeLeft)}:${wrenchShield > 0 ? 1 : 0}:${gotPokeball || ''}`;
    if (key !== lastBadgeKey) {
      lastBadgeKey = key;
      shell.setBadges(getBadges());
    }
  }

  function step(dt) {
    animTime += dt;
    if (finished || readyOverlay?.isWaiting()) return;

    timeLeft = Math.max(0, timeLeft - dt);
    if (wrenchShield > 0) wrenchShield = Math.max(0, wrenchShield - dt);
    if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);
    if (timeLeft <= 0) {
      finishGame(false, 'Die Sonne geht hinterm Bayerwald unter — nächstes Mal schneller zum Eicher sprinten!');
      return;
    }

    let move = 0;
    if (keys.has('a') || keys.has('arrowleft')) move -= 1;
    if (keys.has('d') || keys.has('arrowright')) move += 1;

    const runSpd = 278 * (wrenchShield > 0 ? 1.2 : 1);
    if (move !== 0) {
      hero.vx = move * runSpd;
      hero.facing = move;
    } else {
      hero.vx *= Math.exp(-12 * dt);
    }

    hero.x = Math.max(30, hero.x + hero.vx * dt);
    if (hero.x > 1300) hero.checkpointX = 1320;
    else if (hero.x > 700) hero.checkpointX = 720;

    const prevY = hero.y;
    hero.vy += 1420 * dt;
    hero.y += hero.vy * dt;

    if (hero.onGround) hero.coyote = 0.11;
    else hero.coyote = Math.max(0, hero.coyote - dt);
    hero.onGround = false;

    // Ground collision (unless over mud/creek pit!)
    if (!isOverPit(hero.x) && prevY <= GROUND_Y - 20 && hero.y >= GROUND_Y - 22 && hero.vy >= 0) {
      hero.y = GROUND_Y - 22;
      hero.vy = 0;
      hero.onGround = true;
    }

    // Timber / brick platforms (one-way from above)
    for (const pl of course.platforms) {
      if (
        hero.vy >= 0 &&
        prevY + 22 <= pl.y + 8 &&
        hero.y + 22 >= pl.y &&
        hero.x >= pl.x - 10 &&
        hero.x <= pl.x + pl.w + 10
      ) {
        hero.y = pl.y - 22;
        hero.vy = 0;
        hero.onGround = true;
      }
    }

    // ?-Werkzeugblöcke (head-bump from below OR land on top!)
    for (const qb of qBlocks) {
      if (qb.bumpY > 0) qb.bumpY = Math.max(0, qb.bumpY - dt * 45);
      // Land on top
      if (
        hero.vy >= 0 &&
        prevY + 22 <= qb.y + 6 &&
        hero.y + 22 >= qb.y &&
        hero.x >= qb.x - 12 &&
        hero.x <= qb.x + qb.w + 12
      ) {
        hero.y = qb.y - 22;
        hero.vy = 0;
        hero.onGround = true;
      }
      // Head-bump from below!
      if (
        hero.vy < 0 &&
        prevY - 22 >= qb.y + qb.h - 8 &&
        hero.y - 22 <= qb.y + qb.h + 4 &&
        hero.x >= qb.x - 10 &&
        hero.x <= qb.x + qb.w + 10
      ) {
        hero.y = qb.y + qb.h + 22;
        hero.vy = 110;
        qb.bumpY = 10;
        if (!qb.hit) {
          qb.hit = true;
          score += 100;
          if (qb.reward === 'wrench') {
            pickups.push({ x: qb.x + 19, y: qb.y - 24, kind: 'wrench', taken: false });
          } else if (qb.reward === 'pokeball' && wantBall && !gotPokeball) {
            pickups.push({ x: qb.x + 19, y: qb.y - 24, kind: 'pokeball', pokeballKind: ballKind, taken: false });
          } else {
            score += 80;
          }
          sound?.shinySparkle?.();
        } else {
          sound?.bump?.();
        }
      }
    }

    // Pit fall recovery
    if (hero.y > CH + 35) {
      hearts--;
      sound?.bump?.();
      if (hearts <= 0) {
        finishGame(false, 'In den Bayerwald-Bach geplumpst — alle Herzen aufgebraucht!');
        return;
      }
      hero.x = hero.checkpointX;
      hero.y = GROUND_Y - 90;
      hero.vx = 0;
      hero.vy = 0;
      invulnTimer = 1.6;
    }

    // Pickups
    for (const pk of pickups) {
      if (pk.taken) continue;
      if (Math.hypot(hero.x - pk.x, hero.y - pk.y) < 28) {
        pk.taken = true;
        if (pk.kind === 'wrench') {
          wrenchShield = 9.0;
          score += 160;
          sound?.shinySparkle?.();
        } else if (pk.kind === 'pokeball') {
          gotPokeball = pk.pokeballKind || 'pokeball';
          score += 250;
          sound?.shinySparkle?.();
        } else {
          score += 40;
          sound?.tone?.(780, 0.05, 'triangle', 0.06, 1040);
        }
      }
    }

    // Enemies (rolling hay bales & runaway barn hens — stomp from above like Goombas!)
    for (const en of enemies) {
      if (!en.alive) continue;
      en.x += en.vx * dt;
      if (en.x <= en.minX) {
        en.x = en.minX;
        en.vx = Math.abs(en.vx);
      } else if (en.x >= en.maxX) {
        en.x = en.maxX;
        en.vx = -Math.abs(en.vx);
      }

      if (Math.hypot(hero.x - en.x, hero.y - en.y) < 28) {
        if (hero.vy > 40 && hero.y < en.y - 6) {
          en.alive = false;
          hero.vy = -440;
          score += 130;
          sound?.tone?.(520, 0.07, 'triangle', 0.09, 860);
        } else {
          hurtHero('Vom rollenden Heuballen umgekegelt!');
          if (finished) return;
        }
      }
    }

    // Reached Patrick & the gleaming Eicher-Traktor!
    if (hero.x >= course.goalX - 38) {
      finishGame(
        true,
        `🚜 <strong>Eicher-Traktor auf „${course.name}“ erreicht!</strong> Patrick schwingt den Schraubenschlüssel (${score} Pkt.)!`
      );
      return;
    }

    camX = clamp(hero.x - CW * 0.34, 0, course.goalX - CW + 190);
    syncBadges();
  }

  function drawEicherTractorAndPatrick(gx, gy) {
    ctx.save();
    ctx.translate(gx, gy);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;

    // Classic Bavarian Eicher Tractor (Iconic Eicher Sky-Blue hood + Crimson wheel hubs!)
    // Engine hood & grille
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.roundRect(-52, -48, 66, 30, 6);
    ctx.fill();
    ctx.stroke();

    // Exhaust chimney puffing happy smoke rings
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-38, -72, 7, 24);
    ctx.strokeRect(-38, -72, 7, 24);
    const puff = (animTime * 22) % 24;
    ctx.fillStyle = 'rgba(248, 250, 252, 0.65)';
    ctx.beginPath();
    ctx.arc(-35 - puff * 0.3, -78 - puff, 5 + puff * 0.18, 0, Math.PI * 2);
    ctx.fill();

    // Rear fender & driver seat
    ctx.fillStyle = '#0369a1';
    ctx.beginPath();
    ctx.roundRect(8, -56, 36, 34, 8);
    ctx.fill();
    ctx.stroke();

    // Big rear tractor tire + crimson Eicher rim
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(26, -24, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(26, -24, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Front wheel + crimson rim
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(-36, -15, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(-36, -15, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.font = '900 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('EICHER', -18, -30);

    // Patrick waving happily beside his Eicher-Traktor!
    const wave = Math.sin(animTime * 8) * 0.35;
    ctx.translate(68, -22);
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.roundRect(-8, 2, 16, 20, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.roundRect(-10, -16, 20, 20, 5);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.translate(-10, -12);
    ctx.rotate(-2.3 + wave);
    ctx.fillStyle = '#f5cba7';
    ctx.beginPath();
    ctx.roundRect(-3, 0, 6, 14, 3);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#f5cba7';
    ctx.beginPath();
    ctx.arc(0, -25, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.arc(0, -27, 9.2, Math.PI, 0);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.font = '900 11px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText('PATRICK', 0, -40);
    ctx.restore();
  }

  function render() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Sky
    const sky = ctx.createLinearGradient(0, 0, 0, CH);
    sky.addColorStop(0, course.skyTop);
    sky.addColorStop(1, course.skyBot);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, CW, CH);

    // Parallax Bayerwald Rolling Hills
    ctx.fillStyle = course.hillColor;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    for (let hx = -((camX * 0.28) % 260) - 130; hx < CW + 260; hx += 240) {
      ctx.beginPath();
      ctx.arc(hx, GROUND_Y + 45, 155, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(-camX, 0);

    // Ground segments between creek/mud pits
    let segStart = 0;
    const allPits = [...course.pits, [course.goalX + 320, course.goalX + 360]];
    for (const [p1, p2] of allPits) {
      const w = p1 - segStart;
      if (w > 0) {
        ctx.fillStyle = course.groundBody;
        ctx.fillRect(segStart, GROUND_Y, w, CH - GROUND_Y);
        ctx.fillStyle = course.groundTop;
        ctx.fillRect(segStart, GROUND_Y, w, 16);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.strokeRect(segStart, GROUND_Y, w, CH - GROUND_Y + 4);
      }
      // Sparkling blue creek water in pit
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(p1, GROUND_Y + 26, p2 - p1, CH - GROUND_Y);
      segStart = p2;
    }

    // Platforms
    for (const pl of course.platforms) {
      ctx.fillStyle = '#d97706';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.roundRect(pl.x, pl.y, pl.w, 18, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(pl.x + 8, pl.y + 4, pl.w - 16, 4);
    }

    // ?-Werkzeugblöcke
    for (const qb of qBlocks) {
      const by = qb.y - qb.bumpY;
      ctx.fillStyle = qb.hit ? '#94a3b8' : '#facc15';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(qb.x, by, qb.w, qb.h, 6);
      ctx.fill();
      ctx.stroke();
      if (!qb.hit) {
        ctx.fillStyle = INK;
        ctx.font = '900 20px "Space Grotesk", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('?', qb.x + qb.w / 2, by + 26);
      }
    }

    // Pickups
    for (const pk of pickups) {
      if (pk.taken) continue;
      if (pk.kind === 'pokeball') {
        drawPopArtPokeballPickup(ctx, pk.x, pk.y, 13, pk.pokeballKind, animTime);
      } else if (pk.kind === 'wrench') {
        ctx.save();
        ctx.translate(pk.x, pk.y + Math.sin(animTime * 6) * 3);
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🔧', 0, 4);
        ctx.restore();
      } else {
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(pk.x, pk.y + Math.sin(animTime * 5 + pk.x) * 2.5, 8, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Enemies (Hay-Bale Rollers & Barn Hens)
    for (const en of enemies) {
      if (!en.alive) continue;
      ctx.save();
      ctx.translate(en.x, en.y);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      if (en.kind === 'hay') {
        ctx.rotate(animTime * (en.vx >= 0 ? 5 : -5));
        ctx.fillStyle = '#eab308';
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 1.4);
        ctx.stroke();
      } else {
        ctx.scale(en.vx >= 0 ? 1 : -1, 1);
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.ellipse(0, 2, 14, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(5, -9, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(13, -1);
        ctx.lineTo(20, 2);
        ctx.lineTo(13, 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Goal: Checkered Flag + Gleaming Eicher-Traktor + Waving Patrick!
    drawEicherTractorAndPatrick(course.goalX + 28, GROUND_Y);

    // Running Hero (Tobi or Anni!)
    ctx.save();
    ctx.translate(hero.x, hero.y);
    if (invulnTimer > 0 && Math.floor(animTime * 14) % 2 === 0) ctx.globalAlpha = 0.5;
    ctx.scale(hero.facing, 1);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;

    if (wrenchShield > 0) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, -4, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = INK;
    }

    const stride = hero.onGround && Math.abs(hero.vx) > 15 ? Math.sin(animTime * 16) * 6 : 3;
    ctx.fillStyle = isAnni ? '#475569' : '#1d4ed8';
    ctx.fillRect(-6 - stride * 0.4, 8, 6, 14);
    ctx.strokeRect(-6 - stride * 0.4, 8, 6, 14);
    ctx.fillRect(1 + stride * 0.4, 8, 6, 14);
    ctx.strokeRect(1 + stride * 0.4, 8, 6, 14);

    if (isAnni) {
      // Shoulder-length chestnut hair
      ctx.fillStyle = '#5c3317';
      ctx.beginPath();
      ctx.roundRect(-10, -24, 18, 17, 5);
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = isAnni ? '#ec4899' : '#f59e0b';
    ctx.beginPath();
    ctx.roundRect(-8, -10, 16, 19, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f5cba7';
    ctx.beginPath();
    ctx.arc(0, -19, 8.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (!isAnni) {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(0, -21, 9, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(2, -22, 10, 3);
    }
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(3.5, -19, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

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
    window.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('pointerdown', triggerJump);
  }

  window.__PLF_PATRICK_STATE__ = () => ({
    finished,
    courseId: course.id,
    courseName: course.name,
    heroX: hero.x,
    goalX: course.goalX,
    hearts,
    timeLeft,
    score,
    gotPokeball,
    readyWaiting: Boolean(readyOverlay?.isWaiting()),
    hasExitBtn: Boolean(container.querySelector('#pmp-exit-btn')),
    reachEicherNow: () => {
      hero.x = course.goalX;
      finishGame(true, `🚜 Eicher-Traktor auf „${course.name}“ erreicht!`);
    },
  });

  render();
  rafId = requestAnimationFrame(loop);
  return cleanup;
}

// ===========================================================================
// 2. GEFÜHLSKNOTEN ENTWIRREN (Variant 1: Fixed 4x3 Slot Node-Swap at Iceberg)
// ===========================================================================

const EMOTION_NODES = [
  { id: 'naehe', label: 'Nähe', color: '#fb7185' },
  { id: 'freiheit', label: 'Freiheit', color: '#38bdf8' },
  { id: 'ordnung', label: 'Ordnung', color: '#facc15' },
  { id: 'stolz', label: 'Stolz', color: '#f97316' },
  { id: 'ruhe', label: 'Ruhe', color: '#34d399' },
  { id: 'vertrauen', label: 'Vertrauen', color: '#60a5fa' },
  { id: 'leidenschaft', label: 'Leidenschaft', color: '#e11d48' },
  { id: 'humor', label: 'Humor', color: '#a78bfa' },
  { id: 'ehrlichkeit', label: 'Ehrlichkeit', color: '#2dd4bf' },
];

// Clean outer + mid planar edges on a 4x3 slot layout (guaranteed 0 crossings in home configuration!)
// Home slot mapping for the 9 nodes on the 4x3 grid (slots 0..11; slots 5, 6, 9 start FREE!):
// Row 0: [0: Nähe] --- [1: Vertrauen] --- [2: Freiheit] --- [3: Humor]
// Row 1: [4: Leidenschaft]   [5: FREI]    [6: FREI]         [7: Ordnung]
// Row 2: [8: Ehrlichkeit]    [9: FREI]    [10: Ruhe]  ---   [11: Stolz]
const HOME_SLOTS = [0, 2, 7, 11, 10, 1, 4, 3, 8];
const PLANAR_EDGES = [
  [0, 5], // Nähe - Vertrauen (slots 0 - 1)
  [5, 1], // Vertrauen - Freiheit (slots 1 - 2)
  [1, 7], // Freiheit - Humor (slots 2 - 3)
  [7, 2], // Humor - Ordnung (slots 3 - 7)
  [2, 3], // Ordnung - Stolz (slots 7 - 11)
  [3, 4], // Stolz - Ruhe (slots 11 - 10)
  [4, 8], // Ruhe - Ehrlichkeit (slots 10 - 8)
  [8, 6], // Ehrlichkeit - Leidenschaft (slots 8 - 4)
  [6, 0], // Leidenschaft - Nähe (slots 4 - 0)
  [5, 8], // Vertrauen - Ehrlichkeit (slots 1 - 8)
  [1, 4], // Freiheit - Ruhe (slots 2 - 10)
];

function ccw(ax, ay, bx, by, cx, cy) {
  return (cy - ay) * (bx - ax) - (by - ay) * (cx - ax);
}

function segmentsCross(p1, p2, p3, p4) {
  // Proper interior crossing check (collinear or shared endpoints do NOT count as crossings)
  const d1 = ccw(p3.x, p3.y, p4.x, p4.y, p1.x, p1.y);
  const d2 = ccw(p3.x, p3.y, p4.x, p4.y, p2.x, p2.y);
  const d3 = ccw(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);
  const d4 = ccw(p1.x, p1.y, p2.x, p2.y, p4.x, p4.y);
  if (((d1 > 1e-4 && d2 < -1e-4) || (d1 < -1e-4 && d2 > 1e-4)) && ((d3 > 1e-4 && d4 < -1e-4) || (d3 < -1e-4 && d4 > 1e-4))) {
    return true;
  }
  // Check collinear overlapping segment (when 3 nodes lie on exact same row/col)
  if (Math.abs(d1) <= 1e-4 && Math.abs(d2) <= 1e-4 && Math.abs(d3) <= 1e-4 && Math.abs(d4) <= 1e-4) {
    const min1X = Math.min(p1.x, p2.x) + 2;
    const max1X = Math.max(p1.x, p2.x) - 2;
    const min2X = Math.min(p3.x, p4.x) + 2;
    const max2X = Math.max(p3.x, p4.x) - 2;
    const min1Y = Math.min(p1.y, p2.y) + 2;
    const max1Y = Math.max(p1.y, p2.y) - 2;
    const min2Y = Math.min(p3.y, p4.y) + 2;
    const max2Y = Math.max(p3.y, p4.y) - 2;
    const overlapX = Math.max(min1X, min2X) <= Math.min(max1X, max2X) + 4;
    const overlapY = Math.max(min1Y, min2Y) <= Math.min(max1Y, max2Y) + 4;
    if (overlapX && overlapY) return true;
  }
  return false;
}

export function launchGefuehlsknotenMini(container, player, deps = {}, onFinish = () => {}) {
  if (!container) return () => {};
  const CW = 820;
  const CH = 480;
  const COLS = 4;
  const ROWS = 3;
  const sound = deps?.sound || null;
  const hasHostAbort = Boolean(container.closest?.('.modal-card')?.querySelector?.('.minigame-abort-bar'));

  // 4x3 fixed anchor coordinates curved slightly around the central Iceberg so no 3 non-adjacent slots are accidentally collinear!
  const slotCoords = [];
  const xs = [132, 316, 504, 688];
  const ys = [92, 244, 396];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const bowY = (c === 1 || c === 2) ? (r === 0 ? -18 : r === 2 ? 18 : (c === 1 ? -14 : 14)) : 0;
      const bowX = r === 1 ? (c === 0 ? -16 : c === 3 ? 16 : 0) : 0;
      slotCoords.push({ x: xs[c] + bowX, y: ys[r] + bowY, c, r });
    }
  }

  // slotNode[slotIndex] = nodeIndex (0..8) or -1 (free slot!)
  const slotNode = new Array(12).fill(-1);
  EMOTION_NODES.forEach((_, nIdx) => {
    slotNode[HOME_SLOTS[nIdx]] = nIdx;
  });

  function getNodeSlotMap() {
    const map = new Array(EMOTION_NODES.length).fill(0);
    for (let s = 0; s < slotNode.length; s++) {
      if (slotNode[s] >= 0) map[slotNode[s]] = s;
    }
    return map;
  }

  function computeCrossings() {
    const nodeSlot = getNodeSlotMap();
    const crossedEdgeSet = new Set();
    let count = 0;
    for (let i = 0; i < PLANAR_EDGES.length; i++) {
      const [a1, b1] = PLANAR_EDGES[i];
      for (let j = i + 1; j < PLANAR_EDGES.length; j++) {
        const [a2, b2] = PLANAR_EDGES[j];
        if (a1 === a2 || a1 === b2 || b1 === a2 || b1 === b2) continue;
        const p1 = slotCoords[nodeSlot[a1]];
        const p2 = slotCoords[nodeSlot[b1]];
        const p3 = slotCoords[nodeSlot[a2]];
        const p4 = slotCoords[nodeSlot[b2]];
        if (segmentsCross(p1, p2, p3, p4)) {
          count++;
          crossedEdgeSet.add(i);
          crossedEdgeSet.add(j);
        }
      }
    }
    return { count, crossedEdgeSet };
  }

  // Scramble from the guaranteed 0-crossing layout until we have 4..8 crossings!
  for (let attempt = 0; attempt < 30; attempt++) {
    for (let k = 0; k < 5; k++) {
      const s1 = Math.floor(Math.random() * 12);
      const s2 = (s1 + 3 + Math.floor(Math.random() * 8)) % 12;
      const tmp = slotNode[s1];
      slotNode[s1] = slotNode[s2];
      slotNode[s2] = tmp;
    }
    const { count } = computeCrossings();
    if (count >= 4 && count <= 9) break;
  }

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
  let cursorSlot = 0;
  let heldSlot = -1;
  let moves = 0;

  const getBadges = () => {
    const { count } = computeCrossings();
    return [
      { icon: '🪢', label: `Knoten: ${count}`, tone: count === 0 ? 'emerald' : 'coral' },
      { icon: '🔄', label: `${moves} Züge`, tone: 'ocean' },
      { icon: '⏱️', label: `${Math.max(0, Math.ceil(timeLeft))}s`, tone: timeLeft <= 12 ? 'coral' : 'amber' },
    ];
  };

  container.innerHTML = '';
  const shell = mountComicStageShell(container, {
    title: '🧊 GEFÜHLSKNOTEN ENTWIRREN',
    subtitle: 'Airbnb & Therapie Glockenbach · Tausche die Gefühlsknoten auf dem 4×3-Raster rund um den Eisberg bis auf 0 Kreuzungen!',
    badges: getBadges(),
    controlsHint: 'WASD / Pfeiltasten: Von Slot zu Slot springen · [LEERTASTE] / [ENTER] / Klick: Knoten anheben & auf freien Slot oder anderen Knoten tauschen!',
    accent: '#38bdf8',
    hasHostAbort,
    onAbort: () =>
      completeOnce({
        won: computeCrossings().count === 0,
        moves,
        summary: 'Therapie-Sitzung abgebrochen.',
      }),
  });

  shell.stageEl.style.cssText =
    'padding:8px 12px; background:#090d16; display:flex; flex-direction:column; align-items:center; gap:6px;';
  shell.stageEl.innerHTML = `
    <div id="gk-stage" style="position:relative; width:100%; max-width:${CW}px; display:flex; justify-content:center;">
      <canvas
        id="gk-canvas"
        class="minigame-canvas"
        style="width:100%; max-width:${CW}px; height:auto; aspect-ratio:${CW} / ${CH}; border-radius:12px; border:3.5px solid ${INK}; box-shadow:6px 6px 0 ${INK}; display:block; background:#0c4a6e; cursor:pointer;"
      ></canvas>
    </div>
  `;

  const stageWrap = shell.stageEl.querySelector('#gk-stage');
  const canvas = shell.stageEl.querySelector('#gk-canvas');
  const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2.5);
  canvas.width = Math.round(CW * dpr);
  canvas.height = Math.round(CH * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  readyOverlay = mountReadyOverlay(stageWrap, {
    title: 'Gefühlsknoten entwirren',
    badge: 'EISBERG-PUZZLE · 4×3 RASTER',
    playerColor: '#38bdf8',
    playerLabel: 'WASD / PFEILE + LEERTASTE: KNOTEN TAUSCHEN BIS 0 KREUZUNGEN',
    rewardText: '+4 Charme, +4 Hirn & +200 ❤️',
    accentColor: '#38bdf8',
    controls: [
      'WASD / Pfeiltasten: Slot auf 4×3-Raster wählen',
      'LEERTASTE / ENTER / Klick: Knoten aufnehmen & tauschen',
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
        won: computeCrossings().count === 0,
        moves,
        summary: 'Gefühlsknoten-Sitzung beendet.',
      };
    cleanup();
    onFinish?.(p);
  }

  function finishGame(won, msg) {
    if (finished) return;
    finished = true;
    readyOverlay?.destroy();
    finishPayload = { won, moves, crossingsLeft: computeCrossings().count, summary: msg };
    won ? sound?.loveFanfare?.() : sound?.bump?.();
    resultOverlay = showCenteredResultOverlay(stageWrap, {
      won,
      stampText: won ? 'KLARHEIT & NÄHE!' : 'NOCH VERKNOTET',
      summaryHtml: msg,
      exitBtnId: 'gk-exit-btn',
      onExit: () => completeOnce(),
    });
  }

  function interactSlot(slot) {
    if (finished || readyOverlay?.isWaiting()) return;
    cursorSlot = slot;
    if (heldSlot === -1) {
      if (slotNode[slot] === -1) {
        sound?.bump?.();
        return;
      }
      heldSlot = slot;
      sound?.click?.();
    } else if (heldSlot === slot) {
      heldSlot = -1;
      sound?.click?.();
    } else {
      const tmp = slotNode[heldSlot];
      slotNode[heldSlot] = slotNode[slot];
      slotNode[slot] = tmp;
      heldSlot = -1;
      moves++;
      sound?.tone?.(520, 0.06, 'triangle', 0.08, 820);
      shell.setBadges(getBadges());
      if (computeCrossings().count === 0) {
        finishGame(
          true,
          `🧊✨ <strong>Alle Gefühlsknoten am Eisberg entwirrt!</strong> 0 Kreuzungen nach ${moves} Zügen — pure Harmonie!`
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
    else if (k === ' ' || k === 'enter') interactSlot(cursorSlot);
  };

  const onPointerDown = (e) => {
    if (finished || readyOverlay?.isWaiting()) return;
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * CW;
    const my = ((e.clientY - rect.top) / rect.height) * CH;
    let best = -1;
    let bestD = 58;
    for (let i = 0; i < slotCoords.length; i++) {
      const d = Math.hypot(mx - slotCoords[i].x, my - slotCoords[i].y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best >= 0) interactSlot(best);
  };

  window.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('pointerdown', onPointerDown);

  function render() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Upper warm sunlit therapy horizon & lower deep subconscious ocean
    const waterY = 188;
    const sky = ctx.createLinearGradient(0, 0, 0, waterY);
    sky.addColorStop(0, '#0f172a');
    sky.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, CW, waterY);

    const sea = ctx.createLinearGradient(0, waterY, 0, CH);
    sea.addColorStop(0, '#0369a1');
    sea.addColorStop(0.5, '#0c4a6e');
    sea.addColorStop(1, '#082f49');
    ctx.fillStyle = sea;
    ctx.fillRect(0, waterY, CW, CH - waterY);

    // Psychological Iceberg in the center (15% visible tip above water, 85% glowing deep crystal below!)
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    // Tip above water
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.moveTo(CW * 0.5 - 64, waterY);
    ctx.lineTo(CW * 0.5 - 24, waterY - 62);
    ctx.lineTo(CW * 0.5 + 8, waterY - 78);
    ctx.lineTo(CW * 0.5 + 42, waterY - 46);
    ctx.lineTo(CW * 0.5 + 68, waterY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Deep submerged iceberg mass
    ctx.fillStyle = 'rgba(56, 189, 248, 0.26)';
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(CW * 0.5 - 64, waterY);
    ctx.lineTo(CW * 0.5 - 128, waterY + 95);
    ctx.lineTo(CW * 0.5 - 76, waterY + 218);
    ctx.lineTo(CW * 0.5 + 14, waterY + 244);
    ctx.lineTo(CW * 0.5 + 116, waterY + 184);
    ctx.lineTo(CW * 0.5 + 124, waterY + 78);
    ctx.lineTo(CW * 0.5 + 68, waterY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Animated waterline wave
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let wx = 0; wx <= CW; wx += 20) {
      const wy = waterY + Math.sin(wx * 0.025 + animTime * 2.5) * 3;
      wx === 0 ? ctx.moveTo(wx, wy) : ctx.lineTo(wx, wy);
    }
    ctx.stroke();
    ctx.restore();

    // Relationship threads between emotion nodes
    const { crossedEdgeSet } = computeCrossings();
    const nodeSlot = getNodeSlotMap();
    for (let i = 0; i < PLANAR_EDGES.length; i++) {
      const [a, b] = PLANAR_EDGES[i];
      const p1 = slotCoords[nodeSlot[a]];
      const p2 = slotCoords[nodeSlot[b]];
      const crossed = crossedEdgeSet.has(i);

      ctx.save();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      ctx.strokeStyle = crossed ? '#fb7185' : '#34d399';
      ctx.lineWidth = 3.8;
      if (crossed) ctx.setLineDash([9, 5]);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
      ctx.restore();
    }

    // 12 Fixed 4x3 Anchor Slots & 9 Emotion Nodes
    for (let s = 0; s < slotCoords.length; s++) {
      const pt = slotCoords[s];
      const nIdx = slotNode[s];
      const isCursor = s === cursorSlot;
      const isHeld = s === heldSlot;

      ctx.save();
      ctx.translate(pt.x, pt.y);

      if (nIdx === -1) {
        // Empty anchor ring slot
        ctx.fillStyle = isCursor ? 'rgba(56, 189, 248, 0.28)' : 'rgba(15, 23, 42, 0.55)';
        ctx.strokeStyle = isCursor ? '#fde047' : '#64748b';
        ctx.lineWidth = isCursor ? 3.5 : 2.2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '800 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('FREI', 0, 3.5);
      } else {
        const node = EMOTION_NODES[nIdx];
        const lift = isHeld ? -7 + Math.sin(animTime * 8) * 2.5 : 0;
        ctx.translate(0, lift);

        if (isHeld || isCursor) {
          ctx.fillStyle = isHeld ? 'rgba(250, 204, 21, 0.45)' : 'rgba(56, 189, 248, 0.32)';
          ctx.beginPath();
          ctx.roundRect(-54, -25, 108, 50, 25);
          ctx.fill();
        }

        ctx.fillStyle = node.color;
        ctx.strokeStyle = isHeld ? '#fde047' : INK;
        ctx.lineWidth = isHeld ? 4 : 3;
        ctx.beginPath();
        ctx.roundRect(-48, -20, 96, 40, 20);
        ctx.fill();
        ctx.stroke();

        if (isCursor && !isHeld) {
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 3;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.roundRect(-52, -24, 104, 48, 24);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        ctx.fillStyle = INK;
        ctx.font = '900 12.5px "Space Grotesk", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(node.label, 0, 4.5);
      }
      ctx.restore();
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
        const { count } = computeCrossings();
        finishGame(count <= 1, count <= 1 ? '🧊 Fast alle Knoten gelöst — tiefe Erkenntnis!' : `⏱️ Sitzung vorbei (noch ${count} Kreuzungen offen)!`);
      }
      shell.setBadges(getBadges());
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

  window.__PLF_GEFUEHLSKNOTEN_STATE__ = () => ({
    finished,
    crossings: computeCrossings().count,
    moves,
    cursorSlot,
    heldSlot,
    timeLeft,
    readyWaiting: Boolean(readyOverlay?.isWaiting()),
    hasExitBtn: Boolean(container.querySelector('#gk-exit-btn')),
    solveNow: () => {
      slotNode.fill(-1);
      EMOTION_NODES.forEach((_, idx) => {
        slotNode[HOME_SLOTS[idx]] = idx;
      });
      finishGame(true, '🧊 Alle Gefühlsknoten auf 0 Kreuzungen entwirrt!');
    },
  });

  render();
  rafId = requestAnimationFrame(loop);
  return cleanup;
}

// ===========================================================================
// 3. CONTAINER-KUNSTWERK (Pop-Art 3-Layer Stencil & Spray Mural at Bahnwärter)
// ===========================================================================

export function launchContainerKunstwerkMini(container, player, deps = {}, onFinish = () => {}) {
  if (!container) return () => {};
  const CW = 820;
  const CH = 470;
  const sound = deps?.sound || null;
  const hasHostAbort = Boolean(container.closest?.('.modal-card')?.querySelector?.('.minigame-abort-bar'));

  // 3 Stencil Layers on the shipping container: Base Sunburst, Pop-Art Heart, Crown & Highlights
  const layers = [
    { name: 'Schablone 1: Türkis-Sonne', color: '#2dd4bf', points: [] },
    { name: 'Schablone 2: Pop-Art-Herz', color: '#f43f5e', points: [] },
    { name: 'Schablone 3: Goldene Krone', color: '#facc15', points: [] },
  ];

  // Populate dense target checkpoints per stencil layer
  for (let a = 0; a < Math.PI * 2; a += 0.35) {
    layers[0].points.push({ x: CW * 0.5 + Math.cos(a) * 115, y: 248 + Math.sin(a) * 86, filled: 0 });
  }
  for (let t = 0; t < Math.PI * 2; t += 0.26) {
    const hx = 16 * Math.pow(Math.sin(t), 3);
    const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    layers[1].points.push({ x: CW * 0.5 + hx * 5.8, y: 252 + hy * 5.4, filled: 0 });
  }
  for (const [ox, oy] of [
    [-70, -108], [-50, -142], [-25, -116], [0, -152], [25, -116], [50, -142], [70, -108], [-40, -104], [0, -104], [40, -104],
  ]) {
    layers[2].points.push({ x: CW * 0.5 + ox, y: 252 + oy, filled: 0 });
  }

  let layerIdx = 0;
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
  let pressure = 100;
  const nozzle = { x: CW * 0.5, y: 248, spraying: false };
  const keys = new Set();
  const paintSplats = [];

  function layerCoverage(idx) {
    const pts = layers[idx].points;
    const sum = pts.reduce((acc, p) => acc + Math.min(1, p.filled), 0);
    return pts.length > 0 ? sum / pts.length : 1;
  }

  const getBadges = () => [
    { icon: '🎨', label: `Ebene ${Math.min(3, layerIdx + 1)} / 3`, tone: 'ocean' },
    { icon: '✨', label: `${Math.round(layerCoverage(Math.min(2, layerIdx)) * 100)} % Deckung`, tone: 'emerald' },
    { icon: '🥫', label: `Druck: ${Math.round(pressure)}%`, tone: pressure < 25 ? 'coral' : 'amber' },
    { icon: '⏱️', label: `${Math.max(0, Math.ceil(timeLeft))}s`, tone: timeLeft <= 8 ? 'coral' : 'dark' },
  ];

  container.innerHTML = '';
  const shell = mountComicStageShell(container, {
    title: '🎨 CONTAINER-KUNSTWERK',
    subtitle: 'Bahnwärter Thiel · Sprühe alle 3 Pop-Art-Schablonen auf den rostigen Frachtcontainer!',
    badges: getBadges(),
    controlsHint: 'Maus oder WASD/Pfeile: Sprühdüse führen · [LEERTASTE] / Klick halten: Sprühen · [R]: Dose schütteln (Druck 100 %)!',
    accent: '#f43f5e',
    hasHostAbort,
    onAbort: () =>
      completeOnce({
        won: layerIdx >= 2 && layerCoverage(2) >= 0.75,
        summary: 'Graffiti-Session abgebrochen.',
      }),
  });

  shell.stageEl.style.cssText =
    'padding:8px 12px; background:#090d16; display:flex; flex-direction:column; align-items:center; gap:6px;';
  shell.stageEl.innerHTML = `
    <div id="ck-stage" style="position:relative; width:100%; max-width:${CW}px; display:flex; justify-content:center;">
      <canvas
        id="ck-canvas"
        class="minigame-canvas"
        style="width:100%; max-width:${CW}px; height:auto; aspect-ratio:${CW} / ${CH}; border-radius:12px; border:3.5px solid ${INK}; box-shadow:6px 6px 0 ${INK}; display:block; background:#134e4a; cursor:crosshair;"
      ></canvas>
    </div>
  `;

  const stageWrap = shell.stageEl.querySelector('#ck-stage');
  const canvas = shell.stageEl.querySelector('#ck-canvas');
  const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2.5);
  canvas.width = Math.round(CW * dpr);
  canvas.height = Math.round(CH * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  readyOverlay = mountReadyOverlay(stageWrap, {
    title: 'Container-Kunstwerk',
    badge: '3 POP-ART-SCHABLONEN',
    playerColor: '#f43f5e',
    playerLabel: 'SPRÜHE DIE LEUCHTENDEN SCHABLONEN-PUNKTE AUS',
    rewardText: '+6 Charme & +110 ❤️',
    accentColor: '#f43f5e',
    controls: [
      'Maus oder WASD/Pfeile: Düse bewegen',
      'Klick / LEERTASTE halten: Farbe sprühen',
      '[R]-Taste: Spraydose schütteln',
    ],
    onStart: () => {
      lastT = performance.now();
    },
  });

  function completeOnce(override = null) {
    if (exitDispatched) return;
    exitDispatched = true;
    const p = override || finishPayload || { won: layerIdx >= 3, summary: 'Container-Kunstwerk vollendet!' };
    cleanup();
    onFinish?.(p);
  }

  function finishGame(won, msg) {
    if (finished) return;
    finished = true;
    readyOverlay?.destroy();
    finishPayload = { won, layersCompleted: layerIdx, summary: msg };
    won ? sound?.loveFanfare?.() : sound?.bump?.();
    resultOverlay = showCenteredResultOverlay(stageWrap, {
      won,
      stampText: won ? 'MEISTER-MURAL!' : 'FARBE LEER',
      summaryHtml: msg,
      exitBtnId: 'ck-exit-btn',
      onExit: () => completeOnce(),
    });
  }

  const shakeCan = () => {
    pressure = 100;
    sound?.tone?.(420, 0.06, 'triangle', 0.08, 720);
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
    keys.add(k);
    if (k === ' ') nozzle.spraying = true;
    if (k === 'r') shakeCan();
  };
  const onKeyUp = (e) => {
    const k = e.key.toLowerCase();
    keys.delete(k);
    if (k === ' ') nozzle.spraying = false;
  };

  const updatePointer = (e) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0) {
      nozzle.x = clamp(((e.clientX - rect.left) / rect.width) * CW, 90, CW - 90);
      nozzle.y = clamp(((e.clientY - rect.top) / rect.height) * CH, 65, CH - 55);
    }
  };
  const onPointerDown = (e) => {
    if (finished || readyOverlay?.isWaiting()) return;
    updatePointer(e);
    nozzle.spraying = true;
  };
  const onPointerMove = (e) => {
    if (!finished && !readyOverlay?.isWaiting()) updatePointer(e);
  };
  const onPointerUp = () => {
    nozzle.spraying = false;
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);

  function step(dt) {
    animTime += dt;
    if (finished || readyOverlay?.isWaiting()) return;

    timeLeft = Math.max(0, timeLeft - dt);
    if (timeLeft <= 0) {
      const won = layerIdx >= 2;
      finishGame(won, won ? '🎨 Dein Pop-Art-Herz leuchtet über den ganzen Bahnwärter Thiel!' : '⏱️ Die Nachtschicht schließt das Containerdorf!');
      return;
    }

    let dx = 0;
    let dy = 0;
    if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
    if (keys.has('d') || keys.has('arrowright')) dx += 1;
    if (keys.has('w') || keys.has('arrowup')) dy -= 1;
    if (keys.has('s') || keys.has('arrowdown')) dy += 1;
    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy) || 1;
      nozzle.x = clamp(nozzle.x + (dx / len) * 310 * dt, 90, CW - 90);
      nozzle.y = clamp(nozzle.y + (dy / len) * 310 * dt, 65, CH - 55);
    }

    if (nozzle.spraying && layerIdx < layers.length) {
      pressure = Math.max(12, pressure - 16 * dt);
      const cur = layers[layerIdx];
      const sprayRadius = 26 + (pressure / 100) * 14;

      if (paintSplats.length < 420 && Math.random() < 0.85) {
        paintSplats.push({
          x: nozzle.x + (Math.random() - 0.5) * sprayRadius,
          y: nozzle.y + (Math.random() - 0.5) * sprayRadius,
          r: 5 + Math.random() * 9,
          color: cur.color,
        });
      }

      for (const pt of cur.points) {
        if (Math.hypot(nozzle.x - pt.x, nozzle.y - pt.y) <= sprayRadius + 10) {
          pt.filled = Math.min(1, pt.filled + dt * 3.4 * (pressure / 80));
        }
      }

      if (layerCoverage(layerIdx) >= 0.88) {
        layerIdx++;
        pressure = 100;
        sound?.shinySparkle?.();
        if (layerIdx >= layers.length) {
          finishGame(true, '🎨✨ <strong>Alle 3 Pop-Art-Schablonen perfekt gesprüht!</strong> Der Frachtcontainer glänzt!');
          return;
        }
      }
    } else {
      pressure = Math.min(100, pressure + 22 * dt);
    }

    shell.setBadges(getBadges());
  }

  function render() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Night sky & fairy lights at Bahnwärter Thiel
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, CW, CH);

    // Corrugated steel shipping container wall
    const cx = 74;
    const cy = 54;
    const cw = CW - 148;
    const ch = CH - 92;
    ctx.fillStyle = '#115e59';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(cx, cy, cw, ch, 10);
    ctx.fill();
    ctx.stroke();

    // Vertical corrugated steel ribs
    for (let rx = cx + 22; rx < cx + cw - 12; rx += 26) {
      ctx.fillStyle = 'rgba(9, 13, 22, 0.22)';
      ctx.fillRect(rx, cy + 8, 9, ch - 16);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(rx + 9, cy + 8, 4, ch - 16);
    }

    // Fairy-light string above container
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(40, 26);
    ctx.quadraticCurveTo(CW * 0.5, 52, CW - 40, 26);
    ctx.stroke();
    for (let i = 1; i <= 11; i++) {
      const t = i / 12;
      const lx = 40 + (CW - 80) * t;
      const ly = 26 + 4 * t * (1 - t) * 26;
      ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#f472b6';
      ctx.beginPath();
      ctx.arc(lx, ly + 4, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sprayed Pop-Art paint splats
    for (const sp of paintSplats) {
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Completed stencil crisp comic outlines
    for (let l = 0; l < layerIdx; l++) {
      const pts = layers[l].points;
      ctx.fillStyle = layers[l].color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      for (const p of pts) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Active stencil target guide dots
    if (layerIdx < layers.length) {
      const cur = layers[layerIdx];
      for (const p of cur.points) {
        ctx.save();
        ctx.fillStyle = p.filled >= 0.85 ? cur.color : 'rgba(255,255,255,0.16)';
        ctx.strokeStyle = p.filled >= 0.85 ? INK : cur.color;
        ctx.lineWidth = 2.4;
        if (p.filled < 0.85) ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // Spray-can cursor & nozzle mist
    ctx.save();
    ctx.translate(nozzle.x, nozzle.y);
    if (nozzle.spraying) {
      ctx.fillStyle = 'rgba(254, 240, 138, 0.25)';
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.stroke();

    // Pop-Art aerosol can tilted below cursor
    ctx.translate(20, 26);
    ctx.rotate(-0.25);
    ctx.fillStyle = layers[Math.min(2, layerIdx)].color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(-11, -14, 22, 34, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-7, -21, 14, 7);
    ctx.strokeRect(-7, -21, 14, 7);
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
    window.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
  }

  window.__PLF_GRAFFITI_STATE__ = () => ({
    finished,
    layerIdx,
    coverage: layerCoverage(Math.min(2, layerIdx)),
    pressure,
    timeLeft,
    readyWaiting: Boolean(readyOverlay?.isWaiting()),
    hasExitBtn: Boolean(container.querySelector('#ck-exit-btn')),
    completeNow: () => {
      layerIdx = 3;
      finishGame(true, '🎨 Container-Kunstwerk komplett gesprüht!');
    },
  });

  render();
  rafId = requestAnimationFrame(loop);
  return cleanup;
}

// ===========================================================================
// 4. CHOREOGRAFIE ÜBEN (SoneBite Oak-Parquet Mirror Studio Rhythm Game)
// ===========================================================================

const DANCE_DIRS = [
  { key: 'left', arrow: '◀', match: ['arrowleft', 'a'], color: '#38bdf8', pose: 'Slide' },
  { key: 'up', arrow: '▲', match: ['arrowup', 'w'], color: '#34d399', pose: 'Lift' },
  { key: 'down', arrow: '▼', match: ['arrowdown', 's'], color: '#facc15', pose: 'Dip' },
  { key: 'right', arrow: '▶', match: ['arrowright', 'd'], color: '#f43f5e', pose: 'Spin' },
];

export function launchChoreografieMini(container, player, deps = {}, onFinish = () => {}) {
  if (!container) return () => {};
  const CW = 820;
  const CH = 470;
  const sound = deps?.sound || null;
  const hasHostAbort = Boolean(container.closest?.('.modal-card')?.querySelector?.('.minigame-abort-bar'));

  const TARGET_HITS = 14;
  const HIT_X = 164;
  const TRACK_Y = 398;

  let cleanedUp = false;
  let finished = false;
  let exitDispatched = false;
  let finishPayload = null;
  let readyOverlay = null;
  let resultOverlay = null;
  let rafId = 0;
  let lastT = performance.now();
  let animTime = 0;

  let timeLeft = 32.0;
  let hits = 0;
  let combo = 0;
  let maxCombo = 0;
  let misses = 0;
  let score = 0;
  let currentPose = 'Flow';
  let poseFlash = 0;
  let judgeText = '';
  let judgeColor = '#34d399';
  let judgeTimer = 0;

  const notes = [];
  let spawnTimer = 0.3;
  let noteSeq = 0;

  function spawnBeatNote() {
    const d = DANCE_DIRS[(noteSeq * 3 + Math.floor(Math.random() * 2)) % DANCE_DIRS.length];
    noteSeq++;
    notes.push({
      id: noteSeq,
      dir: d,
      x: CW - 50,
      speed: 240 + Math.min(90, combo * 7),
      hit: false,
    });
  }

  const getBadges = () => [
    { icon: '💃', label: `${hits} / ${TARGET_HITS} Moves`, tone: hits >= TARGET_HITS ? 'emerald' : 'ocean' },
    { icon: '🔥', label: `Combo ${combo}×`, tone: combo >= 4 ? 'amber' : 'dark' },
    { icon: '⏱️', label: `${Math.max(0, Math.ceil(timeLeft))}s`, tone: timeLeft <= 7 ? 'coral' : 'amber' },
  ];

  container.innerHTML = '';
  const shell = mountComicStageShell(container, {
    title: '💃 CHOREOGRAFIE ÜBEN',
    subtitle: 'SoneBite Spiegel-Studio · Tanzt synchron auf dem Eichenparkett im Takt der Pfeil-Beats!',
    portraitUrl: deps?.portraits?.carina || '',
    badges: getBadges(),
    controlsHint: 'WASD oder Pfeiltasten (◀ ▲ ▼ ▶) drücken, sobald das Beat-Symbol im goldenen Takt-Ring links landet!',
    accent: '#a855f7',
    hasHostAbort,
    onAbort: () =>
      completeOnce({
        won: hits >= TARGET_HITS,
        score,
        summary: 'Choreografie abgebrochen.',
      }),
  });

  shell.stageEl.style.cssText =
    'padding:8px 12px; background:#090d16; display:flex; flex-direction:column; align-items:center; gap:8px;';
  shell.stageEl.innerHTML = `
    <div id="sc-stage" style="position:relative; width:100%; max-width:${CW}px; display:flex; justify-content:center;">
      <canvas
        id="sc-canvas"
        class="minigame-canvas"
        style="width:100%; max-width:${CW}px; height:auto; aspect-ratio:${CW} / ${CH}; border-radius:12px; border:3.5px solid ${INK}; box-shadow:6px 6px 0 ${INK}; display:block; background:#1e1b4b;"
      ></canvas>
    </div>
    <div style="display:flex; gap:8px; justify-content:center; flex-wrap:wrap;">
      <button type="button" data-dance-dir="left" class="btn" style="font-weight:900; border:2px solid #090d16;">◀ Slide [A]</button>
      <button type="button" data-dance-dir="up" class="btn" style="font-weight:900; border:2px solid #090d16;">▲ Lift [W]</button>
      <button type="button" data-dance-dir="down" class="btn" style="font-weight:900; border:2px solid #090d16;">▼ Dip [S]</button>
      <button type="button" data-dance-dir="right" class="btn" style="font-weight:900; border:2px solid #090d16;">▶ Spin [D]</button>
    </div>
  `;

  const stageWrap = shell.stageEl.querySelector('#sc-stage');
  const canvas = shell.stageEl.querySelector('#sc-canvas');
  const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2.5);
  canvas.width = Math.round(CW * dpr);
  canvas.height = Math.round(CH * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  readyOverlay = mountReadyOverlay(stageWrap, {
    title: 'Choreografie üben',
    badge: `ZIEL: ${TARGET_HITS} SYNCHRONE MOVES`,
    playerColor: '#c084fc',
    playerLabel: 'TOBI & ANNI VOR DER SPIEGELWAND · TRIFF DEN BEAT-RING',
    rewardText: '+6 Charme, +6 Kraft & +195 ❤️',
    accentColor: '#a855f7',
    controls: [
      'WASD oder Pfeiltasten (◀ ▲ ▼ ▶) im Takt drücken',
      'Buttons unter der Bühne funktionieren ebenfalls per Klick',
    ],
    onStart: () => {
      lastT = performance.now();
    },
  });

  function completeOnce(override = null) {
    if (exitDispatched) return;
    exitDispatched = true;
    const p = override || finishPayload || { won: hits >= TARGET_HITS, score, hits, maxCombo, summary: 'Choreografie beendet.' };
    cleanup();
    onFinish?.(p);
  }

  function finishGame(won, msg) {
    if (finished) return;
    finished = true;
    readyOverlay?.destroy();
    finishPayload = { won, score, hits, maxCombo, summary: msg };
    won ? sound?.loveFanfare?.() : sound?.bump?.();
    resultOverlay = showCenteredResultOverlay(stageWrap, {
      won,
      stampText: won ? 'STANDING OVATIONS!' : 'TAKT VERPASST',
      summaryHtml: msg,
      exitBtnId: 'sc-exit-btn',
      onExit: () => completeOnce(),
    });
  }

  function pressDanceDir(dirKey) {
    if (finished || readyOverlay?.isWaiting()) return;
    let best = null;
    let bestDist = Infinity;
    for (const n of notes) {
      if (n.hit) continue;
      const d = Math.abs(n.x - HIT_X);
      if (d < bestDist) {
        bestDist = d;
        best = n;
      }
    }

    if (best && bestDist <= 56 && best.dir.key === dirKey) {
      best.hit = true;
      hits++;
      combo++;
      maxCombo = Math.max(maxCombo, combo);
      currentPose = best.dir.pose;
      poseFlash = 1.0;
      const perfect = bestDist <= 22;
      score += (perfect ? 140 : 95) + combo * 15;
      judgeText = perfect ? `★ PERFEKTER ${best.dir.pose.toUpperCase()}!` : `✓ ${best.dir.pose.toUpperCase()}!`;
      judgeColor = perfect ? '#fde047' : '#34d399';
      judgeTimer = 0.75;
      sound?.tone?.(520 + combo * 28, 0.07, 'triangle', 0.09, 780 + combo * 28);

      if (hits >= TARGET_HITS) {
        finishGame(true, `💃✨ <strong>${hits} synchrone Tanz-Moves</strong> auf dem Eichenparkett (Max-Combo ${maxCombo}×, ${score} Pkt.)!`);
      }
    } else {
      combo = 0;
      misses++;
      judgeText = 'AUS DEM TAKT!';
      judgeColor = '#fb7185';
      judgeTimer = 0.6;
      sound?.tone?.(210, 0.06, 'sawtooth', 0.06, 150);
    }
    shell.setBadges(getBadges());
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
    if (e.repeat || readyOverlay?.isWaiting()) return;
    for (const d of DANCE_DIRS) {
      if (d.match.includes(k)) {
        pressDanceDir(d.key);
        return;
      }
    }
  };

  window.addEventListener('keydown', onKeyDown);
  shell.stageEl.querySelectorAll('[data-dance-dir]').forEach((btn) => {
    btn.addEventListener('click', () => pressDanceDir(btn.getAttribute('data-dance-dir')));
  });

  function step(dt) {
    animTime += dt;
    if (poseFlash > 0) poseFlash = Math.max(0, poseFlash - dt * 2.4);
    if (judgeTimer > 0) judgeTimer = Math.max(0, judgeTimer - dt);
    if (finished || readyOverlay?.isWaiting()) return;

    timeLeft = Math.max(0, timeLeft - dt);
    if (timeLeft <= 0) {
      const won = hits >= TARGET_HITS - 2;
      finishGame(
        won,
        won
          ? `💃 Starke Session bei Coach Alina (${hits} Moves, ${score} Pkt.)!`
          : `⏱️ Musik vorbei (${hits}/${TARGET_HITS} Moves im Takt)!`
      );
      return;
    }

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnBeatNote();
      spawnTimer = clamp(0.95 - combo * 0.025, 0.62, 0.98);
    }

    for (let i = notes.length - 1; i >= 0; i--) {
      const n = notes[i];
      n.x -= n.speed * dt;
      if (n.hit || n.x < HIT_X - 66) {
        if (!n.hit) {
          combo = 0;
          misses++;
        }
        notes.splice(i, 1);
      }
    }

    shell.setBadges(getBadges());
  }

  function drawDancersPair(cx, cy, scale = 1, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;

    const spinOffset = currentPose === 'Spin' ? Math.sin(animTime * 14) * 12 : 0;
    const liftY = currentPose === 'Lift' ? -16 * poseFlash : 0;
    const dipTilt = currentPose === 'Dip' ? 0.28 * poseFlash : 0;
    const slideX = currentPose === 'Slide' ? Math.sin(animTime * 10) * 14 : 0;

    // Tobi
    ctx.save();
    ctx.translate(-22 + slideX - spinOffset * 0.4, 0);
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(-7, 6, 6, 20);
    ctx.strokeRect(-7, 6, 6, 20);
    ctx.fillRect(1, 6, 6, 20);
    ctx.strokeRect(1, 6, 6, 20);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.roundRect(-10, -16, 20, 24, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f5cba7';
    ctx.beginPath();
    ctx.arc(0, -26, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(0, -28, 9.5, Math.PI, 0);
    ctx.fill();
    ctx.restore();

    // Anni (with shoulder-length chestnut hair!)
    ctx.save();
    ctx.translate(22 + slideX + spinOffset * 0.5, liftY);
    ctx.rotate(dipTilt);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(-6, 6, 5.5, 20);
    ctx.strokeRect(-6, 6, 5.5, 20);
    ctx.fillRect(1, 6, 5.5, 20);
    ctx.strokeRect(1, 6, 5.5, 20);
    ctx.fillStyle = '#5c3317';
    ctx.beginPath();
    ctx.roundRect(-11, -30, 22, 18, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.roundRect(-9, -15, 18, 22, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f5cba7';
    ctx.beginPath();
    ctx.arc(0, -25, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6b3a19';
    ctx.beginPath();
    ctx.arc(0, -27, 9, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  function render() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // SoneBite Studio Wall + Large Full-Width Mirror + Warm Oak Parquet Floor
    ctx.fillStyle = '#312e81';
    ctx.fillRect(0, 0, CW, 276);

    // Studio Mirror Frame
    ctx.fillStyle = '#bae6fd';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(64, 26, CW - 128, 212, 12);
    ctx.fill();
    ctx.stroke();

    const mirrorGrad = ctx.createLinearGradient(64, 26, CW - 64, 238);
    mirrorGrad.addColorStop(0, '#e0f2fe');
    mirrorGrad.addColorStop(0.5, '#f0f9ff');
    mirrorGrad.addColorStop(1, '#bae6fd');
    ctx.fillStyle = mirrorGrad;
    ctx.fillRect(68, 30, CW - 136, 204);

    // Live Reflected Dancers inside the Studio Mirror!
    drawDancersPair(CW * 0.5, 168, 0.84, 0.52);

    // Wooden Ballet Barre across mirror
    ctx.fillStyle = '#b45309';
    ctx.fillRect(66, 152, CW - 132, 8);
    ctx.strokeRect(66, 152, CW - 132, 8);

    // Warm Oak Parquet Floor
    const floorGrad = ctx.createLinearGradient(0, 276, 0, CH);
    floorGrad.addColorStop(0, '#d97706');
    floorGrad.addColorStop(1, '#78350f');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, 276, CW, CH - 276);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 276);
    ctx.lineTo(CW, 276);
    ctx.stroke();

    // Foreground Tobi & Anni dancing together on the parquet!
    drawDancersPair(CW * 0.5, 286, 1.18, 1);

    // Bottom Beat Highway Bar
    ctx.fillStyle = 'rgba(9, 13, 22, 0.88)';
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(44, TRACK_Y - 34, CW - 88, 68, 34);
    ctx.fill();
    ctx.stroke();

    // Golden Target Beat Ring at HIT_X
    const beatPulse = 1 + Math.sin(animTime * 9) * 0.06;
    ctx.save();
    ctx.translate(HIT_X, TRACK_Y);
    ctx.scale(beatPulse, beatPulse);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Approaching Arrow Beat Notes
    for (const n of notes) {
      if (n.hit) continue;
      ctx.save();
      ctx.translate(n.x, TRACK_Y);
      ctx.fillStyle = n.dir.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.font = '900 18px "Space Grotesk", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(n.dir.arrow, 0, 1);
      ctx.restore();
    }

    if (judgeTimer > 0 && judgeText) {
      ctx.save();
      ctx.font = '900 18px "Space Grotesk", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = INK;
      ctx.strokeText(judgeText, CW * 0.5, 344);
      ctx.fillStyle = judgeColor;
      ctx.fillText(judgeText, CW * 0.5, 344);
      ctx.restore();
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
  }

  window.__PLF_CHOREO_STATE__ = () => ({
    finished,
    hits,
    targetHits: TARGET_HITS,
    combo,
    maxCombo,
    score,
    timeLeft,
    readyWaiting: Boolean(readyOverlay?.isWaiting()),
    hasExitBtn: Boolean(container.querySelector('#sc-exit-btn')),
    completeNow: () => {
      hits = TARGET_HITS;
      score = Math.max(score, 2100);
      finishGame(true, '💃 Choreografie perfekt synchron getanzt!');
    },
  });

  render();
  rafId = requestAnimationFrame(loop);
  return cleanup;
}
