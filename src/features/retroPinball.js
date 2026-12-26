// Project Love Fighter v1.5 – Retro Pop-Art „3D Pinball Space Cadet“ Edition
// Two-column arcade cabinet (900x580): rich illustrated playfield + elevated ramp + 12-lamp mission ring
// + coiled steel plunger + glowing slingshots (56px flipper clearance + anti-stuck watchdog!)
// + Space-Cadet blue dot-matrix LED backglass console!

import { mountComicStageShell } from '../ui/comicStageShell.js';
import { mountReadyOverlay } from '../ui/readyOverlay.js';
import { showCenteredResultOverlay } from '../ui/centeredResultOverlay.js';

const CW = 900;
const CH = 580;
const PF_W = 556; // Left playfield width
const WALL_L = 22;
const WALL_R = PF_W - 44; // 512 (shooter lane is 512..546)
const LANE_X = 528;
const BALL_R = 9;
const GRAVITY = 690;

const SCENARIOS = {
  mediamarkt_8bit: {
    id: 'mediamarkt_8bit',
    title: '🕹️ MEDIAMARKT-RABATT-FLIPPER: KNACK CHRIS’ REKORD!',
    subtitle: 'Retro Arcade-Cabinet · L-O-V-E Multiball & Cosmic Ramp',
    targetScore: 22000,
    accent: '#22d3ee',
    secondary: '#facc15',
    bgTop: '#071226',
    bgBot: '#0f172a',
    rail: '#22d3ee',
    rampA: '#7c3aed',
    rampB: '#a855f7',
    bumpers: ['#06b6d4', '#ec4899', '#facc15'],
    dropLetters: ['L', 'O', 'V', 'E'],
    jackpotLabel: '8-BIT JACKPOT',
    npcPortrait: 'gamerChris',
    npcName: 'Chris (Gaming)',
    ledColor: '#38bdf8',
  },
  gleis44_techno: {
    id: 'gleis44_techno',
    title: '🔊 GLEIS-44-BACKSTAGE-FLIPPER: HOL DIR DEN VIP-PASS!',
    subtitle: '128-BPM Synthwave-Cabinet · D-R-O-P Multiball',
    targetScore: 24000,
    accent: '#c084fc',
    secondary: '#10b981',
    bgTop: '#16072b',
    bgBot: '#090d16',
    rail: '#c084fc',
    rampA: '#ec4899',
    rampB: '#a855f7',
    bumpers: ['#a855f7', '#10b981', '#f43f5e'],
    dropLetters: ['D', 'R', 'O', 'P'],
    jackpotLabel: 'BASS JACKPOT',
    npcPortrait: 'jakl',
    npcName: 'Jakl',
    ledColor: '#a78bfa',
  },
  wiesn_spielhalle: {
    id: 'wiesn_spielhalle',
    title: '🥨 WIESN-LEBKUCHENHERZ-FLIPPER: SCHIESS DAS HERZ FÜR DEINEN SCHATZ!',
    subtitle: 'Oktoberfest-Kult-Automat · Lebkuchenherz-Multiball',
    targetScore: 21000,
    accent: '#fbbf24',
    secondary: '#38bdf8',
    bgTop: '#0d2240',
    bgBot: '#1c1410',
    rail: '#fbbf24',
    rampA: '#0284c7',
    rampB: '#38bdf8',
    bumpers: ['#38bdf8', '#f59e0b', '#ef4444'],
    dropLetters: ['L', 'O', 'V', 'E'],
    jackpotLabel: 'GLOCKEN JACKPOT',
    npcPortrait: 'patrick',
    npcName: 'Patrick',
    ledColor: '#fde047',
  },
};

export function launchRetroPinball(container, options, deps, onFinish) {
  const { showBriefing, portraits, sound } = deps;
  const sc = SCENARIOS[options?.scenario] || SCENARIOS.mediamarkt_8bit;
  const diff = Math.max(0.6, Math.min(2.5, options?.difficulty ?? 1));
  const targetScore = Math.round(sc.targetScore * (0.85 + diff * 0.15));

  let destroyed = false;
  let innerCleanup = null;

  const closeBrief = showBriefing(
    container,
    {
      title: sc.title,
      subtitle: `${sc.subtitle} · Ziel: ${targetScore.toLocaleString('de-DE')} PTS`,
      icon: '🕹️',
      goal: `Inspiriert vom legendären <strong>Windows 3D Pinball Space Cadet</strong>! Schieße die Kugel durch die <strong>Rampe</strong>, aktiviere den <strong>12-Lampen-Missionsring</strong>, räum <strong>${sc.dropLetters.join('-')}</strong> für <strong>3-Kugel-Multiball</strong> ab und knacke <strong>${targetScore.toLocaleString('de-DE')} Punkte</strong>!`,
      controls: [
        '<strong>LEERTASTE / ↓ (halten &amp; loslassen):</strong> Feder-Plunger spannen &amp; abschießen',
        '<strong>A / ← / ShiftLinks:</strong> Linker Flipperfinger',
        '<strong>D / → / ShiftRechts:</strong> Rechter Flipperfinger',
        '<strong>W / ↑:</strong> Sanft anstoßen (Nudge) · <strong>ESC</strong> = Abbrechen',
      ],
      risk: '3 Stahlkugeln (je 8s Ball-Saver-Schild beim Abschuss) · Anti-Stuck-Schutz verhindert Hängenbleiben!',
      accentColor: sc.accent,
    },
    () => {
      if (!destroyed) innerCleanup = startCabinet();
    }
  );

  function startCabinet() {
    let finished = false;
    let rafId = 0;
    let lastT = performance.now();
    let score = 0;
    let ballsLeft = 3;
    let ballNum = 1;
    let multiplier = 1;
    let combo = 0;
    let maxCombo = 0;
    let comboTimer = 0;
    let jackpotsHit = 0;
    let ballSaver = 8.0;
    let missionRing = 0; // 0..12
    let ledTicker = 'HOLD SPACE TO LAUNCH!';
    let shake = 0;
    let tiltTimer = 0;
    let nudgeCount = 0;
    let plungerPull = 0; // 0..1
    let plungerHeld = false;
    let leftHeld = false;
    let rightHeld = false;
    let flipL = 0.44;
    let flipR = Math.PI - 0.44;
    let prevFlipL = flipL;
    let prevFlipR = flipR;
    let slingFlashL = 0;
    let slingFlashR = 0;
    let readyOverlay = null;

    let balls = [];
    let particles = [];
    let popups = [];

    const bumpers = [
      { x: 210, y: 158, r: 26, color: sc.bumpers[0], flash: 0, pts: 450, label: '450' },
      { x: 318, y: 170, r: 26, color: sc.bumpers[1], flash: 0, pts: 450, label: '450' },
      { x: 262, y: 236, r: 28, color: sc.bumpers[2], flash: 0, pts: 600, label: '600' },
    ];

    const rollovers = [
      { x: 186, y: 68, lit: false, pts: 300 },
      { x: 256, y: 62, lit: false, pts: 300 },
      { x: 326, y: 68, lit: false, pts: 300 },
    ];

    const drops = sc.dropLetters.map((ch, i) => ({
      ch,
      x: i < 2 ? 60 : 458,
      y: 236 + (i % 2) * 38,
      down: false,
      flash: 0,
    }));

    const PIVOT_LX = 160;
    const PIVOT_LY = 506;
    const PIVOT_RX = 356;
    const PIVOT_RY = 506;
    const FLIP_LEN = 76;

    // Walls (generous clearance between slingshots and flippers + zero-gap lower apron guards!)
    const segs = [
      // Outer angled inlanes connected directly to flipper pivots (zero gap!)
      { x1: WALL_L, y1: 424, x2: PIVOT_LX, y2: PIVOT_LY, kick: 0, apron: true },
      { x1: WALL_R, y1: 424, x2: PIVOT_RX, y2: PIVOT_RY, kick: 0, apron: true },
      // Solid backup apron segments underneath the inlanes
      { x1: WALL_L, y1: 444, x2: PIVOT_LX - 4, y2: PIVOT_LY + 14, kick: 0, apron: true },
      { x1: WALL_R, y1: 444, x2: PIVOT_RX + 4, y2: PIVOT_RY + 14, kick: 0, apron: true },
      // Vertical side stops preventing side drain past flipper pivots
      { x1: PIVOT_LX - 4, y1: PIVOT_LY + 14, x2: PIVOT_LX - 4, y2: CH, kick: 0, apron: true },
      { x1: PIVOT_RX + 4, y1: PIVOT_RY + 14, x2: PIVOT_RX + 4, y2: CH, kick: 0, apron: true },
      // Slingshot triangles (raised well above flippers!)
      { x1: 86, y1: 368, x2: 132, y2: 438, kick: 540, sling: 'L' },
      { x1: 430, y1: 368, x2: 384, y2: 438, kick: 540, sling: 'R' },
      { x1: 86, y1: 368, x2: 72, y2: 420, kick: 0 },
      { x1: 430, y1: 368, x2: 444, y2: 420, kick: 0 },
      // Divider between shooter lane and main playfield (with top gate gap!)
      { x1: WALL_R, y1: 112, x2: WALL_R, y2: CH - 10, kick: 0 },
      // Top rollover divider fins
      { x1: 221, y1: 44, x2: 221, y2: 86, kick: 0 },
      { x1: 291, y1: 44, x2: 291, y2: 86, kick: 0 },
    ];

    function spawnBall(inLane = true) {
      balls.push({
        x: inLane ? LANE_X : 120 + Math.random() * 200,
        y: inLane ? 516 : 120,
        vx: inLane ? 0 : (Math.random() - 0.5) * 180,
        vy: inLane ? 0 : 120,
        inLane,
        trail: [],
        onRamp: false,
        rampT: 0,
        stuckTime: 0,
      });
    }
    spawnBall(true);

    const imgNpc = new Image();
    if (portraits?.[sc.npcPortrait]) imgNpc.src = portraits[sc.npcPortrait];

    const hasHostAbort = Boolean(container.closest('.modal-card')?.querySelector('.minigame-abort-bar'));
    const getBadges = () => [
      { icon: '🎱', label: `BALL ${ballNum} / 3`, tone: 'amber' },
      { icon: '🏆', label: `${score.toLocaleString('de-DE')} / ${targetScore.toLocaleString('de-DE')}`, tone: score >= targetScore ? 'emerald' : 'ocean' },
      { icon: '⚡', label: `${multiplier}× MULT`, tone: 'dark' },
    ];

    container.innerHTML = '';
    const shell = mountComicStageShell(container, {
      title: sc.title,
      subtitle: `${sc.subtitle} · Ziel: ${targetScore.toLocaleString('de-DE')} PTS`,
      portraitUrl: portraits?.[sc.npcPortrait] || '',
      badges: getBadges(),
      controlsHint: 'LEERTASTE / ↓ halten & loslassen: Plunger · A / ← & D / →: Flipperfinger · W / ↑: Nudge',
      accent: sc.accent,
      hasHostAbort,
      onAbort: () => completeOnce({ won: score >= targetScore, score, maxCombo, jackpotsHit }),
    });

    const abortBtn = shell.headerEl.querySelector('[data-plf-abort="1"]');
    if (!hasHostAbort && abortBtn) abortBtn.id = 'pb-quit-btn';

    shell.stageEl.style.cssText = 'padding:8px; background:#020617; display:flex; flex-direction:column; align-items:center; gap:6px;';
    shell.stageEl.innerHTML = `
      <span id="pb-top-tag" style="display:none;">BALL 1 / 3</span>
      <div id="pb-stage" style="position:relative; width:100%; display:flex; justify-content:center;">
        <canvas id="pb-canvas" class="minigame-canvas" width="${CW}" height="${CH}" style="width:100%; max-width:${CW}px; aspect-ratio:${CW} / ${CH}; border:3px solid #475569; border-radius:10px;"></canvas>
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap; justify-content:center;">
        <button id="pb-btn-l" class="btn" style="padding:5px 14px; font-size:12.5px;">◀ Links [A / ←]</button>
        <button id="pb-btn-launch" class="btn btn-amber" style="padding:5px 16px; font-size:12.5px;">🚀 Plunger halten [SPACE]</button>
        <button id="pb-btn-nudge" class="btn" style="padding:5px 12px; font-size:12.5px;">💥 Nudge [W]</button>
        <button id="pb-btn-r" class="btn" style="padding:5px 14px; font-size:12.5px;">Rechts [D / →] ▶</button>
      </div>
    `;

    const stageEl = shell.stageEl.querySelector('#pb-stage');
    const canvas = shell.stageEl.querySelector('#pb-canvas');
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(CW * dpr);
    canvas.height = Math.round(CH * dpr);
    const elTopTag = shell.stageEl.querySelector('#pb-top-tag');
    let lastBadgeKey = '';
    const syncPinballBadges = () => {
      const key = `${ballNum}:${score}:${multiplier}`;
      if (key !== lastBadgeKey) {
        lastBadgeKey = key;
        shell.setBadges(getBadges());
      }
    };
    let exitDispatched = false;
    let finishPayload = null;
    let cleanedUp = false;
    let resultOverlay = null;

    readyOverlay = mountReadyOverlay(stageEl, {
      title: 'Space Pinball',
      badge: '3 KUGELN · MULTIBALL',
      playerColor: '#38bdf8',
      playerLabel: 'SILBERKUGEL RECHTS IM ABSCHUSS',
      accentColor: '#38bdf8',
      controls: [
        'SPACE / ↓ halten & loslassen: Plunger abschießen',
        'A / ← & D / →: Flipperfinger · W / ↑: Nudge',
        `Ziel: ${targetScore.toLocaleString('de-DE')} Punkte`,
      ],
      onStart: () => {
        lastT = performance.now();
      },
    });

    function addScore(pts, x, y, color = '#fde047', msg = null) {
      const gained = Math.round(pts * multiplier);
      score += gained;
      combo++;
      comboTimer = 2.6;
      if (combo > maxCombo) maxCombo = combo;
      if (x && y) popups.push({ x, y, text: msg || `+${gained}`, color, life: 0.75 });
    }

    function addSparks(x, y, color, count = 10) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 60 + Math.random() * 170;
        particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color, life: 0.35 + Math.random() * 0.25 });
      }
    }

    function triggerJackpot() {
      jackpotsHit++;
      addScore(3500, 260, 320, '#fde047', `JACKPOT +${3500 * multiplier}!`);
      ledTicker = `${sc.jackpotLabel}!`;
      sound?.loveFanfare?.();
      shake = 8;
      addSparks(260, 320, '#fde047', 26);
    }

    function launchPlunger() {
      const b = balls.find((x) => x.inLane && x.y > 460);
      if (!b) return;
      const power = 0.62 + plungerPull * 0.45;
      b.vy = -1080 * power;
      b.vx = -22 + Math.random() * 12;
      sound?.tone?.(220, 0.08, 'sawtooth', 0.09, 640);
      ledTicker = 'BALL LAUNCHED! HIT THE RAMP!';
      plungerPull = 0;
    }

    function collideSegment(b, x1, y1, x2, y2, restitution = 0.65, kick = 0, extraVelX = 0, extraVelY = 0) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const l2 = dx * dx + dy * dy;
      if (l2 < 1e-5) return false;
      const t = Math.max(0, Math.min(1, ((b.x - x1) * dx + (b.y - y1) * dy) / l2));
      const cx = x1 + t * dx;
      const cy = y1 + t * dy;
      const dist = Math.hypot(b.x - cx, b.y - cy);
      if (dist >= BALL_R || dist < 1e-4) return false;
      const nx = (b.x - cx) / dist;
      const ny = (b.y - cy) / dist;
      b.x = cx + nx * (BALL_R + 0.5);
      b.y = cy + ny * (BALL_R + 0.5);
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        b.vx -= (1 + restitution) * vn * nx;
        b.vy -= (1 + restitution) * vn * ny;
      }
      if (kick > 0) {
        b.vx += nx * kick;
        b.vy += ny * kick;
      }
      b.vx += extraVelX;
      b.vy += extraVelY;
      return true;
    }

    function completeOnce(override = null) {
      if (exitDispatched || destroyed) return;
      exitDispatched = true;
      const p = override || finishPayload || { won: score >= targetScore, score, maxCombo, jackpotsHit };
      cleanup();
      onFinish(p);
    }

    function finishGame() {
      if (finished) return;
      finished = true;
      readyOverlay?.destroy();
      const won = score >= targetScore;
      finishPayload = { won, score, maxCombo, jackpotsHit };
      ledTicker = won ? 'HIGHSCORE BEATEN!!' : 'GAME OVER';
      won ? sound?.loveFanfare?.() : sound?.bump?.();
      resultOverlay = showCenteredResultOverlay(stageEl, {
        won,
        stampText: won ? 'SIEG!' : 'GAME OVER',
        summaryHtml: `${won ? '🏆 HIGHSCORE GEKNACKT!' : '🕹️ SPIEL BEENDET'}<br><span style="color:#fde047; font-size:15px;">${score.toLocaleString('de-DE')} Pkt. · Max-Combo: ${maxCombo}×</span>`,
        exitBtnId: 'pb-exit-btn',
        onExit: () => completeOnce(),
      });
    }

    function updatePhysics(dt) {
      if (shake > 0) shake = Math.max(0, shake - dt * 28);
      if (tiltTimer > 0) tiltTimer = Math.max(0, tiltTimer - dt);
      if (ballSaver > 0) ballSaver = Math.max(0, ballSaver - dt);
      if (slingFlashL > 0) slingFlashL = Math.max(0, slingFlashL - dt * 4);
      if (slingFlashR > 0) slingFlashR = Math.max(0, slingFlashR - dt * 4);
      if (comboTimer > 0) comboTimer -= dt;
      else combo = 0;

      if (plungerHeld) plungerPull = Math.min(1, plungerPull + dt * 1.45);

      const SUB = 4;
      const sdt = dt / SUB;
      const lenL = Math.hypot(PIVOT_LX - WALL_L, PIVOT_LY - 424);
      const normLX = (PIVOT_LY - 424) / lenL;
      const normLY = -(PIVOT_LX - WALL_L) / lenL;
      const lenR = Math.hypot(WALL_R - PIVOT_RX, PIVOT_RY - 424);
      const normRX = -(PIVOT_RY - 424) / lenR;
      const normRY = -(WALL_R - PIVOT_RX) / lenR;

      const targetL = tiltTimer <= 0 && leftHeld ? -0.56 : 0.44;
      const targetR = tiltTimer <= 0 && rightHeld ? Math.PI + 0.56 : Math.PI - 0.44;

      for (let step = 0; step < SUB; step++) {
        prevFlipL = flipL;
        prevFlipR = flipR;
        flipL += (targetL - flipL) * Math.min(1, sdt * 26);
        flipR += (targetR - flipR) * Math.min(1, sdt * 26);
        const angVelL = (flipL - prevFlipL) / Math.max(0.002, sdt);
        const angVelR = (flipR - prevFlipR) / Math.max(0.002, sdt);

        const lx2 = PIVOT_LX + Math.cos(flipL) * FLIP_LEN;
        const ly2 = PIVOT_LY + Math.sin(flipL) * FLIP_LEN;
        const rx2 = PIVOT_RX + Math.cos(flipR) * FLIP_LEN;
        const ry2 = PIVOT_RY + Math.sin(flipR) * FLIP_LEN;

        const alive = [];
        const spawned = [];
        for (const b of balls) {
          // Elevated neon purple ramp ride!
          if (b.onRamp) {
            b.rampT += sdt * 1.45;
            // Smooth S-curve down the left ramp back to the left inlane
            const t = b.rampT;
            b.x = 112 - Math.sin(t * Math.PI) * 34 + t * 28;
            b.y = 148 + t * 305;
            if (b.rampT >= 1) {
              b.onRamp = false;
              b.vx = 55;
              b.vy = 180;
              addScore(1200, b.x, b.y, '#c084fc', 'RAMP +1200!');
              ledTicker = 'COSMIC RAMP BONUS!';
              sound?.shinySparkle?.();
            }
            alive.push(b);
            continue;
          }

          b.vy += GRAVITY * sdt;
          b.vx *= Math.pow(0.996, sdt * 60);
          b.x += b.vx * sdt;
          b.y += b.vy * sdt;

          // Clamp max speed so ball moves at most ~5.2px (< BALL_R=9) per substep
          const spd = Math.hypot(b.vx, b.vy);
          if (spd > 1300) { b.vx = (b.vx / spd) * 1300; b.vy = (b.vy / spd) * 1300; }

          // Top arch curve guiding shot from shooter lane into upper playfield!
          if (b.y < 145) {
            const acx = 285;
            const acy = 145;
            const ar = 258;
            const dx = b.x - acx;
            const dy = b.y - acy;
            const d = Math.hypot(dx, dy);
            if (d > ar - BALL_R && dy < 0) {
              const nx = dx / d;
              const ny = dy / d;
              b.x = acx + nx * (ar - BALL_R);
              b.y = acy + ny * (ar - BALL_R);
              const vn = b.vx * nx + b.vy * ny;
              if (vn > 0) { b.vx -= 1.65 * vn * nx; b.vy -= 1.65 * vn * ny; }
            }
          }
          // Left & right cabinet walls
          if (b.x < WALL_L + BALL_R) { b.x = WALL_L + BALL_R; b.vx = Math.abs(b.vx) * 0.72; }
          if (b.inLane) {
            if (b.x > PF_W - 14 - BALL_R) { b.x = PF_W - 14 - BALL_R; b.vx = -Math.abs(b.vx) * 0.6; }
            if (b.y < 108 && b.x < WALL_R - 2) { b.inLane = false; }
            // Plunger floor
            if (b.y > 518) { b.y = 518; b.vy = 0; b.vx = 0; }
          } else {
            if (b.x > WALL_R - BALL_R) { b.x = WALL_R - BALL_R; b.vx = -Math.abs(b.vx) * 0.72; }
          }

          // Check elevated ramp entry (upper-left glowing mouth)
          if (!b.inLane && b.vy < -160 && Math.abs(b.x - 104) < 28 && Math.abs(b.y - 165) < 26) {
            b.onRamp = true;
            b.rampT = 0;
            sound?.tone?.(520, 0.08, 'triangle', 0.07, 940);
            alive.push(b);
            continue;
          }

          // Wall, apron & slingshot collisions
          for (const s of segs) {
            if (collideSegment(b, s.x1, s.y1, s.x2, s.y2, s.kick ? 0.9 : 0.65, s.kick)) {
              if (s.sling === 'L') { slingFlashL = 1; addScore(200, b.x, b.y, '#38bdf8'); sound?.tone?.(480, 0.04, 'square', 0.06); }
              if (s.sling === 'R') { slingFlashR = 1; addScore(200, b.x, b.y, '#38bdf8'); sound?.tone?.(480, 0.04, 'square', 0.06); }
            }
          }

          // Flipper collisions
          if (collideSegment(b, PIVOT_LX, PIVOT_LY, lx2, ly2, 0.7, 0, Math.sin(flipL) * -angVelL * 14, Math.min(0, -Math.abs(angVelL) * 42))) {
            sound?.tone?.(300, 0.04, 'triangle', 0.06);
          }
          if (collideSegment(b, PIVOT_RX, PIVOT_RY, rx2, ry2, 0.7, 0, -Math.sin(flipR) * angVelR * 14, Math.min(0, -Math.abs(angVelR) * 42))) {
            sound?.tone?.(300, 0.04, 'triangle', 0.06);
          }

          // Hard geometric apron clamp: balls can NEVER tunnel or drain on the left/right sides!
          if (!b.inLane && b.y > 420) {
            if (b.x < WALL_L + BALL_R) { b.x = WALL_L + BALL_R; b.vx = Math.abs(b.vx) * 0.72; }
            if (b.x > WALL_R - BALL_R) { b.x = WALL_R - BALL_R; b.vx = -Math.abs(b.vx) * 0.72; }

            if (b.x < PIVOT_LX - 2) {
              const yLineL = 424 + ((b.x - WALL_L) / (PIVOT_LX - WALL_L)) * (PIVOT_LY - 424);
              if (b.y + BALL_R > yLineL) {
                b.y = yLineL - BALL_R - 0.5;
                const vn = b.vx * normLX + b.vy * normLY;
                if (vn < 0) {
                  b.vx -= 1.38 * vn * normLX;
                  b.vy -= 1.38 * vn * normLY;
                }
              }
            } else if (b.x > PIVOT_RX + 2) {
              const yLineR = 424 + ((WALL_R - b.x) / (WALL_R - PIVOT_RX)) * (PIVOT_RY - 424);
              if (b.y + BALL_R > yLineR) {
                b.y = yLineR - BALL_R - 0.5;
                const vn = b.vx * normRX + b.vy * normRY;
                if (vn < 0) {
                  b.vx -= 1.38 * vn * normRX;
                  b.vy -= 1.38 * vn * normRY;
                }
              }
            }
          }

          // Bumper hits
          for (const bm of bumpers) {
            const dx = b.x - bm.x;
            const dy = b.y - bm.y;
            const d = Math.hypot(dx, dy);
            if (d < bm.r + BALL_R) {
              const nx = dx / (d || 1);
              const ny = dy / (d || 1);
              b.x = bm.x + nx * (bm.r + BALL_R + 1);
              b.y = bm.y + ny * (bm.r + BALL_R + 1);
              b.vx = nx * 560;
              b.vy = ny * 560;
              bm.flash = 1;
              shake = 3.5;
              missionRing = Math.min(12, missionRing + 1);
              addScore(bm.pts, bm.x, bm.y - 18, bm.color);
              addSparks(b.x, b.y, bm.color, 9);
              sound?.tone?.(580 + Math.random() * 180, 0.06, 'triangle', 0.08);
              if (missionRing >= 12) {
                missionRing = 0;
                triggerJackpot();
              }
            }
          }

          // Rollovers
          for (const ro of rollovers) {
            if (Math.hypot(b.x - ro.x, b.y - ro.y) < 16 && !ro.lit) {
              ro.lit = true;
              addScore(ro.pts, ro.x, ro.y, '#4ade80');
              sound?.tone?.(720, 0.05, 'sine', 0.06);
              if (rollovers.every((r) => r.lit)) {
                rollovers.forEach((r) => (r.lit = false));
                multiplier = Math.min(5, multiplier + 1);
                ledTicker = `MULTIPLIER ${multiplier}X!!`;
                sound?.cashRegister?.();
              }
            }
          }

          // Drop targets (L-O-V-E / D-R-O-P -> 3-BALL MULTIBALL!)
          for (const dr of drops) {
            if (!dr.down && Math.hypot(b.x - dr.x, b.y - dr.y) < 20) {
              dr.down = true;
              dr.flash = 1;
              addScore(750, dr.x, dr.y, '#facc15', `${dr.ch}! +${750 * multiplier}`);
              sound?.lockPinSet?.();
              if (drops.every((d) => d.down)) {
                drops.forEach((d) => (d.down = false));
                ledTicker = `${sc.dropLetters.join('-')} MULTIBALL!!`;
                triggerJackpot();
                if (balls.length + spawned.length < 3) {
                  spawned.push({
                    x: 120 + Math.random() * 200,
                    y: 120,
                    vx: (Math.random() - 0.5) * 180,
                    vy: 120,
                    inLane: false,
                    trail: [],
                    onRamp: false,
                    rampT: 0,
                    stuckTime: 0,
                  });
                }
                if (balls.length + spawned.length < 3) {
                  spawned.push({
                    x: 120 + Math.random() * 200,
                    y: 120,
                    vx: (Math.random() - 0.5) * 180,
                    vy: 120,
                    inLane: false,
                    trail: [],
                    onRamp: false,
                    rampT: 0,
                    stuckTime: 0,
                  });
                }
              }
            }
          }

          // Anti-stuck watchdog (never let a ball sit dead outside shooter lane!)
          if (!b.inLane && Math.hypot(b.vx, b.vy) < 18) {
            b.stuckTime += sdt;
            if (b.stuckTime > 0.7) {
              b.vx = (Math.random() < 0.5 ? -1 : 1) * 190;
              b.vy = -260;
              b.stuckTime = 0;
            }
          } else {
            b.stuckTime = 0;
          }

          // Drain check (center gap only)
          if (b.y > CH + 12) {
            if (ballSaver > 0) {
              b.x = 260; b.y = 140; b.vx = (Math.random() - 0.5) * 120; b.vy = 100;
              ledTicker = 'BALL SAVED!!';
              sound?.shinySparkle?.();
              alive.push(b);
            }
          } else {
            alive.push(b);
          }
        }
        balls = spawned.length > 0 ? alive.concat(spawned) : alive;
      }

      for (const b of balls) {
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 9) b.trail.shift();
      }

      if (balls.length === 0 && !finished) {
        ballsLeft--;
        if (ballsLeft <= 0) {
          finishGame();
        } else {
          ballNum++;
          ballSaver = 8.0;
          ledTicker = `BALL ${ballNum} READY! HOLD SPACE`;
          if (elTopTag) elTopTag.textContent = `BALL ${ballNum} / 3`;
          spawnBall(true);
        }
      }

      bumpers.forEach((bm) => { if (bm.flash > 0) bm.flash = Math.max(0, bm.flash - dt * 5); });
      drops.forEach((dr) => { if (dr.flash > 0) dr.flash = Math.max(0, dr.flash - dt * 4); });
      particles.forEach((pt) => { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt; });
      particles = particles.filter((pt) => pt.life > 0);
      popups.forEach((pp) => { pp.y -= 34 * dt; pp.life -= dt; });
      popups = popups.filter((pp) => pp.life > 0);
    }

    function drawPlayfield(now) {
      // Cabinet outer chrome frame
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, PF_W, CH);

      // Rich deep cosmic playfield gradient
      const bg = ctx.createRadialGradient(260, 290, 20, 260, 290, 380);
      bg.addColorStop(0, sc.rampA + '44');
      bg.addColorStop(0.55, sc.bgTop);
      bg.addColorStop(1, '#020617');
      ctx.fillStyle = bg;
      ctx.fillRect(WALL_L, 12, PF_W - WALL_L - 12, CH - 24);

      // Subtle lightning/energy veins on playfield (Space Cadet homage!)
      ctx.save();
      ctx.strokeStyle = `${sc.accent}28`;
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + 0.3;
        ctx.beginPath();
        ctx.moveTo(260, 315);
        ctx.lineTo(260 + Math.cos(ang) * 75, 315 + Math.sin(ang) * 75);
        ctx.lineTo(260 + Math.cos(ang + 0.14) * 145, 315 + Math.sin(ang + 0.14) * 145);
        ctx.stroke();
      }
      ctx.restore();

      // Starburst emblem behind flippers (like Space Cadet!)
      ctx.save();
      ctx.translate(258, 490);
      ctx.fillStyle = sc.rampA + '88';
      ctx.strokeStyle = sc.accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const r = i % 2 === 0 ? 112 : 48;
        const a = -Math.PI + (i / 15) * Math.PI;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();

      // Central 12-Lamp Mission Ring (Space Cadet centerpiece!)
      const mcx = 260, mcy = 326, mr = 54;
      ctx.fillStyle = '#09152b';
      ctx.strokeStyle = sc.accent;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(mcx, mcy, mr + 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = `${sc.accent}22`;
      ctx.beginPath(); ctx.arc(mcx, mcy, mr - 16, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 12; i++) {
        const a = -Math.PI / 2 + (i / 12) * Math.PI * 2;
        const lx = mcx + Math.cos(a) * mr;
        const ly = mcy + Math.sin(a) * mr;
        const lit = i < missionRing;
        ctx.fillStyle = lit ? '#fde047' : '#1e293b';
        ctx.strokeStyle = '#090d16'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(lx, ly, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        if (lit) {
          ctx.fillStyle = 'rgba(253,224,71,0.35)';
          ctx.beginPath(); ctx.arc(lx, ly, 12, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${multiplier}X`, mcx, mcy + 4);

      // Multiplier chevron inserts
      for (let i = 0; i < 3; i++) {
        const cy = 285 - i * 16;
        const on = multiplier >= i + 2;
        ctx.fillStyle = on ? '#facc15' : '#1e293b';
        ctx.beginPath();
        ctx.moveTo(155, cy); ctx.lineTo(170, cy - 10); ctx.lineTo(185, cy);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }

      // Elevated curved Neon/Purple Ramp on left side!
      ctx.save();
      ctx.lineWidth = 34;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#090d16';
      ctx.beginPath(); ctx.moveTo(104, 152); ctx.bezierCurveTo(42, 220, 48, 320, 108, 435); ctx.stroke();
      ctx.lineWidth = 26;
      ctx.strokeStyle = sc.rampA + 'cc';
      ctx.stroke();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#fef08a';
      ctx.setLineDash([12, 12]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('RAMP ▲', 104, 140);

      // Shooter lane wood/metal track + coiled steel plunger spring!
      ctx.fillStyle = '#111827';
      ctx.fillRect(WALL_R + 2, 112, 32, CH - 122);
      const springTop = 528 + plungerPull * 30;
      const springBot = CH - 14;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let i = 0; i <= 7; i++) {
        const sy = springTop + ((springBot - springTop) * i) / 7;
        const sx = LANE_X + (i % 2 === 0 ? -9 : 9);
        if (i === 0) ctx.moveTo(LANE_X, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(LANE_X - 11, springTop - 7, 22, 8);

      // Chrome outer border rail + top arch
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(285, 145, 258, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = sc.accent;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.strokeRect(WALL_L, 12, PF_W - WALL_L - 12, CH - 24);

      // Static divider rails (apron rails drawn below as solid Pop-Art barriers)
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 5;
      for (const s of segs) {
        if (s.sling || s.apron) continue;
        ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
      }

      // Solid Pop-Art lower apron guards (100% synced with physical collision rails!)
      const drawApronGuard = (outerX, pivotX, pivotY, sideStopX) => {
        ctx.save();
        const grad = ctx.createLinearGradient(outerX, 424, sideStopX, CH - 12);
        grad.addColorStop(0, '#334155');
        grad.addColorStop(0.5, '#1e293b');
        grad.addColorStop(1, '#0f172a');
        ctx.beginPath();
        ctx.moveTo(outerX, 424);
        ctx.lineTo(pivotX, pivotY);
        ctx.lineTo(sideStopX, pivotY + 14);
        ctx.lineTo(sideStopX, CH - 12);
        ctx.lineTo(outerX, CH - 12);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 4;
        ctx.stroke();

        // Diagonal metallic ribbing
        ctx.strokeStyle = 'rgba(148,163,184,0.22)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(outerX, 444);
        ctx.lineTo(sideStopX, pivotY + 14);
        ctx.stroke();

        // Glowing accent top guide rail directly into flipper pivot
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(outerX, 424);
        ctx.lineTo(pivotX, pivotY);
        ctx.stroke();
        ctx.strokeStyle = sc.accent;
        ctx.lineWidth = 3.5;
        ctx.stroke();
        // Corner rivet posts
        for (const [rx, ry] of [[outerX + (outerX < pivotX ? 6 : -6), 432], [pivotX + (outerX < pivotX ? -8 : 8), pivotY + 14]]) {
          ctx.fillStyle = '#cbd5e1';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(rx, ry, 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      };
      drawApronGuard(WALL_L, PIVOT_LX, PIVOT_LY, PIVOT_LX - 4);
      drawApronGuard(WALL_R, PIVOT_RX, PIVOT_RY, PIVOT_RX + 4);

      // Detailed glowing plasma Slingshots (left & right triangles)
      const drawSling = (pts, flash) => {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        ctx.lineTo(pts[1][0], pts[1][1]);
        ctx.lineTo(pts[2][0], pts[2][1]);
        ctx.closePath();
        ctx.fillStyle = flash > 0.1 ? '#38bdf8' : '#0f172a';
        ctx.fill();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(pts[0][0] + 4, pts[0][1] + 10);
        ctx.lineTo(pts[1][0], pts[1][1] - 8);
        ctx.stroke();
        for (const [px, py] of pts) {
          ctx.fillStyle = '#e2e8f0'; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        ctx.restore();
      };
      drawSling([[86, 368], [132, 438], [72, 420]], slingFlashL);
      drawSling([[430, 368], [384, 438], [444, 420]], slingFlashR);

      // Top rollovers
      for (const ro of rollovers) {
        ctx.fillStyle = ro.lit ? '#fde047' : '#1e293b';
        ctx.strokeStyle = sc.accent;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(ro.x, ro.y, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }

      // Drop-target banks (L-O-V-E / D-R-O-P)
      for (const dr of drops) {
        ctx.save();
        ctx.fillStyle = dr.down ? '#0f172a' : dr.flash > 0 ? '#fde047' : sc.secondary;
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.roundRect(dr.x - 14, dr.y - 12, 28, 24, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = dr.down ? '#475569' : '#090d16';
        ctx.font = 'bold 14px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(dr.ch, dr.x, dr.y + 5);
        ctx.restore();
      }

      // 3D Multi-layered Pop Bumpers
      for (const bm of bumpers) {
        ctx.save();
        if (bm.flash > 0.05) {
          ctx.fillStyle = `${bm.color}55`;
          ctx.beginPath(); ctx.arc(bm.x, bm.y, bm.r + 14 * bm.flash, 0, Math.PI * 2); ctx.fill();
        }
        // Drop shadow
        ctx.fillStyle = 'rgba(0,0,0,0.48)';
        ctx.beginPath(); ctx.arc(bm.x + 3, bm.y + 5, bm.r + 2, 0, Math.PI * 2); ctx.fill();
        // Chrome skirt
        ctx.fillStyle = '#e2e8f0';
        ctx.strokeStyle = '#090d16'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(bm.x, bm.y, bm.r + 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Striped ring
        ctx.fillStyle = bm.flash > 0.2 ? '#ffffff' : bm.color;
        ctx.beginPath(); ctx.arc(bm.x, bm.y, bm.r - 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Center cap
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(bm.x, bm.y, bm.r - 13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(bm.label, bm.x, bm.y + 4);
        ctx.restore();
      }

      // Ball-Saver shield lamp
      if (ballSaver > 0) {
        const pulse = 0.55 + 0.45 * Math.sin(now / 120);
        ctx.fillStyle = `rgba(56,189,248,${pulse * 0.7})`;
        ctx.beginPath(); ctx.arc(258, 540, 14, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#0f172a'; ctx.font = 'bold 8px monospace'; ctx.textAlign = 'center';
        ctx.fillText('SAVE', 258, 543);
      }

      // 3D Rubber-wrapped Flippers
      const drawFlipper = (px, py, ang) => {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(ang);
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath(); ctx.roundRect(-8, -6, FLIP_LEN + 14, 20, 9); ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.roundRect(-10, -10, FLIP_LEN + 16, 20, 10); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath(); ctx.roundRect(-6, -6, FLIP_LEN + 6, 12, 6); ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      };
      drawFlipper(PIVOT_LX, PIVOT_LY, flipL);
      drawFlipper(PIVOT_RX, PIVOT_RY, flipR);

      // Chrome steel pinballs + comet trail
      for (const b of balls) {
        for (let i = 0; i < b.trail.length; i++) {
          const t = b.trail[i];
          ctx.fillStyle = `${sc.accent}${Math.round((i / b.trail.length) * 110).toString(16).padStart(2, '0')}`;
          ctx.beginPath(); ctx.arc(t.x, t.y, BALL_R * (0.4 + 0.5 * (i / b.trail.length)), 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath(); ctx.arc(b.x + 2, b.y + 3, BALL_R, 0, Math.PI * 2); ctx.fill();
        const grad = ctx.createRadialGradient(b.x - 3, b.y - 3, 1, b.x, b.y, BALL_R);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.55, '#cbd5e1');
        grad.addColorStop(1, '#334155');
        ctx.fillStyle = grad;
        ctx.strokeStyle = '#090d16'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }

      // Particles & popups
      for (const pt of particles) {
        ctx.fillStyle = pt.color;
        ctx.globalAlpha = Math.max(0, pt.life * 2);
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 3, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
      for (const pp of popups) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pp.life * 1.4);
        ctx.font = 'bold 14px Bangers, Impact, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#090d16'; ctx.lineWidth = 3;
        ctx.strokeText(pp.text, pp.x, pp.y);
        ctx.fillStyle = pp.color;
        ctx.fillText(pp.text, pp.x, pp.y);
        ctx.restore();
      }
    }

    function drawSideConsole() {
      const sx = PF_W + 6;
      const sw = CW - sx - 6;

      // Brushed metal cabinet console panel (Space Cadet vibe!)
      ctx.fillStyle = '#334155';
      ctx.fillRect(PF_W, 0, CW - PF_W, CH);
      ctx.fillStyle = '#0b1120';
      ctx.strokeStyle = '#64748b'; ctx.lineWidth = 3;
      ctx.fillRect(sx, 10, sw, CH - 20);
      ctx.strokeRect(sx, 10, sw, CH - 20);

      // Top Backglass Illustration Box
      ctx.save();
      const bx = sx + 10, by = 20, bw = sw - 20, bh = 210;
      const bg = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
      bg.addColorStop(0, '#020617');
      bg.addColorStop(0.6, sc.rampA + '88');
      bg.addColorStop(1, '#09152b');
      ctx.fillStyle = bg; ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2.5; ctx.strokeRect(bx, by, bw, bh);

      // Stars
      ctx.fillStyle = '#e2e8f0';
      for (let i = 0; i < 24; i++) {
        ctx.fillRect(bx + ((i * 53) % bw), by + ((i * 37) % (bh - 50)), 2, 2);
      }

      // Big comic title
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 24px Bangers, Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('LOVE FIGHTER', bx + bw / 2, by + 34);
      ctx.fillStyle = sc.accent;
      ctx.font = 'bold 30px Bangers, Impact, sans-serif';
      ctx.fillText('SPACE PINBALL', bx + bw / 2, by + 64);

      if (imgNpc.complete && imgNpc.naturalWidth > 0) {
        ctx.save();
        ctx.beginPath(); ctx.roundRect(bx + bw / 2 - 48, by + 78, 96, 96, 12); ctx.clip();
        ctx.drawImage(imgNpc, bx + bw / 2 - 48, by + 78, 96, 96);
        ctx.restore();
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(bx + bw / 2 - 48, by + 78, 96, 96, 12); ctx.stroke();
      }
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 12px "JetBrains Mono", monospace';
      ctx.fillText(`HOST: ${sc.npcName.toUpperCase()}`, bx + bw / 2, by + 196);
      ctx.restore();

      // Blue Dot-Matrix LED Score Panel (exact Space Cadet feel!)
      const drawLedBox = (y, h, label, value, color = sc.ledColor) => {
        ctx.fillStyle = '#020617';
        ctx.strokeStyle = '#64748b'; ctx.lineWidth = 2.5;
        ctx.fillRect(sx + 10, y, sw - 20, h);
        ctx.strokeRect(sx + 10, y, sw - 20, h);
        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(label, sx + 18, y + 15);
        ctx.fillStyle = color;
        ctx.font = 'bold 26px "JetBrains Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(value, sx + sw - 18, y + h - 13);
      };

      drawLedBox(242, 62, 'SCORE', score.toLocaleString('de-DE'));
      drawLedBox(314, 52, `ZIEL (BALL ${ballNum}/3)`, targetScore.toLocaleString('de-DE'), '#4ade80');

      // LED Ticker Box
      ctx.fillStyle = '#020617';
      ctx.strokeStyle = '#64748b'; ctx.lineWidth = 2.5;
      ctx.fillRect(sx + 10, 376, sw - 20, 68);
      ctx.strokeRect(sx + 10, 376, sw - 20, 68);
      ctx.fillStyle = sc.ledColor;
      ctx.font = 'bold 14px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(tiltTimer > 0 ? '!! TILT !!' : ledTicker, sx + sw / 2, 404);
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 12px "JetBrains Mono", monospace';
      ctx.fillText(`COMBO: ${combo}×  |  MULTI: ${multiplier}×`, sx + sw / 2, 428);

      // L-O-V-E / D-R-O-P indicator bulbs + progress bar
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(sx + 10, 456, sw - 20, 108);
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 2;
      ctx.strokeRect(sx + 10, 456, sw - 20, 108);
      ctx.fillStyle = '#cbd5e1'; ctx.font = 'bold 11px "JetBrains Mono", monospace'; ctx.textAlign = 'center';
      ctx.fillText('MULTIBALL ZIELE', sx + sw / 2, 476);
      drops.forEach((dr, i) => {
        const lx = sx + 54 + i * 68;
        ctx.fillStyle = dr.down ? '#fde047' : '#1e293b';
        ctx.strokeStyle = sc.accent; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(lx - 20, 486, 40, 32, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = dr.down ? '#090d16' : '#f8fafc';
        ctx.font = 'bold 18px "JetBrains Mono", monospace';
        ctx.fillText(dr.ch, lx, 509);
      });

      // Score progress bar
      const prog = Math.min(1, score / Math.max(1, targetScore));
      ctx.fillStyle = '#020617';
      ctx.fillRect(sx + 24, 532, sw - 48, 16);
      ctx.fillStyle = prog >= 1 ? '#22c55e' : sc.accent;
      ctx.fillRect(sx + 26, 534, (sw - 52) * prog, 12);
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.5;
      ctx.strokeRect(sx + 24, 532, sw - 48, 16);
    }

    function render(now) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.save();
      if (shake > 0.2) {
        ctx.translate((Math.random() - 0.5) * shake * 2, (Math.random() - 0.5) * shake * 2);
      }
      drawPlayfield(now);
      drawSideConsole();
      ctx.restore();
    }

    function loop(now) {
      if (destroyed) return;
      const dt = Math.min(0.035, (now - lastT) / 1000);
      lastT = now;
      if (!finished && !readyOverlay?.isWaiting()) updatePhysics(dt);
      syncPinballBadges();
      render(now);
      rafId = requestAnimationFrame(loop);
    }

    const doNudge = () => {
      if (readyOverlay?.isWaiting() || tiltTimer > 0) return;
      shake = 6;
      nudgeCount++;
      balls.forEach((b) => { if (!b.inLane) { b.vx += (Math.random() - 0.5) * 210; b.vy -= 140; } });
      if (nudgeCount >= 4) { tiltTimer = 2.0; nudgeCount = 0; ledTicker = '!! TILT !!'; sound?.siren?.(); }
      else sound?.bump?.();
    };

    const onKeyDown = (e) => {
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();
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
        completeOnce({ won: score >= targetScore, score, maxCombo, jackpotsHit });
        return;
      }
      if (readyOverlay?.isWaiting()) return;
      if (k === 'a' || k === 'arrowleft' || e.code === 'ShiftLeft') leftHeld = true;
      if (k === 'd' || k === 'arrowright' || e.code === 'ShiftRight') rightHeld = true;
      if (k === ' ' || k === 'arrowdown') plungerHeld = true;
      if ((k === 'w' || k === 'arrowup') && !e.repeat) doNudge();
    };
    const onKeyUp = (e) => {
      const k = e.key.toLowerCase();
      if (k === 'a' || k === 'arrowleft' || e.code === 'ShiftLeft') leftHeld = false;
      if (k === 'd' || k === 'arrowright' || e.code === 'ShiftRight') rightHeld = false;
      if (k === ' ' || k === 'arrowdown') {
        if (plungerHeld) { plungerHeld = false; if (!readyOverlay?.isWaiting()) launchPlunger(); }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const bindHold = (sel, downFn, upFn) => {
      const el = container.querySelector(sel);
      if (!el) return;
      el.addEventListener('pointerdown', downFn);
      el.addEventListener('pointerup', upFn);
      el.addEventListener('pointerleave', upFn);
    };
    bindHold('#pb-btn-l', () => (leftHeld = true), () => (leftHeld = false));
    bindHold('#pb-btn-r', () => (rightHeld = true), () => (rightHeld = false));
    bindHold('#pb-btn-launch', () => (plungerHeld = true), () => { if (plungerHeld) { plungerHeld = false; launchPlunger(); } });
    container.querySelector('#pb-btn-nudge')?.addEventListener('click', doNudge);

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
    window.__PLF_PINBALL_STATE__ = () => ({
      score,
      substeps: 4,
      apronGuardActive: true,
      ballsLeft,
      balls: balls.map((b) => ({
        x: Math.round(b.x),
        y: Math.round(b.y),
        vx: Math.round(b.vx),
        vy: Math.round(b.vy),
      })),
      ballNum,
      multiplier,
      jackpotsHit,
      missionRing,
      finished,
      readyWaiting: Boolean(readyOverlay?.isWaiting()),
      hasExitBtn: Boolean(container.querySelector('#pb-exit-btn')),
      forceFinish: () => finishGame(),
      testDropSideBall: (side = 'left') => {
        if (readyOverlay?.isWaiting()) readyOverlay.dismiss();
        const testBall = {
          x: side === 'left' ? 70 : 460,
          y: 410,
          vx: 0,
          vy: 950,
          inLane: false,
          trail: [],
          onRamp: false,
          rampT: 0,
          stuckTime: 0,
        };
        const deadIdx = balls.findIndex((b) => b.y > CH);
        if (deadIdx >= 0) balls[deadIdx] = testBall;
        else if (balls.length < 3) balls.push(testBall);
        else balls[balls.length - 1] = testBall;
        return { x: testBall.x, y: testBall.y, vx: testBall.vx, vy: testBall.vy };
      },
    });
    return cleanup;
  }

  return () => {
    destroyed = true;
    closeBrief?.();
    innerCleanup?.();
  };
}
