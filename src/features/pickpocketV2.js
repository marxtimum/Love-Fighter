// Project Love Fighter V2 – Pickpocket 2.0 (Split-Screen X-Ray Pop-Art Minigame)
// Bold #090d16 ink outlines, location-themed animated victim panel, interactive brass zippers,
// 4 tiered loot items, 4 visual/audio traps, and distraction cooldown mechanic.

import { mountComicStageShell } from '../ui/comicStageShell.js';
import { mountReadyOverlay } from '../ui/readyOverlay.js';
import {
  shouldSpawnRarePokeball,
  pickRarePokeballKind,
  getRarePokeballLabel,
  drawPopArtPokeballPickup,
} from './rarePokeballHelper.js';

const CANVAS_W = 820;
const CANVAS_H = 440;
const LEFT_W = 260;
const DIVIDER_W = 6;
const RIGHT_X = LEFT_W + DIVIDER_W;

const COAT = { x: 292, y: 16, w: 500, h: 406 };
const INNER = { x: 318, y: 66, w: 448, h: 338 };
const EXIT_ZONE = { x: 416, y: 12, w: 252, h: 56 };
const RAIL_X1 = INNER.x + 8;
const RAIL_X2 = INNER.x + INNER.w - 8;

const HAND_RADIUS = 16;
const BASE_KEY_SPEED = 268;
const BASE_DRAG_SPEED = 350;
const DISTRACT_COOLDOWN = 7.0;
const DISTRACT_DURATION = 3.2;
const YELLOW_TELEGRAPH = 1.1;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function randInt(min, max) {
  return Math.floor(min + Math.random() * (max - min + 1));
}

function detectLocationTheme(label) {
  const s = String(label || '').toLowerCase();
  if (s.includes('oktoberfest') || s.includes('wiesn') || s.includes('festzelt')) return 'oktoberfest';
  if (s.includes('flughafen') || s.includes('airport')) return 'flughafen';
  if (s.includes('u-bahn') || s.includes('ubahn') || s.includes('station') || s.includes('bahnhof')) return 'ubahn';
  return 'cafe';
}

function themeMeta(theme) {
  switch (theme) {
    case 'oktoberfest':
      return { badge: 'WIESN-ZELT', tone: 'ocean' };
    case 'flughafen':
      return { badge: 'TERMINAL', tone: 'amber' };
    case 'ubahn':
      return { badge: 'U-BAHN', tone: 'dark' };
    default:
      return { badge: 'SCHWABING CAFÉ', tone: 'coral' };
  }
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function safeTone(sound, freq, dur = 0.08, type = 'triangle', gain = 0.08, endFreq) {
  try {
    sound?.tone?.(freq, dur, type, gain, endFreq);
  } catch {
    // Ignore audio errors when muted or locked
  }
}

function injectScopedStyles(parentEl) {
  const style = document.createElement('style');
  style.textContent = `
    .pp-v2-wrap {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      width: 100%;
      max-width: ${CANVAS_W}px;
    }
    .pp-v2-strip {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      width: 100%;
      padding: 8px 12px;
      box-sizing: border-box;
      border-radius: 12px;
      border: 3px solid #090d16;
      box-shadow: 4px 4px 0 #090d16;
      background: linear-gradient(180deg, #172033 0%, #0f172a 100%);
      color: #f8fafc;
      font-family: 'Space Grotesk', system-ui, -apple-system, sans-serif;
    }
    .pp-v2-pills {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 7px;
      flex: 1;
      min-width: 0;
    }
    .pp-v2-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 4px 10px;
      border-radius: 999px;
      border: 2.5px solid #090d16;
      box-shadow: 2px 2px 0 #090d16;
      background: #1e293b;
      color: #f8fafc;
      font-family: 'JetBrains Mono', ui-monospace, monospace;
      font-size: 12px;
      font-weight: 800;
      line-height: 1.2;
      white-space: nowrap;
    }
    .pp-v2-pill.is-green {
      background: #10b981;
      color: #022c22;
    }
    .pp-v2-pill.is-yellow {
      background: #f59e0b;
      color: #090d16;
    }
    .pp-v2-pill.is-red {
      background: #ef4444;
      color: #ffffff;
    }
    .pp-v2-pill.is-distract {
      background: #38bdf8;
      color: #082f49;
    }
    .pp-v2-pill.is-loot {
      background: #fef08a;
      color: #090d16;
    }
    .pp-v2-pill.is-susp-mid {
      background: #fde68a;
      color: #090d16;
    }
    .pp-v2-pill.is-susp-high {
      background: #fca5a5;
      color: #450a0a;
    }
    .pp-v2-distract-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 6px 14px;
      border-radius: 10px;
      border: 2.5px solid #090d16;
      box-shadow: 3px 3px 0 #090d16;
      background: #38bdf8;
      color: #090d16;
      font-family: 'Space Grotesk', system-ui, -apple-system, sans-serif;
      font-size: 13px;
      font-weight: 900;
      cursor: pointer;
      white-space: nowrap;
      transition: transform 0.08s ease, background 0.12s ease;
    }
    .pp-v2-distract-btn:hover:not(:disabled) {
      background: #7dd3fc;
      transform: translate(-1px, -1px);
    }
    .pp-v2-distract-btn:active:not(:disabled) {
      transform: translate(1px, 1px);
      box-shadow: 1px 1px 0 #090d16;
    }
    .pp-v2-distract-btn:disabled {
      background: #1e293b;
      color: #e2e8f0;
      border-color: #090d16;
      opacity: 0.92;
      cursor: not-allowed;
    }
    .pp-v2-canvas-frame {
      width: 100%;
      border-radius: 14px;
      border: 3.5px solid #090d16;
      box-shadow: 6px 6px 0 #090d16;
      overflow: hidden;
      background: #0c1322;
      line-height: 0;
    }
    #pp-v2-canvas {
      display: block;
      width: 100%;
      height: auto;
      aspect-ratio: ${CANVAS_W} / ${CANVAS_H};
      touch-action: none;
      cursor: grab;
      user-select: none;
      -webkit-user-select: none;
    }
    #pp-v2-canvas.is-dragging {
      cursor: grabbing;
    }
  `;
  parentEl.appendChild(style);
}

/**
 * Launches Pickpocket 2.0 split-screen X-ray minigame inside `container`.
 */
export function launchPickpocketV2(container, player, locationLabel = 'München', deps = {}, onFinish = () => {}) {
  const safeLocation = String(locationLabel || 'München');
  const locationTheme = detectLocationTheme(safeLocation);
  const meta = themeMeta(locationTheme);
  const sound = deps?.sound || null;

  const hasHostAbort = Boolean(
    container?.closest?.('.modal-card')?.querySelector?.('.minigame-abort-bar') ||
    container?.classList?.contains?.('minigame-stage-host')
  );

  let finished = false;
  let cleanedUp = false;
  let rafId = null;
  let lastFrameMs = 0;

  let phase = 'playing'; // 'playing' | 'won' | 'caught' | 'timeout'
  let victimState = 'green'; // 'green' | 'yellow' | 'red'
  let victimStateTimer = 3.1 + Math.random() * 1.1;
  let headTurn = -0.35; // -0.35 (turned away) .. 0 (looking in pocket)
  let handRaise = 0; // 0 .. 1
  let yellowTickCooldown = 0;
  let animTime = 0;

  const charme = Number(player?.stats?.charme);
  const totalTime = 36 + Math.round((Number.isFinite(charme) ? charme : 50) * 0.08);
  let timeLeft = totalTime;

  let suspicion = 0;
  let distractionCd = 0;
  let distractActiveTimer = 0;
  let hpDamage = 0;
  let cashStolen = 0;
  let gotBonusDirt = false;
  let gotPokeball = null;
  let lootCount = 0;
  let reasonIfCaught = '';

  let stunTimer = 0;
  let stickyTimer = 0;
  let shakeTimer = 0;
  let shakeIntensity = 0;
  let bounceFlash = 0;
  let redPulse = 0;
  let chihuahuaActive = false;
  let chihuahuaBeepTimer = 0;
  let keyTrapCd = 0;
  let dragActive = false;
  let pointerTarget = null;
  let activePointerId = null;

  const keysHeld = new Set();

  const hand = {
    x: EXIT_ZONE.x + EXIT_ZONE.w / 2,
    y: 48,
    vx: 0,
    vy: 0,
    angle: 0,
    grabFlash: 0,
    trail: [],
  };

  // Interactive brass zipper rails separating 3 compartments
  const zippers = [
    { id: 'top', y: 178, progress: 0, open: false, clickAccum: 0, bounceGlow: 0 },
    { id: 'deep', y: 296, progress: 0, open: false, clickAccum: 0, bounceGlow: 0 },
  ];

  const spawnBall = deps?.forcePokeball === true || shouldSpawnRarePokeball(0.55);
  const ballKind = pickRarePokeballKind(0.32);

  // Tiered Loot Items + Beweismaterial (Geheimakte) + Rare Hidden Pokéball
  const lootItems = [
    {
      id: 'coins',
      name: 'Klimpergeld-Rolle',
      icon: '🪙',
      x: 406,
      y: 124,
      r: 25,
      value: randInt(95, 145),
      isDirt: false,
      grabbed: false,
      compartment: 0,
    },
    {
      id: 'wallet',
      name: 'Dickes Leder-Portemonnaie',
      icon: '💶',
      x: 408,
      y: 238,
      r: 28,
      value: randInt(280, 390),
      isDirt: false,
      grabbed: false,
      compartment: 1,
    },
    {
      id: 'watch',
      name: 'Goldener Siegelring & Etui',
      icon: '💍',
      x: 626,
      y: 238,
      r: 27,
      value: randInt(420, 560),
      isDirt: false,
      grabbed: false,
      compartment: 1,
    },
    {
      id: 'dossier',
      name: 'Versiegelte Geheimakte',
      icon: '📂',
      x: 590,
      y: 352,
      r: 28,
      value: 210,
      isDirt: true,
      grabbed: false,
      compartment: 2,
    },
  ];

  if (spawnBall) {
    lootItems.push({
      id: 'pokeball',
      name: getRarePokeballLabel(ballKind),
      icon: ballKind === 'superball' ? '🔵' : '🔴',
      x: 706,
      y: 350,
      r: 24,
      value: 60,
      isDirt: false,
      isPokeball: true,
      pokeballKind: ballKind,
      grabbed: false,
      compartment: 2,
    });
  }

  // 4 Interactive Traps (pure geometry/audio feedback, zero comic sound words)
  const keyTrap = {
    pivotX: 526,
    pivotY: 184,
    length: 50,
    bobX: 526,
    bobY: 234,
    r: 24,
    ringTimer: 0,
  };
  const mouseTrap = {
    x: 424,
    y: 352,
    w: 76,
    h: 50,
    r: 32,
    triggered: false,
    flashTimer: 0,
  };
  const chihuahua = {
    x: 726,
    y: 238,
    dangerRadius: 94,
    shake: 0,
    barkWave: 0,
  };
  const stickyZone = {
    x: 646,
    y: 126,
    rx: 50,
    ry: 34,
  };

  const particles = [];
  const rings = [];
  const pendingTimers = new Set();

  function scheduleTimeout(fn, ms) {
    const tid = setTimeout(() => {
      pendingTimers.delete(tid);
      if (!cleanedUp) fn();
    }, ms);
    pendingTimers.add(tid);
    return tid;
  }

  function spawnParticles(x, y, color, count = 10, speed = 120) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.6;
      const spd = speed * (0.45 + Math.random() * 0.75);
      particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 2.5 + Math.random() * 3.5,
        color,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
      });
    }
  }

  function spawnRing(x, y, color, maxR = 64, lineWidth = 4) {
    rings.push({ x, y, r: 8, maxR, color, lineWidth, life: 0.48, maxLife: 0.48 });
  }

  function addShake(duration, intensity) {
    shakeTimer = Math.max(shakeTimer, duration);
    shakeIntensity = Math.max(shakeIntensity, intensity);
  }

  function finishOnce(overridePayload = null) {
    if (finished) return;
    finished = true;
    const payload = overridePayload || {
      won: phase === 'won',
      cashStolen: phase === 'won' ? cashStolen : 0,
      gotBonusDirt: phase === 'won' ? gotBonusDirt : false,
      gotPokeball: phase === 'won' ? gotPokeball : null,
      reasonIfCaught: phase === 'won' ? '' : reasonIfCaught || 'Erwischt!',
      lootCount: phase === 'won' ? lootCount : 0,
      hpDamage,
    };
    cleanup();
    try {
      onFinish(payload);
    } catch {
      // Never swallow silently into broken state; caller handles flow
    }
  }

  const shell = mountComicStageShell(container, {
    title: `🤚 TASCHENDIEBSTAHL — ${safeLocation.toUpperCase()}`,
    subtitle: 'Split-Screen Röntgen-Griff · Reißverschlüsse öffnen, Beweismaterial & seltene Bälle schnappen!',
    badges: [
      { label: meta.badge, tone: meta.tone },
      { label: 'RÖNTGEN-GRIFF', tone: 'emerald' },
    ],
    controlsHint: 'WASD / Pfeiltasten oder Maus/Touch ziehen · [SPACE] Opfer ablenken · Beute oben aus der grünen Öffnung ziehen!',
    accent: '#f59e0b',
    hasHostAbort,
    onAbort: () =>
      finishOnce({
        won: false,
        cashStolen: 0,
        gotBonusDirt: false,
        gotPokeball: null,
        reasonIfCaught: 'Abgebrochen',
        lootCount: 0,
        hpDamage: 0,
        cancelled: true,
      }),
  });

  injectScopedStyles(shell.rootEl);

  const wrapEl = document.createElement('div');
  wrapEl.className = 'pp-v2-wrap';

  const stripEl = document.createElement('div');
  stripEl.className = 'pp-v2-strip';
  stripEl.innerHTML = `
    <div class="pp-v2-pills">
      <span id="pp-v2-victim-status" class="pp-v2-pill is-green">🟢 Blick weg</span>
      <span id="pp-v2-suspicion-label" class="pp-v2-pill">Verdacht: 0%</span>
      <span id="pp-v2-timer" class="pp-v2-pill">⏱ ${totalTime}s</span>
      <span id="pp-v2-loot" class="pp-v2-pill is-loot">Beute: 0 · 0 €</span>
    </div>
    <button type="button" id="pp-v2-distract-btn" class="pp-v2-distract-btn">🗣️ Ablenken [SPACE]</button>
  `;

  const stageWrap = document.createElement('div');
  stageWrap.id = 'pp-v2-stage';
  stageWrap.style.cssText = 'position:relative; width:100%; display:flex; justify-content:center;';

  const canvasFrame = document.createElement('div');
  canvasFrame.className = 'pp-v2-canvas-frame';

  const canvas = document.createElement('canvas');
  canvas.id = 'pp-v2-canvas';
  canvasFrame.appendChild(canvas);
  stageWrap.appendChild(canvasFrame);

  wrapEl.appendChild(stripEl);
  wrapEl.appendChild(stageWrap);
  shell.stageEl.appendChild(wrapEl);

  const victimStatusEl = stripEl.querySelector('#pp-v2-victim-status');
  const suspicionLabelEl = stripEl.querySelector('#pp-v2-suspicion-label');
  const timerEl = stripEl.querySelector('#pp-v2-timer');
  const lootEl = stripEl.querySelector('#pp-v2-loot');
  const distractBtn = stripEl.querySelector('#pp-v2-distract-btn');

  const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
  canvas.width = Math.round(CANVAS_W * dpr);
  canvas.height = Math.round(CANVAS_H * dpr);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  let readyOverlay = mountReadyOverlay(stageWrap, {
    title: 'Taschendiebstahl',
    badge: meta.badge,
    playerColor: '#fbbf24',
    playerLabel: 'DEIN FINGER-CURSOR · RÖNTGENBLICK',
    accentColor: '#fbbf24',
    controls: [
      'WASD / Pfeiltasten oder Maus ziehen',
      '[SPACE] Opfer ablenken',
      'Bei ROT sofort stillhalten!',
    ],
    onStart: () => {
      lastFrameMs = performance.now();
    },
  });

  function syncHud() {
    if (cleanedUp) return;
    if (victimStatusEl) {
      if (distractActiveTimer > 0 && victimState === 'green') {
        victimStatusEl.className = 'pp-v2-pill is-distract';
        victimStatusEl.textContent = `🟢 Abgelenkt (${distractActiveTimer.toFixed(1)}s)`;
      } else if (victimState === 'yellow') {
        victimStatusEl.className = 'pp-v2-pill is-yellow';
        victimStatusEl.textContent = '🟡 Dreht sich!';
      } else if (victimState === 'red') {
        victimStatusEl.className = 'pp-v2-pill is-red';
        victimStatusEl.textContent = '🔴 Schaut rein!';
      } else {
        victimStatusEl.className = 'pp-v2-pill is-green';
        victimStatusEl.textContent = '🟢 Blick weg';
      }
    }

    const suspPct = Math.round(clamp(suspicion, 0, 100));
    if (suspicionLabelEl) {
      suspicionLabelEl.textContent = `Verdacht: ${suspPct}%`;
      suspicionLabelEl.className =
        suspPct >= 75
          ? 'pp-v2-pill is-susp-high'
          : suspPct >= 40
            ? 'pp-v2-pill is-susp-mid'
            : 'pp-v2-pill';
    }

    if (timerEl) {
      const secs = Math.max(0, Math.ceil(timeLeft));
      timerEl.textContent = `⏱ ${secs}s`;
      timerEl.className = secs <= 8 ? 'pp-v2-pill is-red' : 'pp-v2-pill';
    }

    if (lootEl) {
      lootEl.textContent = `Beute: ${lootCount} · ${cashStolen} €${gotBonusDirt ? ' +AKTE' : ''}${gotPokeball ? ' +BALL' : ''}`;
    }

    if (distractBtn) {
      if (distractionCd > 0) {
        distractBtn.disabled = true;
        distractBtn.textContent = `🗣️ ${distractionCd.toFixed(1)}s`;
      } else {
        distractBtn.disabled = phase !== 'playing';
        distractBtn.textContent = '🗣️ Ablenken [SPACE]';
      }
    }
  }

  function triggerDistraction() {
    if (phase !== 'playing' || distractionCd > 0) return;
    distractionCd = DISTRACT_COOLDOWN;
    distractActiveTimer = DISTRACT_DURATION;
    victimState = 'green';
    victimStateTimer = Math.max(victimStateTimer, DISTRACT_DURATION + 0.6);
    suspicion = Math.max(0, suspicion - 18);
    chihuahuaActive = false;
    spawnRing(130, 170, '#38bdf8', 110, 5);
    spawnParticles(130, 170, '#7dd3fc', 12, 130);
    safeTone(sound, 520, 0.09, 'sine', 0.1, 780);
    scheduleTimeout(() => safeTone(sound, 660, 0.09, 'triangle', 0.08, 880), 70);
    syncHud();
  }

  function endGame(nextPhase, { forced = false, wonOverride = null } = {}) {
    if (phase !== 'playing' && !forced) return;
    phase = nextPhase;
    readyOverlay?.destroy();
    dragActive = false;
    pointerTarget = null;
    canvas.classList.remove('is-dragging');
    keysHeld.clear();

    const won = wonOverride !== null ? wonOverride : phase === 'won';

    let stampText = '';
    let summary = '';
    let details = '';

    if (won) {
      stampText = 'SAUBER ABGESAHNT!';
      summary = `${cashStolen} € Beute${gotBonusDirt ? ' + Geheimakte' : ''}${gotPokeball ? ` + ${getRarePokeballLabel(gotPokeball)}` : ''} aus ${safeLocation} gezogen!`;
      details = `${lootCount} Gegenstände · Verdacht bei ${Math.round(suspicion)}%${hpDamage > 0 ? ` · −${hpDamage} HP` : ' · Makelloser Griff'}`;
      try {
        sound?.cashRegister?.();
      } catch {
        // Ignore
      }
      if (gotBonusDirt || cashStolen >= 500) {
        scheduleTimeout(() => {
          try {
            sound?.loveFanfare?.();
          } catch {
            // Ignore
          }
        }, 120);
      }
    } else if (phase === 'timeout') {
      reasonIfCaught = reasonIfCaught || 'Zu langsam – dein Ziel ist im Gedränge verschwunden!';
      stampText = 'ZEIT ABGELAUFEN';
      summary = 'Dein Ziel hat sich weggedreht und ist verschwunden.';
      details = hpDamage > 0 ? `Verdacht ${Math.round(suspicion)}% · −${hpDamage} HP durch Fallen` : `Verdacht ${Math.round(suspicion)}% · Nächstes Mal schneller ablenken!`;
      try {
        sound?.bump?.();
      } catch {
        // Ignore
      }
    } else {
      reasonIfCaught = reasonIfCaught || `Beim Taschendiebstahl in ${safeLocation} erwischt!`;
      stampText = 'ERWISCHT!';
      summary = 'Das Opfer hat deine Hand in der Tasche bemerkt!';
      details = `Verdacht erreicht 100%${hpDamage > 0 ? ` · −${hpDamage} HP (Mausefalle)` : ''} · Beute verloren.`;
      try {
        sound?.siren?.();
      } catch {
        // Ignore
      }
    }

    syncHud();
    shell.showResult({
      won,
      stampText,
      summary,
      details,
      exitLabel: '🚪 EXIT / Weiter [ENTER]',
      onExit: () => finishOnce(),
    });
  }

  function advanceVictimState(dt) {
    if (distractActiveTimer > 0) {
      distractActiveTimer = Math.max(0, distractActiveTimer - dt);
    }

    if (victimState === 'green') {
      victimStateTimer -= dt;
      if (victimStateTimer <= 0 && distractActiveTimer <= 0) {
        victimState = 'yellow';
        victimStateTimer = YELLOW_TELEGRAPH;
        yellowTickCooldown = 0;
      }
    } else if (victimState === 'yellow') {
      victimStateTimer -= dt;
      yellowTickCooldown -= dt;
      if (yellowTickCooldown <= 0) {
        yellowTickCooldown = 0.28;
        safeTone(sound, 720, 0.05, 'triangle', 0.06, 610);
      }
      if (victimStateTimer <= 0) {
        victimState = 'red';
        const urgency = clamp(1 - timeLeft / totalTime, 0, 1);
        victimStateTimer = 1.6 + Math.random() * 0.9 + urgency * 0.4;
        redPulse = 1;
        safeTone(sound, 220, 0.14, 'sawtooth', 0.09, 160);
      }
    } else if (victimState === 'red') {
      victimStateTimer -= dt;
      if (victimStateTimer <= 0) {
        victimState = 'green';
        const urgency = clamp(1 - timeLeft / totalTime, 0, 1);
        victimStateTimer = Math.max(2.3, 4.1 - urgency * 1.1) + Math.random() * 1.1;
      }
    }

    // Smooth visual pose targets
    const targetTurn = victimState === 'green' ? (distractActiveTimer > 0 ? -0.58 : -0.32) : victimState === 'yellow' ? -0.05 : 0;
    const targetRaise = victimState === 'green' ? 0 : victimState === 'yellow' ? 0.55 : 1.0;
    headTurn += (targetTurn - headTurn) * Math.min(1, dt * 8);
    handRaise += (targetRaise - handRaise) * Math.min(1, dt * 9);
  }

  function updateZippers(prevX, prevY, nextX, nextY, dt) {
    let clampedY = nextY;
    const movingRight = nextX - prevX > 0.3;
    const movingAny = Math.hypot(nextX - prevX, nextY - prevY) > 0.35;

    for (const z of zippers) {
      if (z.bounceGlow > 0) z.bounceGlow = Math.max(0, z.bounceGlow - dt * 2.5);
      if (z.open) continue;

      const pullX = RAIL_X1 + 26 + (RAIL_X2 - RAIL_X1 - 52) * z.progress;
      const distToRail = Math.abs(clampedY - z.y);
      const distToTab = Math.hypot(nextX - pullX, nextY - z.y);

      // Intuitive unzipping: dragging/sliding right near the pull-tab or pressing horizontally along the rail
      if (distToTab <= 38 && (movingRight || dragActive)) {
        const targetProgress = clamp((nextX - (RAIL_X1 + 26)) / (RAIL_X2 - RAIL_X1 - 52), 0, 1);
        if (targetProgress > z.progress) {
          const delta = Math.min(targetProgress - z.progress, dt * 2.4);
          z.progress += delta;
          z.clickAccum += delta;
        } else if (movingRight) {
          const delta = dt * 1.35;
          z.progress = clamp(z.progress + delta, 0, 1);
          z.clickAccum += delta;
        }
      } else if (distToRail <= HAND_RADIUS + 18 && movingAny && movingRight) {
        const delta = dt * 1.25;
        z.progress = clamp(z.progress + delta, 0, 1);
        z.clickAccum += delta;
      }

      if (z.clickAccum >= 0.14) {
        z.clickAccum = 0;
        const px = RAIL_X1 + 26 + (RAIL_X2 - RAIL_X1 - 52) * z.progress;
        spawnParticles(px, z.y, '#fbbf24', 3, 70);
        safeTone(sound, 980 + z.progress * 380, 0.03, 'square', 0.035);
      }

      if (z.progress >= 0.9) {
        z.progress = 1;
        z.open = true;
        spawnParticles((RAIL_X1 + RAIL_X2) / 2, z.y, '#fde047', 14, 150);
        spawnRing(RAIL_X2 - 24, z.y, '#fde047', 58, 3.5);
        safeTone(sound, 1180, 0.06, 'triangle', 0.09, 1560);
        continue;
      }

      // Block passage gently while zipper is closed
      const margin = HAND_RADIUS + 4;
      const crossedDown = prevY <= z.y - margin + 6 && clampedY > z.y - margin;
      const crossedUp = prevY >= z.y + margin - 6 && clampedY < z.y + margin;
      if (crossedDown) {
        clampedY = z.y - margin;
        z.bounceGlow = 1;
        bounceFlash = 0.25;
      } else if (crossedUp) {
        clampedY = z.y + margin;
        z.bounceGlow = 1;
        bounceFlash = 0.25;
      }
    }

    return clampedY;
  }

  function updateTraps(dt) {
    // 1. Swinging keychain in middle compartment
    if (keyTrapCd > 0) keyTrapCd = Math.max(0, keyTrapCd - dt);
    if (keyTrap.ringTimer > 0) keyTrap.ringTimer = Math.max(0, keyTrap.ringTimer - dt);
    const swingAngle = Math.sin(animTime * 2.15) * 0.72;
    keyTrap.bobX = keyTrap.pivotX + Math.sin(swingAngle) * keyTrap.length;
    keyTrap.bobY = keyTrap.pivotY + Math.cos(swingAngle) * keyTrap.length;

    if (keyTrapCd <= 0 && Math.hypot(hand.x - keyTrap.bobX, hand.y - keyTrap.bobY) <= HAND_RADIUS + keyTrap.r - 4) {
      keyTrapCd = 1.1;
      keyTrap.ringTimer = 0.55;
      suspicion = Math.min(100, suspicion + 18);
      spawnRing(keyTrap.bobX, keyTrap.bobY, '#facc15', 68, 3.5);
      spawnParticles(keyTrap.bobX, keyTrap.bobY, '#fde68a', 8, 100);
      safeTone(sound, 1650, 0.09, 'sine', 0.09, 1320);
      scheduleTimeout(() => safeTone(sound, 1980, 0.08, 'triangle', 0.07, 1520), 60);
    }

    // 2. Mini mousetrap in deep compartment
    if (mouseTrap.flashTimer > 0) mouseTrap.flashTimer = Math.max(0, mouseTrap.flashTimer - dt);
    if (!mouseTrap.triggered && Math.hypot(hand.x - mouseTrap.x, hand.y - mouseTrap.y) <= HAND_RADIUS + mouseTrap.r - 6) {
      mouseTrap.triggered = true;
      mouseTrap.flashTimer = 0.55;
      stunTimer = 0.9;
      suspicion = Math.min(100, suspicion + 26);
      hpDamage += 8;
      addShake(0.28, 7);
      spawnRing(mouseTrap.x, mouseTrap.y, '#ef4444', 76, 5);
      spawnParticles(mouseTrap.x, mouseTrap.y, '#f87171', 14, 155);
      try {
        sound?.bump?.();
      } catch {
        // Ignore
      }
    }

    // 3. Pocket Chihuahua in right side pouch
    const distDog = Math.hypot(hand.x - chihuahua.x, hand.y - chihuahua.y);
    chihuahuaActive = distDog <= chihuahua.dangerRadius && distractActiveTimer <= 0;
    if (chihuahuaActive) {
      chihuahua.shake = Math.min(1, chihuahua.shake + dt * 8);
      chihuahua.barkWave += dt * 7;
      suspicion = Math.min(100, suspicion + 18 * dt);
      chihuahuaBeepTimer -= dt;
      if (chihuahuaBeepTimer <= 0) {
        chihuahuaBeepTimer = 0.48;
        spawnRing(chihuahua.x - 10, chihuahua.y - 6, '#f87171', 56, 3);
        safeTone(sound, 760, 0.06, 'sawtooth', 0.055, 980);
      }
    } else {
      chihuahua.shake = Math.max(0, chihuahua.shake - dt * 5);
      chihuahuaBeepTimer = 0.08;
    }

    // 4. Sticky honey packet in top-right compartment
    const dxS = (hand.x - stickyZone.x) / (stickyZone.rx + HAND_RADIUS * 0.45);
    const dyS = (hand.y - stickyZone.y) / (stickyZone.ry + HAND_RADIUS * 0.45);
    if (dxS * dxS + dyS * dyS <= 1) {
      if (stickyTimer <= 0.1) {
        safeTone(sound, 210, 0.09, 'triangle', 0.06, 150);
      }
      stickyTimer = 1.8;
    }
  }

  function updateLoot() {
    for (const item of lootItems) {
      if (item.grabbed) continue;
      if (Math.hypot(hand.x - item.x, hand.y - item.y) <= HAND_RADIUS + item.r) {
        item.grabbed = true;
        lootCount += 1;
        cashStolen += item.value;
        if (item.isDirt) gotBonusDirt = true;
        if (item.isPokeball) gotPokeball = item.pokeballKind || 'pokeball';
        hand.grabFlash = 0.45;
        const fxColor = item.isPokeball ? '#ef4444' : item.isDirt ? '#38bdf8' : '#34d399';
        spawnRing(item.x, item.y, fxColor, 64, 4);
        spawnParticles(item.x, item.y, item.isPokeball ? '#fde047' : item.isDirt ? '#7dd3fc' : '#fde047', 14, 135);
        if (item.isPokeball) {
          try {
            sound?.shinySparkle?.();
          } catch {
            // Ignore
          }
        } else if (item.isDirt) {
          safeTone(sound, 640, 0.08, 'triangle', 0.09, 980);
          scheduleTimeout(() => safeTone(sound, 980, 0.12, 'sine', 0.09, 1320), 65);
        } else {
          safeTone(sound, 580 + lootCount * 90, 0.08, 'triangle', 0.085, 860 + lootCount * 90);
        }
      }
    }
  }

  function step(dt) {
    animTime += dt;

    // Visual effects decay
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
      }
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        rings.splice(i, 1);
      } else {
        const prog = 1 - r.life / r.maxLife;
        r.r = 8 + (r.maxR - 8) * prog;
      }
    }

    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
    if (bounceFlash > 0) bounceFlash = Math.max(0, bounceFlash - dt);
    if (redPulse > 0) redPulse = Math.max(0, redPulse - dt * 2.2);
    if (hand.grabFlash > 0) hand.grabFlash = Math.max(0, hand.grabFlash - dt);

    if (phase !== 'playing' || readyOverlay?.isWaiting()) return;

    timeLeft = Math.max(0, timeLeft - dt);
    if (distractionCd > 0) distractionCd = Math.max(0, distractionCd - dt);
    if (stunTimer > 0) stunTimer = Math.max(0, stunTimer - dt);
    if (stickyTimer > 0) stickyTimer = Math.max(0, stickyTimer - dt);

    advanceVictimState(dt);

    // Move thief's gloved hand
    const prevX = hand.x;
    const prevY = hand.y;
    const speedMult = stunTimer > 0 ? 0 : stickyTimer > 0 ? 0.5 : 1.0;

    let kx = 0;
    let ky = 0;
    if (keysHeld.has('ArrowLeft') || keysHeld.has('KeyA')) kx -= 1;
    if (keysHeld.has('ArrowRight') || keysHeld.has('KeyD')) kx += 1;
    if (keysHeld.has('ArrowUp') || keysHeld.has('KeyW')) ky -= 1;
    if (keysHeld.has('ArrowDown') || keysHeld.has('KeyS')) ky += 1;

    let desiredX = hand.x;
    let desiredY = hand.y;

    if (speedMult > 0) {
      if (kx !== 0 || ky !== 0) {
        const len = Math.hypot(kx, ky);
        desiredX += (kx / len) * BASE_KEY_SPEED * speedMult * dt;
        desiredY += (ky / len) * BASE_KEY_SPEED * speedMult * dt;
      } else if (dragActive && pointerTarget) {
        const dx = pointerTarget.x - hand.x;
        const dy = pointerTarget.y - hand.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1.5) {
          const maxStep = BASE_DRAG_SPEED * speedMult * dt;
          const stepDist = Math.min(dist, maxStep);
          desiredX += (dx / dist) * stepDist;
          desiredY += (dy / dist) * stepDist;
        }
      }
    }

    // Clamp to inner coat pocket + top EXIT opening
    const minY = desiredX >= EXIT_ZONE.x + 8 && desiredX <= EXIT_ZONE.x + EXIT_ZONE.w - 8 ? EXIT_ZONE.y + 18 : INNER.y + HAND_RADIUS + 4;
    desiredX = clamp(desiredX, INNER.x + HAND_RADIUS + 4, INNER.x + INNER.w - HAND_RADIUS - 4);
    desiredY = clamp(desiredY, minY, INNER.y + INNER.h - HAND_RADIUS - 4);

    // Interactive zipper rail collisions & sliding
    desiredY = updateZippers(prevX, prevY, desiredX, desiredY, dt);

    hand.x = desiredX;
    hand.y = desiredY;
    const moveDist = Math.hypot(hand.x - prevX, hand.y - prevY);
    hand.vx = dt > 0 ? (hand.x - prevX) / dt : 0;
    hand.vy = dt > 0 ? (hand.y - prevY) / dt : 0;
    if (moveDist > 0.6) {
      const targetAngle = clamp(hand.vx * 0.0012, -0.32, 0.32);
      hand.angle += (targetAngle - hand.angle) * Math.min(1, dt * 10);
      hand.trail.push({ x: hand.x, y: hand.y, life: 0.16 });
      if (hand.trail.length > 8) hand.trail.shift();
    } else {
      hand.angle *= Math.max(0, 1 - dt * 8);
    }
    for (let i = hand.trail.length - 1; i >= 0; i--) {
      hand.trail[i].life -= dt;
      if (hand.trail[i].life <= 0) hand.trail.splice(i, 1);
    }

    // Red light suspicion rules
    if (victimState === 'red') {
      if (moveDist > 0.35) {
        suspicion = Math.min(100, suspicion + 58 * dt);
        if (Math.random() < 0.25) {
          spawnParticles(hand.x, hand.y, '#ef4444', 1, 70);
        }
      } else {
        suspicion = Math.min(100, suspicion + 10 * dt);
      }
    } else if (victimState === 'green' && !chihuahuaActive && moveDist < 0.5) {
      suspicion = Math.max(0, suspicion - 1.6 * dt);
    }

    updateTraps(dt);
    updateLoot();

    // Check EXIT victory condition
    if (
      lootCount >= 1 &&
      hand.y <= EXIT_ZONE.y + EXIT_ZONE.h &&
      hand.x >= EXIT_ZONE.x &&
      hand.x <= EXIT_ZONE.x + EXIT_ZONE.w
    ) {
      endGame('won');
      return;
    }

    // Check caught / timeout
    if (suspicion >= 100) {
      suspicion = 100;
      reasonIfCaught = chihuahuaActive
        ? `Der Taschen-Chihuahua in ${safeLocation} hat dich verraten!`
        : mouseTrap.flashTimer > 0
          ? `Die Mausefalle in der Tasche hat dich in ${safeLocation} auffliegen lassen!`
          : `Bei ROT bewegt – in ${safeLocation} eiskalt erwischt!`;
      endGame('caught');
      return;
    }
    if (timeLeft <= 0) {
      timeLeft = 0;
      endGame('timeout');
      return;
    }

    syncHud();
  }

  // ---------------- DRAWING HELPERS ----------------

  function drawLeftBackdrop() {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, LEFT_W, CANVAS_H);
    ctx.clip();

    if (locationTheme === 'oktoberfest') {
      const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
      bg.addColorStop(0, '#5a3214');
      bg.addColorStop(0.55, '#7c471b');
      bg.addColorStop(1, '#3b210e');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, LEFT_W, CANVAS_H);

      // Timber beams
      ctx.fillStyle = 'rgba(9,13,22,0.22)';
      for (let bx = 18; bx < LEFT_W; bx += 54) {
        ctx.fillRect(bx, 0, 12, CANVAS_H);
      }

      // Bavarian blue-white diamond banner
      const bh = 38;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, LEFT_W, bh);
      ctx.clip();
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, LEFT_W, bh);
      ctx.fillStyle = '#0ea5e9';
      for (let dx = -24; dx < LEFT_W + 30; dx += 28) {
        for (let dy = -12; dy < bh + 20; dy += 24) {
          ctx.beginPath();
          ctx.moveTo(dx, dy - 11);
          ctx.lineTo(dx + 14, dy);
          ctx.lineTo(dx, dy + 11);
          ctx.lineTo(dx - 14, dy);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, bh);
      ctx.lineTo(LEFT_W, bh);
      ctx.stroke();

      // Warm hanging beer tent lanterns
      const lanterns = [42, 130, 218];
      for (let i = 0; i < lanterns.length; i++) {
        const lx = lanterns[i];
        const sway = Math.sin(animTime * 1.4 + i) * 3;
        const glow = ctx.createRadialGradient(lx + sway, 78, 4, lx + sway, 78, 36);
        glow.addColorStop(0, 'rgba(253, 224, 71, 0.55)');
        glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(lx + sway, 78, 36, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(lx, bh);
        ctx.lineTo(lx + sway, 66);
        ctx.stroke();

        ctx.fillStyle = i === 1 ? '#fde047' : '#fbbf24';
        ctx.beginPath();
        ctx.arc(lx + sway, 78, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (locationTheme === 'flughafen') {
      const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
      bg.addColorStop(0, '#334155');
      bg.addColorStop(0.6, '#475569');
      bg.addColorStop(1, '#1e293b');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, LEFT_W, CANVAS_H);

      // Diagonal terminal glass sheen
      ctx.fillStyle = 'rgba(186, 230, 253, 0.12)';
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(95, 0);
      ctx.lineTo(40, 350);
      ctx.lineTo(-20, 350);
      ctx.closePath();
      ctx.fill();

      // Yellow departure flip-board
      drawRoundedRect(ctx, 18, 22, 224, 74, 8);
      ctx.fillStyle = '#090d16';
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = '#facc15';
      ctx.fillRect(28, 32, 84, 10);
      for (let row = 0; row < 3; row++) {
        const ry = 48 + row * 14;
        ctx.fillStyle = row === 0 ? '#facc15' : '#fde68a';
        ctx.fillRect(28, ry, 58, 9);
        ctx.fillRect(94, ry, 72, 9);
        ctx.fillStyle = row === 2 ? '#34d399' : '#f8fafc';
        ctx.fillRect(174, ry, 56, 9);
        ctx.fillStyle = 'rgba(9,13,22,0.45)';
        ctx.fillRect(28, ry + 4, 202, 1.5);
      }

      // Rolling suitcase silhouette on left
      drawRoundedRect(ctx, 18, 274, 52, 72, 6);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(34, 274);
      ctx.lineTo(34, 232);
      ctx.lineTo(54, 232);
      ctx.lineTo(54, 274);
      ctx.stroke();
    } else if (locationTheme === 'ubahn') {
      // Subway cream tiles
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(0, 0, LEFT_W, 360);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 360, LEFT_W, 80);

      // Grout lines
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
      ctx.lineWidth = 1.5;
      for (let gx = 0; gx < LEFT_W; gx += 32) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, 360);
        ctx.stroke();
      }
      for (let gy = 0; gy < 360; gy += 24) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(LEFT_W, gy);
        ctx.stroke();
      }

      // MVG blue tile band
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(0, 62, LEFT_W, 38);
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 62);
      ctx.lineTo(LEFT_W, 62);
      ctx.moveTo(0, 100);
      ctx.lineTo(LEFT_W, 100);
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(72, 76, 116, 10);

      // Subway ceiling grab rail + swaying handles
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 18);
      ctx.lineTo(LEFT_W, 18);
      ctx.stroke();

      for (const hx of [54, 206]) {
        const sway = Math.sin(animTime * 2.2 + hx * 0.05) * 6;
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(hx, 18);
        ctx.lineTo(hx + sway, 46);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(hx + sway, 56, 10, 0, Math.PI * 2);
        ctx.fillStyle = '#f59e0b';
        ctx.fill();
        ctx.stroke();
      }

      // Glowing train window band behind shoulders
      const wx = ((animTime * 42) % 340) - 80;
      ctx.fillStyle = 'rgba(250, 204, 21, 0.18)';
      ctx.fillRect(wx, 130, 82, 130);
    } else {
      // Schwabing Cafe terrace
      const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
      bg.addColorStop(0, '#fef3c7');
      bg.addColorStop(0.58, '#fde68a');
      bg.addColorStop(1, '#78350f');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, LEFT_W, CANVAS_H);

      // Soft warm sun rays
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(120, 0);
      ctx.lineTo(240, 350);
      ctx.lineTo(110, 350);
      ctx.closePath();
      ctx.fill();

      // Striped awning
      const stripeW = 26;
      for (let sx = 0; sx < LEFT_W; sx += stripeW) {
        const even = Math.floor(sx / stripeW) % 2 === 0;
        ctx.fillStyle = even ? '#ef4444' : '#f8f5ec';
        ctx.fillRect(sx, 0, stripeW, 44);
        ctx.beginPath();
        ctx.arc(sx + stripeW / 2, 44, stripeW / 2, 0, Math.PI);
        ctx.fill();
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      // Bistro table edge & saucer
      ctx.fillStyle = '#f8f5ec';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(222, 336, 48, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(208, 314, 22, 18);
      ctx.strokeRect(208, 314, 22, 18);
    }

    // Subtle crowd silhouettes in background
    ctx.fillStyle = 'rgba(9, 13, 22, 0.22)';
    for (const cx of [36, 226]) {
      ctx.beginPath();
      ctx.arc(cx, 198, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx, 272, 36, 56, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawVictimCharacter() {
    const bob = victimState === 'green' ? Math.sin(animTime * 2.2) * 3 : Math.sin(animTime * 6) * 1.2;
    const cx = 130;
    const baseY = 235 + bob;

    ctx.save();

    // Coat / shoulders color matched loosely to theme
    const coatColor =
      locationTheme === 'oktoberfest'
        ? '#4d7c0f'
        : locationTheme === 'flughafen'
          ? '#1e3a8a'
          : locationTheme === 'ubahn'
            ? '#334155'
            : '#b45309';

    // Shoulders & torso
    ctx.fillStyle = coatColor;
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(46, 365);
    ctx.quadraticCurveTo(48, baseY - 22, cx - 34, baseY - 30);
    ctx.lineTo(cx + 34, baseY - 30);
    ctx.quadraticCurveTo(212, baseY - 22, 214, 365);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Coat lapels / shirt collar
    ctx.fillStyle = '#f8f5ec';
    ctx.beginPath();
    ctx.moveTo(cx - 24, baseY - 30);
    ctx.lineTo(cx, baseY + 26);
    ctx.lineTo(cx + 24, baseY - 30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Neck
    ctx.fillStyle = '#f5cfa0';
    ctx.fillRect(cx - 14, baseY - 58, 28, 32);
    ctx.strokeRect(cx - 14, baseY - 58, 28, 32);

    // Head with dynamic turn offset
    const headX = cx + headTurn * 18;
    const headY = baseY - 94 + (victimState === 'red' ? 10 : 0);

    // Hair back
    ctx.fillStyle = locationTheme === 'oktoberfest' ? '#78350f' : locationTheme === 'flughafen' ? '#1f2937' : '#451a03';
    ctx.beginPath();
    ctx.arc(headX, headY - 4, 42, Math.PI * 0.85, Math.PI * 2.15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Ears
    ctx.fillStyle = '#f5cfa0';
    ctx.beginPath();
    ctx.arc(headX - 38, headY + 4, 8, 0, Math.PI * 2);
    ctx.arc(headX + 38, headY + 4, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Face
    ctx.fillStyle = '#fcd5a8';
    ctx.beginPath();
    ctx.ellipse(headX, headY, 37, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hair fringe / bangs
    ctx.fillStyle = locationTheme === 'oktoberfest' ? '#92400e' : locationTheme === 'flughafen' ? '#111827' : '#5c260a';
    ctx.beginPath();
    ctx.moveTo(headX - 38, headY - 8);
    ctx.quadraticCurveTo(headX - 18, headY - 50, headX + 34, headY - 30);
    ctx.quadraticCurveTo(headX + 42, headY - 10, headX + 36, headY - 4);
    ctx.quadraticCurveTo(headX + 8, headY - 26, headX - 28, headY - 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Eyes position shifts sharply left/away when safe, straight down when red
    const eyeShiftX = headTurn * 24;
    const eyeShiftY = victimState === 'red' ? 9 : victimState === 'yellow' ? 2 : -3;

    for (const ex of [-13, 13]) {
      const x = headX + ex + eyeShiftX * 0.5;
      const y = headY + 2;
      // Sclera
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(x, y, 7.5, victimState === 'red' ? 8.5 : 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Pupil
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.arc(x + clamp(eyeShiftX * 0.16, -3, 3), y + clamp(eyeShiftY * 0.45, -2.5, 4), 3.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Eyebrows
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    if (victimState === 'green') {
      ctx.beginPath();
      ctx.moveTo(headX - 20, headY - 10);
      ctx.lineTo(headX - 6, headY - 12);
      ctx.moveTo(headX + 6, headY - 12);
      ctx.lineTo(headX + 20, headY - 10);
      ctx.stroke();
    } else if (victimState === 'yellow') {
      ctx.beginPath();
      ctx.moveTo(headX - 20, headY - 14);
      ctx.lineTo(headX - 6, headY - 8);
      ctx.moveTo(headX + 6, headY - 8);
      ctx.lineTo(headX + 20, headY - 14);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(headX - 21, headY - 13);
      ctx.lineTo(headX - 5, headY - 5);
      ctx.moveTo(headX + 5, headY - 5);
      ctx.lineTo(headX + 21, headY - 13);
      ctx.stroke();
    }

    // Mouth
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (victimState === 'green') {
      ctx.arc(headX + eyeShiftX * 0.35, headY + 18, 9, 0.15, Math.PI - 0.15);
    } else if (victimState === 'yellow') {
      ctx.moveTo(headX - 9, headY + 22);
      ctx.lineTo(headX + 9, headY + 22);
    } else {
      ctx.ellipse(headX, headY + 23, 8, 6, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#090d16';
      ctx.fill();
    }
    ctx.stroke();

    // Theme-specific prop held in left hand when calm
    if (locationTheme === 'oktoberfest') {
      const mx = 66;
      const my = 248 + bob - handRaise * 22;
      // Glass Maßkrug
      drawRoundedRect(ctx, mx - 18, my - 24, 34, 46, 5);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3;
      ctx.stroke();
      // Foam head
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(mx - 10, my - 26, 9, 0, Math.PI * 2);
      ctx.arc(mx + 1, my - 30, 11, 0, Math.PI * 2);
      ctx.arc(mx + 10, my - 25, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Handle
      ctx.beginPath();
      ctx.arc(mx - 20, my - 2, 10, Math.PI * 0.5, Math.PI * 1.5);
      ctx.stroke();
    } else if (locationTheme === 'ubahn') {
      // Glowing smartphone in hand
      const px = 68;
      const py = 252 + bob - handRaise * 26;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-0.22);
      drawRoundedRect(ctx, -12, -20, 24, 38, 4);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-8, -14, 16, 26);
      ctx.restore();
    } else if (locationTheme === 'cafe') {
      // Espresso cup near chest
      const ex = 68;
      const ey = 258 + bob - handRaise * 20;
      drawRoundedRect(ctx, ex - 13, ey - 14, 26, 24, 6);
      ctx.fillStyle = '#f8f5ec';
      ctx.fill();
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ex - 14, ey - 2, 6, Math.PI * 0.5, Math.PI * 1.5);
      ctx.stroke();
    }

    // Victim's checking hand rising toward coat pocket on yellow/red
    const pat = victimState === 'red' ? Math.sin(animTime * 16) * 6 : 0;
    const hx = 196 - handRaise * 30;
    const hy = 330 - handRaise * 56 + pat;
    ctx.fillStyle = '#fcd5a8';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(hx, hy, 18, 15, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pure geometric alert indicator on yellow/red (ZERO words)
    if (victimState === 'yellow' || victimState === 'red') {
      const pulse = 0.5 + 0.5 * Math.sin(animTime * (victimState === 'red' ? 16 : 9));
      const color = victimState === 'red' ? '#ef4444' : '#f59e0b';
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.globalAlpha = 0.55 + pulse * 0.45;
      ctx.beginPath();
      ctx.arc(headX + 54, headY - 34, 15 + pulse * 5, 0, Math.PI * 2);
      ctx.stroke();

      // Exclamation mark geometry inside triangle
      ctx.fillStyle = color;
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(headX + 54, headY - 50);
      ctx.lineTo(headX + 70, headY - 22);
      ctx.lineTo(headX + 38, headY - 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#090d16';
      ctx.fillRect(headX + 52, headY - 41, 4, 11);
      ctx.beginPath();
      ctx.arc(headX + 54, headY - 26, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Pulsing panel warning border (amber / crimson)
    if (victimState === 'yellow' || victimState === 'red') {
      const pulse = 0.5 + 0.5 * Math.sin(animTime * (victimState === 'red' ? 14 : 7));
      ctx.strokeStyle = victimState === 'red' ? '#ef4444' : '#f59e0b';
      ctx.lineWidth = victimState === 'red' ? 9 + pulse * 4 : 7 + pulse * 3;
      ctx.strokeRect(4, 4, LEFT_W - 8, CANVAS_H - 8);
      if (victimState === 'red') {
        ctx.fillStyle = `rgba(239, 68, 68, ${0.08 + pulse * 0.1 + redPulse * 0.14})`;
        ctx.fillRect(0, 0, LEFT_W, CANVAS_H);
      }
    } else if (distractActiveTimer > 0) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, LEFT_W - 6, CANVAS_H - 6);
    }

    ctx.restore();
  }

  function drawLeftPanelHud() {
    // Bottom card inside left panel with suspicion bar + distraction cooldown ring
    drawRoundedRect(ctx, 10, 358, LEFT_W - 20, 72, 12);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Suspicion bar label (compact numeric readout)
    const suspPct = Math.round(clamp(suspicion, 0, 100));
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '800 11px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('VERDACHT', 22, 376);
    ctx.textAlign = 'right';
    ctx.fillStyle = suspPct >= 75 ? '#fca5a5' : suspPct >= 40 ? '#fde68a' : '#6ee7b7';
    ctx.fillText(`${suspPct}%`, 178, 376);

    // Suspicion meter bar
    const bx = 20;
    const by = 388;
    const bw = 158;
    const bh = 22;
    drawRoundedRect(ctx, bx, by, bw, bh, 7);
    ctx.fillStyle = '#1e293b';
    ctx.fill();

    if (suspPct > 0) {
      const fillW = Math.max(8, (bw * suspPct) / 100);
      ctx.save();
      drawRoundedRect(ctx, bx, by, bw, bh, 7);
      ctx.clip();
      const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      grad.addColorStop(0, '#10b981');
      grad.addColorStop(0.5, '#f59e0b');
      grad.addColorStop(1, '#ef4444');
      ctx.fillStyle = grad;
      ctx.fillRect(bx, by, fillW, bh);
      ctx.restore();
    }

    // Segmented ticks
    ctx.strokeStyle = 'rgba(9,13,22,0.65)';
    ctx.lineWidth = 2;
    for (let t = 1; t < 4; t++) {
      const tx = bx + (bw * t) / 4;
      ctx.beginPath();
      ctx.moveTo(tx, by);
      ctx.lineTo(tx, by + bh);
      ctx.stroke();
    }
    drawRoundedRect(ctx, bx, by, bw, bh, 7);
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // Circular distraction cooldown ring
    const rx = 214;
    const ry = 394;
    const rr = 23;
    ctx.beginPath();
    ctx.arc(rx, ry, rr, 0, Math.PI * 2);
    ctx.fillStyle = distractionCd <= 0 ? '#0c4a6e' : '#1e293b';
    ctx.fill();
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3;
    ctx.stroke();

    if (distractionCd <= 0) {
      const pulse = 0.5 + 0.5 * Math.sin(animTime * 6);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(rx, ry, rr - 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.25 + pulse * 0.25;
      ctx.beginPath();
      ctx.arc(rx, ry, rr + 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#e0f2fe';
      ctx.font = '800 13px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🗣️', rx, ry + 1);
    } else {
      const ratio = 1 - distractionCd / DISTRACT_COOLDOWN;
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(rx, ry, rr - 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.ceil(distractionCd)}s`, rx, ry + 1);
    }
  }

  function drawRightXrayBackdrop() {
    const bg = ctx.createLinearGradient(RIGHT_X, 0, CANVAS_W, CANVAS_H);
    bg.addColorStop(0, '#0f172a');
    bg.addColorStop(1, '#09101d');
    ctx.fillStyle = bg;
    ctx.fillRect(RIGHT_X, 0, CANVAS_W - RIGHT_X, CANVAS_H);

    // Subtle halftone blueprint dot grid
    ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
    for (let gx = RIGHT_X + 14; gx < CANVAS_W; gx += 22) {
      for (let gy = 14; gy < CANVAS_H; gy += 22) {
        ctx.beginPath();
        ctx.arc(gx, gy, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Outer leather coat / satchel shadow
    drawRoundedRect(ctx, COAT.x + 6, COAT.y + 6, COAT.w, COAT.h, 28);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fill();

    // Outer stitched leather coat body
    const leather = ctx.createLinearGradient(COAT.x, COAT.y, COAT.x + COAT.w, COAT.y + COAT.h);
    leather.addColorStop(0, '#854d2b');
    leather.addColorStop(0.55, '#5e341c');
    leather.addColorStop(1, '#3d2010');
    drawRoundedRect(ctx, COAT.x, COAT.y, COAT.w, COAT.h, 26);
    ctx.fillStyle = leather;
    ctx.fill();
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 4.5;
    ctx.stroke();

    // Double dashed amber leather stitch
    ctx.save();
    ctx.setLineDash([7, 5]);
    drawRoundedRect(ctx, COAT.x + 11, COAT.y + 11, COAT.w - 22, COAT.h - 22, 19);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.52)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Brass corner rivets
    const rivets = [
      [COAT.x + 22, COAT.y + 22],
      [COAT.x + COAT.w - 22, COAT.y + 22],
      [COAT.x + 22, COAT.y + COAT.h - 22],
      [COAT.x + COAT.w - 22, COAT.y + COAT.h - 22],
    ];
    for (const [rx, ry] of rivets) {
      ctx.beginPath();
      ctx.arc(rx, ry, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#eab308';
      ctx.fill();
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Inner X-ray cutaway pocket frame (3 distinct cloth-lined compartments)
    ctx.save();
    drawRoundedRect(ctx, INNER.x, INNER.y, INNER.w, INNER.h, 16);
    ctx.clip();

    // Top compartment lining (slate-teal)
    ctx.fillStyle = '#162436';
    ctx.fillRect(INNER.x, INNER.y, INNER.w, zippers[0].y - INNER.y);
    // Middle compartment lining (burgundy-plum)
    ctx.fillStyle = '#2d182d';
    ctx.fillRect(INNER.x, zippers[0].y, INNER.w, zippers[1].y - zippers[0].y);
    // Bottom secret compartment lining (deep midnight-amber)
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(INNER.x, zippers[1].y, INNER.w, INNER.y + INNER.h - zippers[1].y);

    // Subtle fabric diagonal weave lines
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.045)';
    ctx.lineWidth = 2;
    for (let sx = INNER.x - INNER.h; sx < INNER.x + INNER.w + INNER.h; sx += 18) {
      ctx.beginPath();
      ctx.moveTo(sx, INNER.y);
      ctx.lineTo(sx + INNER.h, INNER.y + INNER.h);
      ctx.stroke();
    }

    // Inner stitched pocket contour for watch in middle compartment
    ctx.save();
    ctx.setLineDash([5, 4]);
    drawRoundedRect(ctx, 578, 198, 96, 82, 12);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    ctx.restore();

    // X-ray cutaway ink border
    drawRoundedRect(ctx, INNER.x, INNER.y, INNER.w, INNER.h, 16);
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3.8;
    ctx.stroke();

    // Subtle X-ray cyan corner ticks
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 2;
    const t = 14;
    const c = INNER;
    ctx.beginPath();
    ctx.moveTo(c.x + 8, c.y + 8 + t);
    ctx.lineTo(c.x + 8, c.y + 8);
    ctx.lineTo(c.x + 8 + t, c.y + 8);
    ctx.moveTo(c.x + c.w - 8 - t, c.y + 8);
    ctx.lineTo(c.x + c.w - 8, c.y + 8);
    ctx.lineTo(c.x + c.w - 8, c.y + 8 + t);
    ctx.moveTo(c.x + 8, c.y + c.h - 8 - t);
    ctx.lineTo(c.x + 8, c.y + c.h - 8);
    ctx.lineTo(c.x + 8 + t, c.y + c.h - 8);
    ctx.moveTo(c.x + c.w - 8 - t, c.y + c.h - 8);
    ctx.lineTo(c.x + c.w - 8, c.y + c.h - 8);
    ctx.lineTo(c.x + c.w - 8, c.y + c.h - 8 - t);
    ctx.stroke();

    // Glowing emerald EXIT opening at top
    const hasLoot = lootCount >= 1;
    const exitPulse = 0.5 + 0.5 * Math.sin(animTime * (hasLoot ? 8 : 3.2));
    const exitGrad = ctx.createLinearGradient(0, EXIT_ZONE.y, 0, EXIT_ZONE.y + EXIT_ZONE.h + 10);
    exitGrad.addColorStop(0, hasLoot ? '#10b981' : '#059669');
    exitGrad.addColorStop(1, '#064e3b');
    drawRoundedRect(ctx, EXIT_ZONE.x, EXIT_ZONE.y, EXIT_ZONE.w, EXIT_ZONE.h + 6, 14);
    ctx.fillStyle = exitGrad;
    ctx.fill();
    ctx.strokeStyle = hasLoot ? `rgba(110, 231, 183, ${0.7 + exitPulse * 0.3})` : '#090d16';
    ctx.lineWidth = hasLoot ? 4.5 : 3.5;
    ctx.stroke();

    // Animated upward chevron arrows inside EXIT zone
    const cx = EXIT_ZONE.x + EXIT_ZONE.w / 2;
    for (let i = 0; i < 3; i++) {
      const cy = EXIT_ZONE.y + 44 - ((animTime * 36 + i * 16) % 36);
      const alpha = 1 - Math.abs(cy - (EXIT_ZONE.y + 28)) / 24;
      ctx.strokeStyle = `rgba(236, 253, 245, ${clamp(alpha, 0.2, 0.95)})`;
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 22, cy + 7);
      ctx.lineTo(cx, cy - 5);
      ctx.lineTo(cx + 22, cy + 7);
      ctx.stroke();
    }

    ctx.fillStyle = '#ecfdf5';
    ctx.font = '900 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(hasLoot ? 'EXIT · BEUTE RAUS!' : 'EXIT', cx, EXIT_ZONE.y + 13);

    // Side stitched pouch for pocket chihuahua (right edge of coat)
    drawRoundedRect(ctx, 720, 196, 82, 86, 16);
    ctx.fillStyle = '#6b3b20';
    ctx.fill();
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.save();
    ctx.setLineDash([5, 4]);
    drawRoundedRect(ctx, 728, 204, 66, 70, 12);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();
  }

  function drawZippers() {
    for (const z of zippers) {
      const railSpan = RAIL_X2 - RAIL_X1 - 52;
      const pullX = RAIL_X1 + 26 + railSpan * z.progress;

      // Cloth tape border
      ctx.fillStyle = '#090d16';
      ctx.fillRect(INNER.x, z.y - 10, INNER.w, 20);

      // Open gap interior vs closed rail seam
      if (z.open) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.fillRect(RAIL_X1 - 2, z.y - 5, RAIL_X2 - RAIL_X1 + 4, 10);
      } else {
        ctx.fillStyle = '#020617';
        ctx.fillRect(RAIL_X1, z.y - 3, pullX - RAIL_X1, 6);
      }

      // Brass interlocking teeth
      const toothW = 9;
      for (let tx = RAIL_X1; tx < RAIL_X2 - 4; tx += 12) {
        const isParted = z.open || tx < pullX - 6;
        ctx.fillStyle = isParted ? '#ca8a04' : '#facc15';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 1.6;
        if (isParted) {
          // Parted upper & lower teeth
          ctx.fillRect(tx, z.y - 10, toothW, 5);
          ctx.strokeRect(tx, z.y - 10, toothW, 5);
          ctx.fillRect(tx, z.y + 5, toothW, 5);
          ctx.strokeRect(tx, z.y + 5, toothW, 5);
        } else {
          // Closed interlocking teeth
          const offset = Math.floor(tx / 12) % 2 === 0 ? -4 : -1;
          ctx.fillRect(tx, z.y + offset, toothW, 5);
          ctx.strokeRect(tx, z.y + offset, toothW, 5);
        }
      }

      // Bounce highlight flash when hand hits closed rail
      if (z.bounceGlow > 0) {
        ctx.strokeStyle = `rgba(250, 204, 21, ${z.bounceGlow * 0.8})`;
        ctx.lineWidth = 4;
        ctx.strokeRect(INNER.x + 2, z.y - 12, INNER.w - 4, 24);
      }

      // Golden zipper pull-tab
      const tabX = z.open ? RAIL_X2 - 20 : pullX;
      ctx.save();
      ctx.translate(tabX, z.y);
      drawRoundedRect(ctx, -12, -13, 24, 26, 6);
      ctx.fillStyle = z.open ? '#10b981' : '#f59e0b';
      ctx.fill();
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Pull-tab hole & grip groove
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.arc(0, -3, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-5, 4, 10, 3);
      ctx.restore();

      // Subtle animated rightward guide arrow beside closed zipper pull-tab
      if (!z.open) {
        const shift = (animTime * 28) % 14;
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.88)';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const ax = tabX + 22 + shift;
        if (ax < RAIL_X2 - 10) {
          ctx.beginPath();
          ctx.moveTo(ax, z.y - 6);
          ctx.lineTo(ax + 7, z.y);
          ctx.lineTo(ax, z.y + 6);
          ctx.stroke();
        }
      }
    }
  }

  function drawTraps() {
    // 4. Sticky Honey Packet (drawn beneath hand/loot)
    ctx.save();
    ctx.translate(stickyZone.x, stickyZone.y);
    ctx.fillStyle = '#d97706';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-44, -6);
    ctx.quadraticCurveTo(-50, -30, -14, -32);
    ctx.quadraticCurveTo(18, -36, 42, -16);
    ctx.quadraticCurveTo(54, 4, 34, 26);
    ctx.quadraticCurveTo(10, 38, -22, 28);
    ctx.quadraticCurveTo(-52, 22, -44, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glossy amber sheen blobs
    ctx.fillStyle = 'rgba(253, 224, 71, 0.65)';
    ctx.beginPath();
    ctx.ellipse(-16, -13, 18, 8, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(20, 8, 7, 0, Math.PI * 2);
    ctx.fill();

    // Honey dipper / jar emblem
    drawRoundedRect(ctx, -12, -8, 24, 18, 5);
    ctx.fillStyle = '#f59e0b';
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 1. Swinging Keychain (Middle compartment)
    ctx.save();
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(keyTrap.pivotX, keyTrap.pivotY);
    ctx.lineTo(keyTrap.bobX, keyTrap.bobY);
    ctx.stroke();

    // Pivot brass hook
    ctx.fillStyle = '#eab308';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(keyTrap.pivotX, keyTrap.pivotY, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Key ring + 3 hanging keys
    ctx.translate(keyTrap.bobX, keyTrap.bobY);
    if (keyTrap.ringTimer > 0) {
      ctx.strokeStyle = `rgba(250, 204, 21, ${keyTrap.ringTimer * 1.4})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 26 + (0.55 - keyTrap.ringTimer) * 28, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -4, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2;
    const keys = [
      { a: -0.45, c: '#cbd5e1' },
      { a: 0, c: '#facc15' },
      { a: 0.45, c: '#e2e8f0' },
    ];
    for (const k of keys) {
      ctx.save();
      ctx.rotate(k.a);
      ctx.fillStyle = k.c;
      drawRoundedRect(ctx, -4, 3, 8, 22, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(2, 16, 4, 3);
      ctx.fillRect(2, 21, 5, 3);
      ctx.restore();
    }
    ctx.restore();

    // 2. Mini Mousetrap (Deep compartment)
    ctx.save();
    ctx.translate(mouseTrap.x, mouseTrap.y);
    drawRoundedRect(ctx, -38, -22, 76, 44, 6);
    ctx.fillStyle = '#b45309';
    ctx.fill();
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // Wood grain stripes
    ctx.strokeStyle = 'rgba(9,13,22,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-34, -8);
    ctx.lineTo(34, -8);
    ctx.moveTo(-34, 8);
    ctx.lineTo(34, 8);
    ctx.stroke();

    // Spring coil in center
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-10, -4, 20, 8);
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2;
    ctx.strokeRect(-10, -4, 20, 8);

    // Cheese wedge on right
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(14, 10);
    ctx.lineTo(30, -2);
    ctx.lineTo(30, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Wire striker bar (flips over right side once triggered)
    ctx.strokeStyle = mouseTrap.triggered ? '#ef4444' : '#e2e8f0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    if (mouseTrap.triggered) {
      ctx.moveTo(0, -16);
      ctx.lineTo(28, -16);
      ctx.lineTo(28, 16);
      ctx.lineTo(0, 16);
    } else {
      ctx.moveTo(0, -16);
      ctx.lineTo(-28, -16);
      ctx.lineTo(-28, 16);
      ctx.lineTo(0, 16);
    }
    ctx.stroke();

    // Pure geometric starburst on trigger (zero text)
    if (mouseTrap.flashTimer > 0) {
      ctx.strokeStyle = `rgba(248, 113, 113, ${mouseTrap.flashTimer * 1.8})`;
      ctx.lineWidth = 3.5;
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8 + animTime * 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 26, Math.sin(a) * 26);
        ctx.lineTo(Math.cos(a) * 44, Math.sin(a) * 44);
        ctx.stroke();
      }
    }
    ctx.restore();

    // 3. Pocket Chihuahua peeking from stitched side pouch
    const dogJitterX = chihuahuaActive ? Math.sin(animTime * 48) * 3.5 : 0;
    const dogJitterY = chihuahuaActive ? Math.cos(animTime * 42) * 2.5 : 0;
    ctx.save();
    ctx.translate(chihuahua.x + dogJitterX, chihuahua.y + dogJitterY);

    // Danger radius ring (faint dashed circle)
    if (distractActiveTimer <= 0) {
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = chihuahuaActive ? 'rgba(239, 68, 68, 0.72)' : 'rgba(248, 113, 113, 0.22)';
      ctx.lineWidth = chihuahuaActive ? 3 : 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, chihuahua.dangerRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Large pointed ears
    ctx.fillStyle = '#d6a471';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-10, -14);
    ctx.lineTo(-20, -38);
    ctx.lineTo(4, -20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(6, -16);
    ctx.lineTo(18, -40);
    ctx.lineTo(24, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner pink ears
    ctx.fillStyle = '#f9a8d4';
    ctx.beginPath();
    ctx.moveTo(-9, -18);
    ctx.lineTo(-15, -31);
    ctx.lineTo(0, -21);
    ctx.closePath();
    ctx.fill();

    // Head
    ctx.fillStyle = '#e5b887';
    ctx.beginPath();
    ctx.ellipse(2, -4, 22, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Eyes (sleepy when distracted, wide/angry when hand is close)
    if (distractActiveTimer > 0) {
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-11, -6);
      ctx.lineTo(-3, -6);
      ctx.moveTo(5, -6);
      ctx.lineTo(13, -6);
      ctx.stroke();
      // Calm blue dot bubbles
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(-18, -28 + Math.sin(animTime * 4) * 3, 4, 0, Math.PI * 2);
      ctx.arc(-26, -38 + Math.cos(animTime * 4) * 3, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      for (const ex of [-7, 9]) {
        ctx.fillStyle = '#090d16';
        ctx.beginPath();
        ctx.arc(ex, -6, chihuahuaActive ? 4.8 : 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex - 1.2, -7.5, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      if (chihuahuaActive) {
        // Alert sound wave arcs (no text!)
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 3;
        const w = (Math.sin(chihuahua.barkWave) * 0.5 + 0.5) * 6;
        ctx.beginPath();
        ctx.arc(-24, -4, 10 + w, Math.PI * 0.7, Math.PI * 1.3);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-24, -4, 18 + w, Math.PI * 0.75, Math.PI * 1.25);
        ctx.stroke();
      }
    }

    // Snout & nose
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.ellipse(-6, 5, 10, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.arc(-11, 3, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawLootIcon(id, x, y, scale = 1, isDirt = false, pokeballKind = 'pokeball') {
    if (id === 'pokeball') {
      drawPopArtPokeballPickup(ctx, x, y, 17 * scale, pokeballKind, animTime);
      return;
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2.8;

    if (id === 'coins') {
      // Gold coin roll
      drawRoundedRect(ctx, -20, -10, 40, 20, 6);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      for (const ox of [-10, 0, 10]) {
        ctx.fillRect(ox - 2, -10, 4, 20);
      }
      ctx.beginPath();
      ctx.ellipse(-18, 0, 5, 10, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#facc15';
      ctx.fill();
      ctx.stroke();
    } else if (id === 'wallet') {
      // Thick leather billfold with peeking euro bills
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(-16, -20, 28, 14);
      ctx.strokeRect(-16, -20, 28, 14);
      drawRoundedRect(ctx, -22, -12, 44, 28, 6);
      ctx.fillStyle = '#7c2d12';
      ctx.fill();
      ctx.stroke();
      drawRoundedRect(ctx, 6, -4, 18, 12, 4);
      ctx.fillStyle = '#9a3412';
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(14, 2, 2.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === 'watch') {
      // Velvet jeweler case with golden signet ring
      drawRoundedRect(ctx, -18, -16, 36, 32, 7);
      ctx.fillStyle = '#7c2d12';
      ctx.fill();
      ctx.stroke();
      drawRoundedRect(ctx, -13, -11, 26, 22, 4);
      ctx.fillStyle = '#1e1b4b';
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.arc(0, 2, 7.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(6, -4);
      ctx.lineTo(0, 0);
      ctx.lineTo(-6, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (id === 'dossier' || id === 'phone' || isDirt) {
      // Manila Geheimakte / Beweismaterial folder with crimson wax seal
      drawRoundedRect(ctx, -21, -18, 18, 8, 3);
      ctx.fillStyle = '#d97706';
      ctx.fill();
      ctx.stroke();
      drawRoundedRect(ctx, -22, -13, 44, 30, 5);
      ctx.fillStyle = '#fbbf24';
      ctx.fill();
      ctx.stroke();
      // Peeking white evidence sheet
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-16, -9, 28, 8);
      ctx.strokeRect(-16, -9, 28, 8);
      // Red diagonal classified band & wax seal
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-16, 3, 22, 6);
      ctx.beginPath();
      ctx.arc(12, 5, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawLootItems() {
    for (const item of lootItems) {
      if (item.grabbed) continue;
      const pulse = 0.5 + 0.5 * Math.sin(animTime * 4.5 + item.x * 0.04);

      // Halo glow
      const halo = ctx.createRadialGradient(item.x, item.y, 4, item.x, item.y, item.r + 14 + pulse * 4);
      if (item.isPokeball) {
        halo.addColorStop(0, 'rgba(239, 68, 68, 0.52)');
        halo.addColorStop(1, 'rgba(239, 68, 68, 0)');
      } else if (item.isDirt) {
        halo.addColorStop(0, 'rgba(56, 189, 248, 0.52)');
        halo.addColorStop(1, 'rgba(56, 189, 248, 0)');
      } else {
        halo.addColorStop(0, 'rgba(250, 204, 21, 0.42)');
        halo.addColorStop(1, 'rgba(250, 204, 21, 0)');
      }
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(item.x, item.y, item.r + 18, 0, Math.PI * 2);
      ctx.fill();

      drawLootIcon(item.id, item.x, item.y, 1, item.isDirt, item.pokeballKind);

      // Compact price/dirt/ball pill tag
      const tag = item.isPokeball
        ? item.pokeballKind === 'superball'
          ? 'SUPERBALL'
          : 'POKÉBALL'
        : item.isDirt
          ? `BEWEIS +${item.value}€`
          : `${item.value} €`;
      ctx.font = '800 10.5px "JetBrains Mono", monospace';
      const tw = ctx.measureText(tag).width + 10;
      drawRoundedRect(ctx, item.x - tw / 2, item.y + item.r - 1, tw, 16, 6);
      ctx.fillStyle = item.isPokeball ? '#fca5a5' : item.isDirt ? '#38bdf8' : '#fef08a';
      ctx.fill();
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#090d16';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, item.x, item.y + item.r + 7);
    }
  }

  function drawHand() {
    // Motion trail
    for (const tr of hand.trail) {
      const a = (tr.life / 0.16) * 0.28;
      ctx.fillStyle = stickyTimer > 0 ? `rgba(245, 158, 11, ${a})` : `rgba(56, 189, 248, ${a})`;
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, 10, 0, Math.PI * 2);
      ctx.fill();
    }

    // Grabbed miniature loot icons fanned next to gloved wrist
    const grabbed = lootItems.filter((it) => it.grabbed);
    for (let i = 0; i < grabbed.length; i++) {
      const it = grabbed[i];
      const ox = (i - (grabbed.length - 1) / 2) * 18;
      const oy = -26 - Math.abs(i - (grabbed.length - 1) / 2) * 4;
      drawLootIcon(it.id, hand.x + ox, hand.y + oy, 0.48, it.isDirt);
    }

    ctx.save();
    ctx.translate(hand.x, hand.y);
    ctx.rotate(hand.angle);

    // Status rim tint glow around glove
    if (stickyTimer > 0) {
      ctx.fillStyle = 'rgba(245, 158, 11, 0.45)';
      ctx.beginPath();
      ctx.arc(0, 2, HAND_RADIUS + 9, 0, Math.PI * 2);
      ctx.fill();
    } else if (stunTimer > 0) {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.55)';
      ctx.beginPath();
      ctx.arc(0, 2, HAND_RADIUS + 10, 0, Math.PI * 2);
      ctx.fill();
    } else if (victimState === 'red') {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 2, HAND_RADIUS + 8, 0, Math.PI * 2);
      ctx.stroke();
    } else if (lootCount >= 1) {
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.72)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 2, HAND_RADIUS + 7, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Pop-Art black leather glove
    const gloveFill = stunTimer > 0 ? '#7f1d1d' : '#111827';
    const rim = stickyTimer > 0 ? '#f59e0b' : lootCount >= 1 ? '#34d399' : '#38bdf8';

    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3.2;
    ctx.fillStyle = gloveFill;

    // 4 fingers reaching downward into coat
    const fingerSpecs = [
      { x: -12, y: 12, h: 15, r: 0.1 },
      { x: -4, y: 14, h: 18, r: 0.03 },
      { x: 4, y: 14, h: 17, r: -0.04 },
      { x: 12, y: 11, h: 14, r: -0.14 },
    ];
    for (const f of fingerSpecs) {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.r);
      drawRoundedRect(ctx, -4, -4, 8, f.h, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Thumb
    ctx.save();
    ctx.translate(-17, 5);
    ctx.rotate(0.65);
    drawRoundedRect(ctx, -4, -3, 8, 15, 4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Palm
    drawRoundedRect(ctx, -16, -9, 32, 25, 10);
    ctx.fill();
    ctx.stroke();

    // Cuff + neon rim band
    drawRoundedRect(ctx, -14, -18, 28, 11, 4);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = rim;
    ctx.fillRect(-11, -13, 22, 3.5);

    // Knuckle accent highlight
    ctx.strokeStyle = stickyTimer > 0 ? '#fbbf24' : 'rgba(248, 250, 252, 0.32)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-9, 2);
    ctx.lineTo(9, 2);
    ctx.stroke();

    ctx.restore();
  }

  function drawEffects() {
    for (const r of rings) {
      ctx.save();
      ctx.globalAlpha = clamp(r.life / r.maxLife, 0, 1);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.lineWidth;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawDivider() {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(LEFT_W, 0, DIVIDER_W, CANVAS_H);
    // Subtle vertical brass rivets
    for (let y = 36; y < CANVAS_H; y += 92) {
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(LEFT_W + DIVIDER_W / 2, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function render() {
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (shakeTimer > 0) {
      const sx = (Math.random() - 0.5) * shakeIntensity * 2;
      const sy = (Math.random() - 0.5) * shakeIntensity * 2;
      ctx.translate(sx, sy);
    }

    drawLeftBackdrop();
    drawVictimCharacter();
    drawLeftPanelHud();

    drawRightXrayBackdrop();
    drawZippers();
    drawTraps();
    drawLootItems();
    drawHand();
    drawEffects();
    drawDivider();

    // Subtle red frame flash around right panel when moving during red
    if (victimState === 'red' && Math.hypot(hand.vx, hand.vy) > 16) {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
      ctx.lineWidth = 6;
      ctx.strokeRect(RIGHT_X + 3, 3, CANVAS_W - RIGHT_X - 6, CANVAS_H - 6);
    } else if (bounceFlash > 0) {
      ctx.strokeStyle = `rgba(250, 204, 21, ${bounceFlash * 1.4})`;
      ctx.lineWidth = 4;
      ctx.strokeRect(RIGHT_X + 2, 2, CANVAS_W - RIGHT_X - 4, CANVAS_H - 4);
    }

    ctx.restore();
  }

  function frame(nowMs) {
    if (cleanedUp) return;
    if (!lastFrameMs) lastFrameMs = nowMs;
    const dt = clamp((nowMs - lastFrameMs) / 1000, 0, 0.05);
    lastFrameMs = nowMs;

    step(dt);
    render();
    rafId = window.requestAnimationFrame(frame);
  }

  // ---------------- INPUT HANDLERS ----------------

  function clientToCanvas(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_W / (rect.width || CANVAS_W);
    const scaleY = CANVAS_H / (rect.height || CANVAS_H);
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }

  function onPointerDown(e) {
    if (phase !== 'playing' || readyOverlay?.isWaiting()) return;
    const pt = clientToCanvas(e.clientX, e.clientY);
    // Clicking the circular distraction ring inside left panel triggers distraction too
    if (Math.hypot(pt.x - 214, pt.y - 394) <= 28) {
      triggerDistraction();
      return;
    }
    dragActive = true;
    activePointerId = e.pointerId;
    pointerTarget = pt;
    canvas.classList.add('is-dragging');
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without capture
    }
  }

  function onPointerMove(e) {
    if (!dragActive || phase !== 'playing' || readyOverlay?.isWaiting()) return;
    if (activePointerId !== null && e.pointerId !== activePointerId) return;
    pointerTarget = clientToCanvas(e.clientX, e.clientY);
  }

  function onPointerUp(e) {
    if (activePointerId !== null && e.pointerId !== activePointerId) return;
    dragActive = false;
    activePointerId = null;
    pointerTarget = null;
    canvas.classList.remove('is-dragging');
  }

  const keyToCanonicalCode = (e) => {
    const c = e.code;
    if (
      c === 'ArrowUp' || c === 'ArrowDown' || c === 'ArrowLeft' || c === 'ArrowRight' ||
      c === 'KeyW' || c === 'KeyA' || c === 'KeyS' || c === 'KeyD'
    ) {
      return c;
    }
    const lower = String(e.key || '').toLowerCase();
    return {
      arrowup: 'ArrowUp',
      arrowdown: 'ArrowDown',
      arrowleft: 'ArrowLeft',
      arrowright: 'ArrowRight',
      w: 'KeyW',
      a: 'KeyA',
      s: 'KeyS',
      d: 'KeyD',
    }[lower] || null;
  };

  function onKeyDown(e) {
    if (phase !== 'playing') {
      if (e.key === 'Enter' || e.key === ' ' || e.code === 'Space' || e.key === 'Escape') {
        e.preventDefault();
        const exitBtn = container?.querySelector?.('[data-plf-finish-exit="1"]');
        if (exitBtn) exitBtn.click();
        else finishOnce();
      }
      return;
    }
    if (e.key === 'Escape' && !hasHostAbort) {
      e.preventDefault();
      finishOnce({
        won: false,
        cashStolen: 0,
        gotBonusDirt: false,
        reasonIfCaught: 'Abgebrochen',
        lootCount: 0,
        hpDamage: 0,
        cancelled: true,
      });
      return;
    }
    if (readyOverlay?.isWaiting()) return;
    const code = e.code;
    const isSpace = code === 'Space' || e.key === ' ';
    const moveCode = keyToCanonicalCode(e);
    if (moveCode || isSpace) {
      e.preventDefault();
    }
    if (isSpace) {
      if (!e.repeat) triggerDistraction();
      return;
    }
    if (moveCode) {
      keysHeld.add(moveCode);
    }
  }

  function onKeyUp(e) {
    const moveCode = keyToCanonicalCode(e);
    if (moveCode) keysHeld.delete(moveCode);
    if (e.code) keysHeld.delete(e.code);
  }

  function onWindowBlur() {
    keysHeld.clear();
    dragActive = false;
    activePointerId = null;
    pointerTarget = null;
    canvas.classList.remove('is-dragging');
  }

  function onDistractClick(e) {
    e.preventDefault();
    if (readyOverlay?.isWaiting()) return;
    triggerDistraction();
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onWindowBlur);
  if (distractBtn) {
    distractBtn.addEventListener('click', onDistractClick);
  }

  // Test hooks
  const getStateHook = () => ({
    phase,
    victimState,
    locationTheme,
    lootGrabbed: lootCount,
    cashStolen,
    suspicion: Math.round(suspicion),
    distractionCd: Number(distractionCd.toFixed(2)),
    trapsCount: 4,
    zippersOpen: zippers.filter((z) => z.open).length,
    timeLeft: Number(timeLeft.toFixed(2)),
    finished,
    itemKinds: lootItems.map((it) => it.id),
    hasDossier: lootItems.some((it) => it.id === 'dossier'),
    hasPokeball: lootItems.some((it) => it.id === 'pokeball'),
    readyWaiting: Boolean(readyOverlay?.isWaiting()),
    hasExitBtn: Boolean(container?.querySelector?.('[data-plf-finish-exit="1"]')),
  });

  const forceEndHook = (won = true) => {
    if (won) {
      cashStolen = 420;
      gotBonusDirt = true;
      lootCount = 2;
      hpDamage = 0;
      reasonIfCaught = '';
      endGame('won', { forced: true, wonOverride: true });
    } else {
      suspicion = 100;
      cashStolen = 0;
      gotBonusDirt = false;
      lootCount = 0;
      reasonIfCaught = reasonIfCaught || `Beim Taschendiebstahl in ${safeLocation} erwischt!`;
      endGame('caught', { forced: true, wonOverride: false });
    }
  };

  if (typeof window !== 'undefined') {
    window.__PLF_PICKPOCKET_STATE__ = getStateHook;
    window.__PLF_PICKPOCKET_FORCE_END__ = forceEndHook;
  }

  function cleanup() {
    if (cleanedUp) return;
    cleanedUp = true;
    readyOverlay?.destroy();

    if (rafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }

    for (const tid of pendingTimers) {
      clearTimeout(tid);
    }
    pendingTimers.clear();

    canvas.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onWindowBlur);
    if (distractBtn) {
      distractBtn.removeEventListener('click', onDistractClick);
    }

    if (typeof window !== 'undefined') {
      if (window.__PLF_PICKPOCKET_STATE__ === getStateHook) {
        delete window.__PLF_PICKPOCKET_STATE__;
      }
      if (window.__PLF_PICKPOCKET_FORCE_END__ === forceEndHook) {
        delete window.__PLF_PICKPOCKET_FORCE_END__;
      }
    }

    try {
      const active = document?.activeElement;
      if (active && container?.contains?.(active) && typeof active.blur === 'function') {
        active.blur();
      }
    } catch {
      // Ignore blur errors
    }

    shell.destroy();
  }

  syncHud();
  render();
  rafId = window.requestAnimationFrame(frame);

  return cleanup;
}
