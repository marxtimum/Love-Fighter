// Project Love Fighter v2.9.0 – Club Lehmann 140 BPM 4-Lane Beat & Vibe Battle
// Neo-Retro Pop-Art Stuttgarter Beton-Bunker minigame with 1P vs KI-Raver and 2P Dance-Battle modes.

import { mountComicStageShell } from '../ui/comicStageShell.js';
import { mountReadyOverlay } from '../ui/readyOverlay.js';
import { showCenteredResultOverlay } from '../ui/centeredResultOverlay.js';

const CW = 820;
const CH = 470;
const DURATION = 22.0;
const BPM = 140;
const BEAT_SEC = 60 / BPM; // ~0.42857s
const NOTE_SPEED = 240; // px/s
const LEAD_TIME = (382 - 148) / NOTE_SPEED; // ~0.975s travel from top to hit line
const START_VIBE = 42;
const WIN_VIBE = 65;

const TRACK_TOP = 148;
const HIT_Y = 382;
const TRACK_BOTTOM = 442;

const LANES = [
  { id: 0, label: 'Bass-Drop', icon: '◀', p1Keys: 'A / 1', p2Keys: '◀ / J', color: '#ec4899', glow: 'rgba(236,72,153,0.45)', dark: '#831843' },
  { id: 1, label: 'Strobe-Kick', icon: '▲', p1Keys: 'W / 2', p2Keys: '▲ / I', color: '#22d3ee', glow: 'rgba(34,211,238,0.45)', dark: '#164e63' },
  { id: 2, label: 'Tanktop-Flex', icon: '▼', p1Keys: 'S / 3', p2Keys: '▼ / K', color: '#facc15', glow: 'rgba(250,204,21,0.45)', dark: '#713f12' },
  { id: 3, label: 'Rave-Herz', icon: '▶', p1Keys: 'D / 4', p2Keys: '▶ / L', color: '#34d399', glow: 'rgba(52,211,153,0.45)', dark: '#064e3b' },
];

const P1_KEY_TO_LANE = {
  a: 0, '1': 0,
  w: 1, '2': 1,
  s: 2, '3': 2,
  d: 3, '4': 3,
};

const P2_KEY_TO_LANE = {
  arrowleft: 0, j: 0,
  arrowup: 1, i: 1,
  arrowdown: 2, k: 2,
  arrowright: 3, l: 3,
};

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeInputKey(e) {
  if (!e) return '';
  const code = e.code || '';
  if (code === 'Space') return ' ';
  if (code === 'Numpad1') return '1';
  if (code === 'Numpad2') return '2';
  if (code === 'Numpad3') return '3';
  if (code === 'Numpad4') return '4';
  const k = typeof e.key === 'string' ? e.key : '';
  if (k === ' ') return ' ';
  return k.toLowerCase();
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function createHalftonePattern(ctx, dotColor = 'rgba(9,13,22,0.28)', step = 8, radius = 1.6) {
  const off = document.createElement('canvas');
  off.width = step;
  off.height = step;
  const octx = off.getContext('2d');
  if (!octx) return null;
  octx.fillStyle = dotColor;
  octx.beginPath();
  octx.arc(step * 0.25, step * 0.25, radius, 0, Math.PI * 2);
  octx.arc(step * 0.75, step * 0.75, radius, 0, Math.PI * 2);
  octx.fill();
  return ctx.createPattern(off, 'repeat');
}

function buildBeatChart() {
  const notes = [];
  let seq = 0;
  // Musical 140 BPM phrase pattern cycling cleanly across all 4 lanes
  const motif = [0, 3, 1, 2, 0, 1, 3, 2, 1, 0, 2, 3, 3, 2, 1, 0];
  const totalBeats = Math.floor((DURATION - 0.55) / BEAT_SEC);
  for (let b = 2; b < totalBeats; b++) {
    const t = Number((b * BEAT_SEC).toFixed(4));
    const lane = motif[(b + Math.floor(b / 8)) % motif.length];
    notes.push({
      id: seq++,
      time: t,
      lane,
      hit: false,
      missed: false,
      quality: '',
    });
    // Occasional groove offbeat double in the second half (every 8 beats)
    if (b >= 18 && b % 8 === 6 && t + BEAT_SEC * 0.5 < DURATION - 0.6) {
      notes.push({
        id: seq++,
        time: Number((t + BEAT_SEC * 0.5).toFixed(4)),
        lane: (lane + 2) % 4,
        hit: false,
        missed: false,
        quality: '',
      });
    }
  }
  return notes.sort((a, b) => a.time - b.time);
}

function drawInkBadge(ctx, x, y, w, h, fill, stroke = '#090d16', lineWidth = 2.5, shadow = 3, r = 9) {
  if (shadow > 0) {
    ctx.fillStyle = stroke;
    roundRectPath(ctx, x + shadow, y + shadow, w, h, r);
    ctx.fill();
  }
  ctx.fillStyle = fill;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

export function launchClubLehmannMini(container, player = {}, options = {}, deps = {}, onFinish = () => {}) {
  const safePlayer = player || {};
  const safeOptions = options || {};
  const safeDeps = deps || {};
  const sound = safeDeps.sound || null;
  const finishCb = typeof onFinish === 'function' ? onFinish : () => {};

  const isMausi = safePlayer?.id === 'mausi';
  const charme = Number.isFinite(Number(safePlayer?.stats?.charme))
    ? Number(safePlayer.stats.charme)
    : 40;
  const hitWindowPx = 38 + Math.min(28, charme * 0.3);
  const perfectWindowPx = hitWindowPx * 0.48;

  let twoPlayer = Boolean(safeOptions?.twoPlayer);
  let destroyed = false;
  let innerCleanup = null;

  const titleText = 'Tanktop-Bunker-Abriss für deinen Schatz im Club Lehmann!';

  const mountStage = () => {
    if (destroyed) return () => {};
    return startGame();
  };

  let closeBrief = null;
  if (typeof safeDeps.showBriefing === 'function') {
    closeBrief = safeDeps.showBriefing(
      container,
      {
        title: `🕺 ${titleText}`,
        subtitle: 'Stuttgarter Beton-Bunker · 140 BPM · 4-Lane Beat- & Vibe-Battle',
        icon: '🔊',
        goal: `Triff die 4 Bunker-Lanes im 140-BPM-Takt (~${DURATION}s)! Erreiche mindestens <strong>${WIN_VIBE}% Bunker-Vibe</strong> oder überhole deinen Rivalen.`,
        controls: [
          '<strong>P1:</strong> <strong>A / W / S / D</strong> oder <strong>1–4</strong> (im 1P auch ◀ ▲ ▼ ▶)',
          '<strong>Sofort-Beat &amp; Touch:</strong> <strong>SPACE</strong> trifft die nächste Note · Klick/Touch direkt auf eine Lane',
          '<strong>2P Dance-Battle [M]:</strong> P2 nutzt <strong>◀ ▲ ▼ ▶</strong> oder <strong>J / I / K / L</strong>',
          `<strong>Charme-Bonus (${Math.round(charme)}):</strong> Großzügiges Trefferfenster (±${Math.round(hitWindowPx)}px)`,
        ],
        risk: 'Daneben hauen bricht deine Combo – halte den Bass am Laufen!',
        accentColor: '#ec4899',
      },
      () => {
        if (!destroyed) innerCleanup = mountStage();
      }
    );
  } else {
    innerCleanup = mountStage();
  }

  function startGame() {
    const hasHostAbort = Boolean(
      container?.closest?.('.modal-card')?.querySelector?.('.minigame-abort-bar')
    );

    let readyWaiting = true;
    let finished = false;
    let exitDispatched = false;
    let cleanedUp = false;
    let finishPayload = null;
    let keyModalEl = null;
    let rafId = 0;
    let lastT = typeof performance !== 'undefined' ? performance.now() : Date.now();

    let elapsed = 0;
    let timeLeft = DURATION;
    let p1Score = 0;
    let rivalScore = 0;
    let combo = 0;
    let maxCombo = 0;
    let p2Combo = 0;
    let vibe = START_VIBE;
    let visualTime = 0;
    let bassKick = 0;
    let strobeFlash = 0;

    let p1DanceMove = 0;
    let p1DanceTimer = 0;
    let p2DanceMove = 0;
    let p2DanceTimer = 0;

    let p1Feedback = null; // { text, color, timer }
    let p2Feedback = null;
    const laneFlashP1 = [0, 0, 0, 0];
    const laneFlashP2 = [0, 0, 0, 0];
    const particles = [];

    const p1Notes = buildBeatChart();
    const p2Notes = p1Notes.map((n) => ({ ...n, hit: false, missed: false, quality: '' }));
    const aiEvaluated = new Set();

    const buildBadges = () => [
      { icon: '⚡', label: '140 BPM', tone: 'cyan' },
      { icon: '👥', label: twoPlayer ? '2P Battle' : '1P vs KI', tone: 'amber' },
      { icon: '💗', label: `Ziel: ≥${WIN_VIBE}% Vibe`, tone: 'rose' },
      { icon: '✨', label: `Charme ±${Math.round(hitWindowPx)}px`, tone: 'emerald' },
    ];

    container.innerHTML = '';
    const shell = mountComicStageShell(container, {
      title: titleText,
      subtitle: `Stuttgarter Beton-Bunker · ${DURATION.toFixed(0)}s · 4-Lane Beat- & Vibe-Battle`,
      badges: buildBadges(),
      controlsHint: 'P1: A/W/S/D oder 1–4 · SPACE = nächste Note · Klick/Touch auf Lane · [M] = 1P/2P · P2: ◀▲▼▶ / J I K L',
      accent: '#ec4899',
      hasHostAbort,
      onAbort: () => {
        completeOnce({
          won: false,
          score: p1Score,
          rivalScore,
          maxCombo,
          vibe: Math.round(vibe),
          mode: twoPlayer ? '2p' : '1p',
          summary: 'Club-Lehmann-Battle abgebrochen.',
        });
      },
    });

    const shellAbortBtn = shell.headerEl.querySelector('[data-plf-abort="1"]');
    if (shellAbortBtn) {
      shellAbortBtn.id = 'clm-abort-btn';
    }

    const toolbarEl = document.createElement('div');
    toolbarEl.style.cssText = [
      'display:flex',
      'align-items:center',
      'justify-content:space-between',
      'flex-wrap:wrap',
      'gap:8px',
      'width:100%',
      'max-width:820px',
      'margin-bottom:6px',
    ].join(';');

    toolbarEl.innerHTML = `
      <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
        <button type="button" id="clm-mode-btn" class="btn" style="padding:5px 12px; font-size:12.5px; font-weight:800; border:2px solid #090d16; box-shadow:2px 2px 0 #090d16; background:${twoPlayer ? '#06b6d4' : '#ec4899'}; color:#090d16; cursor:pointer; border-radius:8px;">
          ${twoPlayer ? '2P Dance-Battle' : '1P vs KI-Raver'}
        </button>
        <button type="button" id="clm-keys-btn" class="btn" style="padding:5px 12px; font-size:12.5px; font-weight:800; border:2px solid #090d16; box-shadow:2px 2px 0 #090d16; background:#1e293b; color:#f8fafc; cursor:pointer; border-radius:8px;">
          ⌨️ Steuerung
        </button>
      </div>
      <div id="clm-mini-status" style="font-size:12px; font-weight:800; color:#fde047; background:#0f172a; border:2px solid #090d16; box-shadow:2px 2px 0 #090d16; border-radius:999px; padding:4px 12px;">
        ${isMausi ? 'Anni am Start · Cap sitzt!' : 'Tobi am Start · Tanktop sitzt!'} · [M] Modus
      </div>
    `;

    const stageHost = document.createElement('div');
    stageHost.id = 'clm-stage-host';
    stageHost.style.cssText = [
      'position:relative',
      'width:100%',
      'max-width:820px',
      'border:3px solid #090d16',
      'box-shadow:5px 5px 0 #090d16',
      'border-radius:12px',
      'overflow:hidden',
      'background:#0b1020',
      'line-height:0',
    ].join(';');

    const canvas = document.createElement('canvas');
    canvas.id = 'clm-canvas';
    canvas.width = CW;
    canvas.height = CH;
    canvas.setAttribute('width', String(CW));
    canvas.setAttribute('height', String(CH));
    canvas.style.cssText = [
      'display:block',
      'width:100%',
      'height:auto',
      'aspect-ratio:820 / 470',
      'touch-action:none',
      'cursor:pointer',
    ].join(';');

    stageHost.appendChild(canvas);
    shell.stageEl.appendChild(toolbarEl);
    shell.stageEl.appendChild(stageHost);

    const ctx = canvas.getContext('2d');
    const halftoneDark = createHalftonePattern(ctx, 'rgba(9,13,22,0.34)', 8, 1.5);
    const halftoneLight = createHalftonePattern(ctx, 'rgba(236,72,153,0.16)', 10, 1.3);

    const modeBtn = toolbarEl.querySelector('#clm-mode-btn');
    const keysBtn = toolbarEl.querySelector('#clm-keys-btn');

    let readyOverlay = null;
    let resultOverlay = null;

    const getTrackGeometry = () => {
      if (!twoPlayer) {
        return {
          p1: { x: 266, w: 288, laneW: 72 },
          p2: null,
        };
      }
      return {
        p1: { x: 174, w: 220, laneW: 55 },
        p2: { x: 426, w: 220, laneW: 55 },
      };
    };

    const updateModeUI = () => {
      if (modeBtn) {
        modeBtn.textContent = twoPlayer ? '2P Dance-Battle' : '1P vs KI-Raver';
        modeBtn.style.background = twoPlayer ? '#06b6d4' : '#ec4899';
      }
      shell.setBadges(buildBadges());
    };

    const syncP2NotesFromCurrent = () => {
      for (let i = 0; i < p1Notes.length; i++) {
        if (!p2Notes[i]) {
          p2Notes[i] = { ...p1Notes[i], hit: false, missed: false, quality: '' };
        } else if (p2Notes[i].time > elapsed + 0.05) {
          p2Notes[i].hit = false;
          p2Notes[i].missed = false;
          p2Notes[i].quality = '';
        }
      }
    };

    const toggleMode = () => {
      if (finished || cleanedUp) return;
      twoPlayer = !twoPlayer;
      syncP2NotesFromCurrent();
      updateModeUI();
      sound?.tone?.(twoPlayer ? 620 : 480, 0.06, 'triangle', 0.06);
    };

    const closeKeyModal = () => {
      if (keyModalEl) {
        keyModalEl.remove();
        keyModalEl = null;
      }
      lastT = typeof performance !== 'undefined' ? performance.now() : Date.now();
    };

    const openKeyLegendModal = () => {
      if (keyModalEl || finished || cleanedUp) return;
      const modal = document.createElement('div');
      modal.id = 'clm-key-legend-modal';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.style.cssText = [
        'position:absolute',
        'inset:0',
        'z-index:70',
        'display:flex',
        'align-items:center',
        'justify-content:center',
        'background:rgba(6,10,18,0.82)',
        'backdrop-filter:blur(2px)',
        'padding:14px',
        'box-sizing:border-box',
        'line-height:1.35',
      ].join(';');

      const rowsHtml = LANES.map(
        (ln) => `
          <div style="display:grid; grid-template-columns:1.25fr 1fr 1fr; gap:8px; align-items:center; padding:6px 10px; border-radius:8px; background:#0f172a; border:2px solid #090d16;">
            <span style="font-weight:900; color:${ln.color}; font-size:13px;">${ln.icon} ${escapeHtml(ln.label)}</span>
            <span style="font-family:monospace; font-weight:800; color:#fde047; font-size:12.5px; text-align:center;">${escapeHtml(ln.p1Keys)}</span>
            <span style="font-family:monospace; font-weight:800; color:#67e8f9; font-size:12.5px; text-align:center;">${escapeHtml(ln.p2Keys)}</span>
          </div>`
      ).join('');

      modal.innerHTML = `
        <div style="max-width:500px; width:100%; background:#1e293b; border:3px solid #090d16; box-shadow:6px 6px 0 #090d16; border-radius:14px; padding:16px 18px; color:#f8fafc; font-family:system-ui, sans-serif;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:10px;">
            <h4 style="margin:0; font-size:17px; font-weight:900; color:#f472b6;">⌨️ Club-Lehmann-Steuerung</h4>
            <button type="button" id="clm-key-modal-close" style="padding:4px 10px; border-radius:7px; border:2px solid #090d16; background:#ef4444; color:#fff; font-weight:900; cursor:pointer;">✕</button>
          </div>
          <div style="display:grid; grid-template-columns:1.25fr 1fr 1fr; gap:8px; padding:0 10px 6px; font-size:11.5px; font-weight:800; color:#94a3b8; text-transform:uppercase;">
            <span>Beat-Lane</span>
            <span style="text-align:center;">P1 (${isMausi ? 'Anni' : 'Tobi'})</span>
            <span style="text-align:center;">P2 (Partner)</span>
          </div>
          <div style="display:flex; flex-direction:column; gap:6px; margin-bottom:10px;">
            ${rowsHtml}
          </div>
          <div style="font-size:12px; color:#cbd5e1; background:#0f172a; border:2px solid #090d16; border-radius:8px; padding:8px 10px; margin-bottom:10px;">
            <strong>Extra-Tipps:</strong> <strong>SPACE</strong> trifft automatisch die nächste Note in der Drop-Zone · <strong>Klick/Touch</strong> direkt auf eine Lane · <strong>[M]</strong> schaltet 1P/2P um · Im 1P-Modus funktionieren für P1 auch die Pfeiltasten!
          </div>
          <div style="text-align:right;">
            <button type="button" id="clm-key-modal-ok" style="padding:7px 18px; border-radius:8px; border:2px solid #090d16; box-shadow:2px 2px 0 #090d16; background:#10b981; color:#052e16; font-weight:900; cursor:pointer;">Alles klar!</button>
          </div>
        </div>
      `;

      modal.addEventListener('click', (ev) => {
        if (ev.target === modal) closeKeyModal();
      });
      modal.querySelector('#clm-key-modal-close')?.addEventListener('click', closeKeyModal);
      modal.querySelector('#clm-key-modal-ok')?.addEventListener('click', closeKeyModal);
      stageHost.appendChild(modal);
      keyModalEl = modal;
    };

    const spawnBurst = (x, y, color, count = 12) => {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const spd = 70 + Math.random() * 160;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35,
          size: 3 + Math.random() * 4.5,
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.6,
          color,
        });
      }
    };

    const evaluateHit = (who, laneIndex, isAutoSpace = false) => {
      if (readyWaiting || finished || keyModalEl) return;
      const notes = who === 'p1' ? p1Notes : p2Notes;
      const geo = getTrackGeometry();
      const track = who === 'p1' ? geo.p1 : geo.p2;

      let bestNote = null;
      let bestDist = Infinity;

      for (let i = 0; i < notes.length; i++) {
        const n = notes[i];
        if (n.hit || n.missed) continue;
        if (!isAutoSpace && n.lane !== laneIndex) continue;
        const ny = HIT_Y - (n.time - elapsed) * NOTE_SPEED;
        const dist = Math.abs(ny - HIT_Y);
        if (dist <= hitWindowPx + 14 && dist < bestDist) {
          bestDist = dist;
          bestNote = n;
        }
      }

      const activeLane = bestNote ? bestNote.lane : laneIndex;
      if (who === 'p1') laneFlashP1[activeLane] = 1;
      else laneFlashP2[activeLane] = 1;

      if (!bestNote) {
        if (who === 'p1') {
          combo = 0;
          vibe = clamp(vibe - 0.8, 0, 100);
          p1Feedback = { text: 'DANEBEN', color: '#f87171', timer: 0.55 };
        } else {
          p2Combo = 0;
          p2Feedback = { text: 'DANEBEN', color: '#f87171', timer: 0.55 };
        }
        sound?.tone?.(190, 0.06, 'sawtooth', 0.04);
        return;
      }

      const isPerfect = bestDist <= perfectWindowPx;
      bestNote.hit = true;
      bestNote.quality = isPerfect ? 'perfect' : 'good';

      const laneMeta = LANES[activeLane];
      const cx = track ? track.x + activeLane * track.laneW + track.laneW * 0.5 : CW * 0.5;

      if (who === 'p1') {
        combo += 1;
        if (combo > maxCombo) maxCombo = combo;
        const mult = 1 + Math.min(1.5, Math.floor(combo / 5) * 0.25);
        const pts = Math.round((isPerfect ? 150 : 90) * mult);
        p1Score += pts;
        vibe = clamp(vibe + (isPerfect ? 4.2 : 2.5), 0, 100);
        p1DanceMove = (activeLane + 1);
        p1DanceTimer = 0.36;
        p1Feedback = {
          text: `${isPerfect ? 'PERFEKT' : 'GUT'} +${pts}`,
          color: isPerfect ? '#fde047' : '#34d399',
          timer: 0.62,
        };
      } else {
        p2Combo += 1;
        const mult = 1 + Math.min(1.5, Math.floor(p2Combo / 5) * 0.25);
        const pts = Math.round((isPerfect ? 150 : 90) * mult);
        rivalScore += pts;
        vibe = clamp(vibe + (isPerfect ? 1.8 : 1.0), 0, 100);
        p2DanceMove = (activeLane + 1);
        p2DanceTimer = 0.36;
        p2Feedback = {
          text: `${isPerfect ? 'PERFEKT' : 'GUT'} +${pts}`,
          color: isPerfect ? '#67e8f9' : '#f472b6',
          timer: 0.62,
        };
      }

      bassKick = Math.min(1, bassKick + (activeLane === 0 ? 0.9 : 0.45));
      if (activeLane === 1) strobeFlash = Math.min(0.42, strobeFlash + 0.28);
      spawnBurst(cx, HIT_Y, laneMeta.color, isPerfect ? 14 : 9);
      sound?.tone?.(isPerfect ? 520 + activeLane * 80 : 390 + activeLane * 55, 0.06, 'triangle', 0.055);
    };

    const completeOnce = (override = null) => {
      if (exitDispatched || destroyed) return;
      exitDispatched = true;
      const payload = override || finishPayload || {
        won: vibe >= WIN_VIBE || p1Score >= rivalScore,
        score: p1Score,
        rivalScore,
        maxCombo,
        vibe: Math.round(vibe),
        mode: twoPlayer ? '2p' : '1p',
        summary: 'Club-Lehmann-Battle beendet!',
      };
      cleanup();
      finishCb(payload);
    };

    const finish = (wonOverride = null, customSummary = '') => {
      if (finished || cleanedUp) return;
      finished = true;
      readyWaiting = false;
      closeKeyModal();
      readyOverlay?.destroy();
      readyOverlay = null;

      const won = wonOverride !== null ? Boolean(wonOverride) : (vibe >= WIN_VIBE || p1Score >= rivalScore);
      const summary =
        customSummary ||
        (won
          ? `Club Lehmann abgerissen! ${p1Score} : ${rivalScore} Punkte · ${Math.round(vibe)}% Vibe!`
          : `Starke Show, aber der Bunker fordert noch mehr Bass! ${p1Score} : ${rivalScore} · ${Math.round(vibe)}% Vibe.`);

      finishPayload = {
        won,
        score: p1Score,
        rivalScore,
        maxCombo,
        vibe: Math.round(vibe),
        mode: twoPlayer ? '2p' : '1p',
        summary,
      };

      if (won) sound?.loveFanfare?.();
      else sound?.bump?.();

      const summaryHtml = `
        <div style="margin-bottom:8px;">${escapeHtml(summary)}</div>
        <div style="display:flex; justify-content:center; gap:8px; flex-wrap:wrap; font-size:13px;">
          <span style="padding:4px 10px; border-radius:999px; border:2px solid #090d16; background:#0f172a; color:#fde047; font-weight:900;">P1: ${p1Score}</span>
          <span style="padding:4px 10px; border-radius:999px; border:2px solid #090d16; background:#0f172a; color:#67e8f9; font-weight:900;">${twoPlayer ? 'P2' : 'KI'}: ${rivalScore}</span>
          <span style="padding:4px 10px; border-radius:999px; border:2px solid #090d16; background:#0f172a; color:#f472b6; font-weight:900;">Vibe: ${Math.round(vibe)}%</span>
          <span style="padding:4px 10px; border-radius:999px; border:2px solid #090d16; background:#0f172a; color:#34d399; font-weight:900;">Max-Combo: ${maxCombo}×</span>
        </div>
      `;

      resultOverlay = showCenteredResultOverlay(stageHost, {
        won,
        stampText: won ? 'BUNKER ABGERISSEN!' : 'REVANCHE?!',
        summaryHtml,
        exitBtnId: 'clm-exit-btn',
        exitLabel: 'Weiter [ENTER]',
        accentColor: won ? '#34d399' : '#ec4899',
        onExit: () => completeOnce(),
      });
    };

    const stateHook = () => ({
      readyWaiting,
      finished,
      score: p1Score,
      rivalScore,
      combo,
      maxCombo,
      vibe: Math.round(vibe),
      timeLeft: Number(timeLeft.toFixed(1)),
      mode: twoPlayer ? '2p' : '1p',
      hasExitBtn: Boolean(stageHost?.querySelector?.('#clm-exit-btn')),
      forceFinish: (won = true) =>
        finish(won, won ? 'Bunker-Test-Sieg!' : 'Bunker-Test-Niederlage!'),
    });

    if (typeof window !== 'undefined') {
      window.__PLF_LEHMANN_STATE__ = stateHook;
    }

    readyOverlay = mountReadyOverlay(stageHost, {
      title: 'Club Lehmann · 140 BPM',
      badge: 'STUTTGARTER BETON-BUNKER',
      playerColor: isMausi ? '#f472b6' : '#f59e0b',
      playerLabel: isMausi ? 'DU: ANNI (Sport-BH & Cargo-Jeansrock)' : 'DU: TOBI (Braunes Tanktop & Tattoos)',
      accentColor: '#ec4899',
      rewardText: `Ziel: ≥${WIN_VIBE}% Vibe oder höherer Score`,
      controls: [
        'P1: A / W / S / D oder 1–4',
        'SPACE = Nächste Note',
        'Klick / Touch auf Lane',
        '[M] = 1P / 2P Toggle',
      ],
      onStart: () => {
        readyWaiting = false;
        lastT = typeof performance !== 'undefined' ? performance.now() : Date.now();
      },
    });

    const onKeyDown = (e) => {
      if (cleanedUp || destroyed) return;
      const k = normalizeInputKey(e);

      if (keyModalEl) {
        if (k === 'escape' || k === 'enter' || k === ' ') {
          e.preventDefault();
          e.stopPropagation();
          closeKeyModal();
        }
        return;
      }

      if (finished) {
        if (k === 'enter' || k === ' ' || k === 'escape') {
          e.preventDefault();
          e.stopPropagation();
          completeOnce();
        }
        return;
      }

      if (k === 'm') {
        if (!e.repeat) {
          e.preventDefault();
          toggleMode();
        }
        return;
      }

      if (k === 'escape' && !hasHostAbort) {
        e.preventDefault();
        e.stopPropagation();
        completeOnce({
          won: false,
          score: p1Score,
          rivalScore,
          maxCombo,
          vibe: Math.round(vibe),
          mode: twoPlayer ? '2p' : '1p',
          summary: 'Club-Lehmann-Battle abgebrochen.',
        });
        return;
      }

      if (readyWaiting || e.repeat) return;

      if (k === ' ') {
        e.preventDefault();
        evaluateHit('p1', 0, true);
        return;
      }

      if (k in P1_KEY_TO_LANE) {
        e.preventDefault();
        evaluateHit('p1', P1_KEY_TO_LANE[k], false);
        return;
      }

      if (k in P2_KEY_TO_LANE) {
        e.preventDefault();
        const lane = P2_KEY_TO_LANE[k];
        if (twoPlayer) {
          evaluateHit('p2', lane, false);
        } else {
          // In 1P mode allow arrow keys for P1 as well
          evaluateHit('p1', lane, false);
        }
      }
    };

    const onCanvasPointerDown = (e) => {
      if (readyWaiting || finished || keyModalEl || cleanedUp) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const mx = ((e.clientX - rect.left) / rect.width) * CW;
      const my = ((e.clientY - rect.top) / rect.height) * CH;
      if (my < TRACK_TOP - 20 || my > TRACK_BOTTOM + 20) return;
      const geo = getTrackGeometry();

      if (mx >= geo.p1.x && mx <= geo.p1.x + geo.p1.w) {
        const lane = clamp(Math.floor((mx - geo.p1.x) / geo.p1.laneW), 0, 3);
        e.preventDefault();
        evaluateHit('p1', lane, false);
        return;
      }
      if (twoPlayer && geo.p2 && mx >= geo.p2.x && mx <= geo.p2.x + geo.p2.w) {
        const lane = clamp(Math.floor((mx - geo.p2.x) / geo.p2.laneW), 0, 3);
        e.preventDefault();
        evaluateHit('p2', lane, false);
      }
    };

    const onModeClick = () => {
      toggleMode();
    };
    const onKeysClick = () => {
      if (keyModalEl) closeKeyModal();
      else openKeyLegendModal();
    };

    window.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('pointerdown', onCanvasPointerDown);
    modeBtn?.addEventListener('click', onModeClick);
    keysBtn?.addEventListener('click', onKeysClick);

    // ------------------------------------------------------------------
    // Rendering helpers (Neo-Retro Pop-Art, bold #090d16 ink outlines)
    // ------------------------------------------------------------------
    function drawBunkerBackground(beatPulse) {
      // Concrete dark interior base
      const bgGrad = ctx.createLinearGradient(0, 0, 0, CH);
      bgGrad.addColorStop(0, '#0f1629');
      bgGrad.addColorStop(0.52, '#1c2438');
      bgGrad.addColorStop(1, '#111827');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, CW, CH);

      // Subtle Ben-Day halftone wall shading
      if (halftoneDark) {
        ctx.fillStyle = halftoneDark;
        ctx.fillRect(0, 62, CW, 175);
      }

      // Stuttgarter Beton-Bunker vaulted concrete arches
      const archCenters = [140, 410, 680];
      for (const ac of archCenters) {
        // Recessed dark concrete vault
        ctx.fillStyle = '#0e1422';
        ctx.beginPath();
        ctx.moveTo(ac - 120, 390);
        ctx.lineTo(ac - 120, 150);
        ctx.arc(ac, 150, 120, Math.PI, 0, false);
        ctx.lineTo(ac + 120, 390);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 4;
        ctx.stroke();

        // Ribbed concrete inner rim
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(ac, 150, 114, Math.PI * 1.04, Math.PI * 1.96, false);
        ctx.stroke();

        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(ac, 150, 109, Math.PI * 1.04, Math.PI * 1.96, false);
        ctx.stroke();

        // Concrete seam ticks along arch
        for (let a = 1.15; a <= 1.86; a += 0.14) {
          const r1 = 109;
          const r2 = 120;
          ctx.beginPath();
          ctx.moveTo(ac + Math.cos(Math.PI * a) * r1, 150 + Math.sin(Math.PI * a) * r1);
          ctx.lineTo(ac + Math.cos(Math.PI * a) * r2, 150 + Math.sin(Math.PI * a) * r2);
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }

      // Sweeping cyan, magenta & red club laser beams
      const vibeBoost = 0.22 + (vibe / 100) * 0.28 + beatPulse * 0.12;
      const lasers = [
        { ox: 108, oy: 74, ang: 0.42 + Math.sin(visualTime * 1.6) * 0.38, color: `rgba(34,211,238,${vibeBoost})` },
        { ox: 268, oy: 72, ang: 0.15 + Math.cos(visualTime * 1.9 + 1) * 0.32, color: `rgba(236,72,153,${vibeBoost})` },
        { ox: 552, oy: 72, ang: -0.15 + Math.sin(visualTime * 1.7 + 2) * 0.32, color: `rgba(239,68,68,${vibeBoost * 0.85})` },
        { ox: 712, oy: 74, ang: -0.42 + Math.cos(visualTime * 1.4 + 0.5) * 0.38, color: `rgba(34,211,238,${vibeBoost})` },
      ];
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (const l of lasers) {
        const len = 520;
        const spread = 0.11 + beatPulse * 0.04;
        const x1 = l.ox + Math.sin(l.ang - spread) * len;
        const y1 = l.oy + Math.cos(l.ang - spread) * len;
        const x2 = l.ox + Math.sin(l.ang + spread) * len;
        const y2 = l.oy + Math.cos(l.ang + spread) * len;
        const lg = ctx.createLinearGradient(l.ox, l.oy, (x1 + x2) * 0.5, (y1 + y2) * 0.5);
        lg.addColorStop(0, l.color);
        lg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.moveTo(l.ox, l.oy);
        ctx.lineTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Industrial overhead steel pipes & cable trays
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, 62, CW, 12);
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-2, 62, CW + 4, 12);

      // Cable tray bars underneath pipe
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 74, CW, 9);
      ctx.strokeRect(-2, 74, CW + 4, 9);
      ctx.fillStyle = '#334155';
      for (let x = 22; x < CW; x += 38) {
        ctx.fillRect(x, 75, 16, 7);
      }

      // Vertical bunker pipe flanges
      for (const fx of [92, 230, 396, 588, 728]) {
        ctx.fillStyle = '#64748b';
        roundRectPath(ctx, fx - 5, 59, 10, 18, 2);
        ctx.fill();
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Slight red/magenta club ceiling emitters
      for (const ex of [108, 268, 552, 712]) {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(ex, 80, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = ex === 552 ? '#ef4444' : (ex === 268 ? '#ec4899' : '#22d3ee');
        ctx.beginPath();
        ctx.arc(ex, 82, 3.5 + beatPulse * 1.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Raised DJ Booth centered above/behind the track
      drawDjBooth(beatPulse);

      // Concrete dancefloor surface with subtle perspective grid
      const flGrad = ctx.createLinearGradient(0, 360, 0, CH);
      flGrad.addColorStop(0, '#1e293b');
      flGrad.addColorStop(1, '#090d16');
      ctx.fillStyle = flGrad;
      ctx.fillRect(0, 360, CW, CH - 360);
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 360);
      ctx.lineTo(CW, 360);
      ctx.stroke();

      // Subtle floor neon sheen reflecting lasers
      if (halftoneLight) {
        ctx.fillStyle = halftoneLight;
        ctx.fillRect(0, 360, CW, 48);
      }
      ctx.strokeStyle = `rgba(34,211,238,${0.12 + beatPulse * 0.14})`;
      ctx.lineWidth = 1.5;
      for (let gx = -80; gx <= CW + 80; gx += 68) {
        ctx.beginPath();
        ctx.moveTo(CW * 0.5 + (gx - CW * 0.5) * 0.55, 360);
        ctx.lineTo(gx, CH);
        ctx.stroke();
      }

      // Animated silhouette crowd bobbing at 140 BPM along mid-rear
      drawSilhouetteCrowd(beatPulse);

      // Pulsing Funktion-One speaker towers on both sides
      drawFunktionOneTower(10, 128, twoPlayer ? 48 : 74, 294, 'left', beatPulse);
      drawFunktionOneTower(CW - (twoPlayer ? 58 : 84), 128, twoPlayer ? 48 : 74, 294, 'right', beatPulse);
    }

    function drawDjBooth(beatPulse) {
      const bx = 294;
      const by = 92;
      const bw = 232;
      const bh = 62;

      // Backdrop truss & EQ bar
      ctx.fillStyle = '#090d16';
      roundRectPath(ctx, bx - 6, by - 4, bw + 12, bh + 8, 10);
      ctx.fill();

      // DJ silhouette & head bobbing
      const djBob = Math.sin(visualTime * Math.PI * 2 / BEAT_SEC) * 3.5;
      const djX = CW * 0.5;
      const djY = by + 26 + djBob;

      // Shoulders / hoodie
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.ellipse(djX, djY + 18, 28, 20, 0, Math.PI, 0, false);
      ctx.lineTo(djX + 28, by + 56);
      ctx.lineTo(djX - 28, by + 56);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // DJ arms scratching dual turntables
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(djX - 20, djY + 12);
      ctx.lineTo(djX - 50, by + 44 + Math.sin(visualTime * 9) * 2);
      ctx.moveTo(djX + 20, djY + 12);
      ctx.lineTo(djX + 50, by + 44 + Math.cos(visualTime * 9) * 2);
      ctx.stroke();

      // Head
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(djX, djY - 2, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.stroke();

      // DJ Headphones glowing magenta
      ctx.strokeStyle = '#ec4899';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(djX, djY - 3, 14, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
      ctx.fillStyle = '#ec4899';
      ctx.fillRect(djX - 17, djY - 6, 5, 11);
      ctx.fillRect(djX + 12, djY - 6, 5, 11);

      // Equalizer bars behind DJ desk
      const barCount = 12;
      for (let i = 0; i < barCount; i++) {
        const ex = bx + 14 + i * 17.5;
        const level = 0.25 + 0.75 * Math.abs(Math.sin(visualTime * 7.5 + i * 0.85)) * (0.55 + beatPulse * 0.55);
        const barH = 6 + level * 20;
        ctx.fillStyle = i % 3 === 0 ? '#ec4899' : (i % 3 === 1 ? '#22d3ee' : '#facc15');
        ctx.fillRect(ex, by + 56 - barH, 11, barH);
      }

      // Booth concrete front table with dual spinning vinyl turntables
      ctx.fillStyle = '#334155';
      roundRectPath(ctx, bx, by + 40, bw, 22, 6);
      ctx.fill();
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Dual vinyl turntables on top
      for (const tx of [djX - 54, djX + 54]) {
        ctx.fillStyle = '#090d16';
        ctx.beginPath();
        ctx.ellipse(tx, by + 42, 22, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Spinning vinyl label dot
        const spin = visualTime * (tx < djX ? 6 : -5.5);
        ctx.fillStyle = tx < djX ? '#ec4899' : '#22d3ee';
        ctx.beginPath();
        ctx.ellipse(tx, by + 42, 6, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(tx + Math.cos(spin) * 12, by + 42 + Math.sin(spin) * 3, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Tiny LED strip along booth edge
      ctx.fillStyle = beatPulse > 0.45 ? '#ec4899' : '#22d3ee';
      ctx.fillRect(bx + 12, by + 55, bw - 24, 3);
    }

    function drawSilhouetteCrowd(beatPulse) {
      const bobBase = Math.abs(Math.sin(visualTime * Math.PI / BEAT_SEC)) * (8 + beatPulse * 6);
      const count = 20;
      ctx.save();
      for (let i = 0; i < count; i++) {
        const cx = 36 + i * 39.5;
        const phase = (i * 0.7) % 3;
        const b = Math.abs(Math.sin(visualTime * Math.PI / BEAT_SEC + phase)) * 9;
        const hy = 304 + (i % 2) * 10 - b * 0.7 - bobBase * 0.25;

        // Silhouette body + head
        ctx.fillStyle = i % 2 === 0 ? '#0c1220' : '#131b2e';
        ctx.beginPath();
        ctx.arc(cx, hy, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(cx, hy + 36, 18, 28, 0, 0, Math.PI * 2);
        ctx.fill();

        // Raised raver hands when vibe climbs
        if ((i % 3 === 0) || (vibe >= 52 && i % 2 === 0)) {
          const armSwing = Math.sin(visualTime * 7 + i) * 6;
          ctx.strokeStyle = i % 2 === 0 ? '#0c1220' : '#131b2e';
          ctx.lineWidth = 6.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(cx - 10, hy + 18);
          ctx.lineTo(cx - 16 + armSwing, hy - 14);
          ctx.stroke();

          if (vibe >= 55 && i % 4 === 0) {
            ctx.fillStyle = i % 8 === 0 ? '#ec4899' : '#22d3ee';
            ctx.beginPath();
            ctx.arc(cx - 16 + armSwing, hy - 16, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();
    }

    function drawFunktionOneTower(x, y, w, h, side, beatPulse) {
      const pulse = beatPulse * 3.8;
      // Heavy cabinet stack with bold ink outline
      drawInkBadge(ctx, x, y, w, h, '#1e1b4b', '#090d16', 3.5, 4, 10);

      // Signature Funktion-One purple accent trim
      ctx.fillStyle = '#7c3aed';
      roundRectPath(ctx, x + 5, y + 6, w - 10, h - 12, 7);
      ctx.fill();
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Three animated horn/woofer cones stacked vertically
      const cones = [
        { cy: y + h * 0.2, r: w * 0.34, inner: '#ec4899' },
        { cy: y + h * 0.5, r: w * 0.36, inner: '#a855f7' },
        { cy: y + h * 0.8, r: w * 0.38, inner: '#22d3ee' },
      ];
      for (const c of cones) {
        const cx = x + w * 0.5;
        ctx.fillStyle = '#090d16';
        ctx.beginPath();
        ctx.arc(cx, c.cy, c.r + pulse * 0.45, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(cx, c.cy, c.r * 0.78 + pulse * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = c.inner;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Phase plug cone pulsing outward
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(cx, c.cy, Math.max(3, c.r * 0.24 + pulse * 0.4), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Subtle sound wave arcs on beat kick
      if (beatPulse > 0.2) {
        const dir = side === 'left' ? 1 : -1;
        const wx = side === 'left' ? x + w + 4 : x - 4;
        ctx.save();
        ctx.strokeStyle = `rgba(236,72,153,${beatPulse * 0.65})`;
        ctx.lineWidth = 2.5;
        for (const r of [14, 26]) {
          ctx.beginPath();
          if (dir > 0) ctx.arc(wx, y + h * 0.5, r + pulse * 2, -0.7, 0.7);
          else ctx.arc(wx, y + h * 0.5, r + pulse * 2, Math.PI - 0.7, Math.PI + 0.7);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // ------------------------------------------------------------------
    // Character illustrations: Tobi, Anni, and Rival / P2 Bunker-Raver
    // ------------------------------------------------------------------
    function drawTobi(cx, footY, scale, beatPulse, moveId, moveTimer) {
      const bounce = Math.abs(Math.sin(visualTime * Math.PI / BEAT_SEC)) * (7 + beatPulse * 5);
      const sway = Math.sin(visualTime * Math.PI / BEAT_SEC) * 5;
      const hitPop = moveTimer > 0 ? Math.sin((moveTimer / 0.36) * Math.PI) * 10 : 0;

      ctx.save();
      ctx.translate(cx + sway * 0.5, footY);
      ctx.scale(scale, scale);

      // Ground contact shadow
      ctx.fillStyle = 'rgba(9,13,22,0.55)';
      ctx.beginPath();
      ctx.ellipse(0, 2, 42, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      const bodyY = -bounce - hitPop * 0.6;

      // Dynamic leg groove
      const lStep = moveTimer > 0 && moveId === 1 ? -10 : 0;
      const rStep = moveTimer > 0 && moveId === 4 ? -10 : 0;

      // Cargo jeans legs
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3.2;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      // Left leg (viewer left -> right leg anatomically)
      ctx.fillStyle = '#3b5b7a';
      roundRectPath(ctx, -26, -86 + bodyY, 22, 74 + lStep, 6);
      ctx.fill();
      ctx.stroke();
      // Cargo pocket left
      ctx.fillStyle = '#2d4761';
      roundRectPath(ctx, -28, -64 + bodyY, 12, 22, 3);
      ctx.fill();
      ctx.stroke();

      // Right leg (viewer right -> left leg anatomically)
      ctx.fillStyle = '#3b5b7a';
      roundRectPath(ctx, 4, -86 + bodyY, 22, 74 + rStep, 6);
      ctx.fill();
      ctx.stroke();
      // Cargo pocket right
      ctx.fillStyle = '#2d4761';
      roundRectPath(ctx, 16, -64 + bodyY, 12, 22, 3);
      ctx.fill();
      ctx.stroke();

      // Sneakers
      for (const [sx, sy] of [[-28, -14 + lStep], [2, -14 + rStep]]) {
        ctx.fillStyle = '#f8fafc';
        roundRectPath(ctx, sx, sy, 28, 14, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#6b4423';
        ctx.fillRect(sx + 5, sy + 2, 18, 5);
        ctx.fillStyle = '#090d16';
        ctx.fillRect(sx + 2, sy + 11, 24, 3);
      }

      // Belt & waist
      ctx.fillStyle = '#2d1c10';
      roundRectPath(ctx, -26, -92 + bodyY, 52, 10, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-5, -91 + bodyY, 10, 8);
      ctx.strokeRect(-5, -91 + bodyY, 10, 8);

      // Torso: Iconic brown tanktop!
      ctx.fillStyle = '#6b4423';
      ctx.beginPath();
      ctx.moveTo(-25, -88 + bodyY);
      ctx.lineTo(-28, -146 + bodyY);
      ctx.lineTo(-17, -158 + bodyY);
      ctx.lineTo(-9, -158 + bodyY);
      ctx.quadraticCurveTo(0, -144 + bodyY, 9, -158 + bodyY);
      ctx.lineTo(17, -158 + bodyY);
      ctx.lineTo(28, -146 + bodyY);
      ctx.lineTo(25, -88 + bodyY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cel shadow on brown tanktop
      ctx.fillStyle = '#4e2f16';
      ctx.beginPath();
      ctx.moveTo(4, -146 + bodyY);
      ctx.lineTo(28, -146 + bodyY);
      ctx.lineTo(25, -88 + bodyY);
      ctx.lineTo(8, -88 + bodyY);
      ctx.closePath();
      ctx.fill();

      // Tanktop highlight stripe
      ctx.fillStyle = '#8a5a32';
      roundRectPath(ctx, -20, -142 + bodyY, 10, 44, 4);
      ctx.fill();

      // --- Character's RIGHT arm (viewer's LEFT side) ---
      // Shows right forearm tattoo + small pink motif tattoo on the back of his right hand (Handrücken)
      const rArmLift = moveTimer > 0 && (moveId === 1 || moveId === 3) ? -22 : -4 - Math.sin(visualTime * 7) * 6;
      const rShoulderX = -25;
      const rShoulderY = -144 + bodyY;
      const rElbowX = -46;
      const rElbowY = -124 + bodyY + rArmLift * 0.35;
      const rWristX = -42;
      const rWristY = -156 + bodyY + rArmLift;

      // Skin upper + forearm
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 20;
      ctx.beginPath();
      ctx.moveTo(rShoulderX, rShoulderY);
      ctx.lineTo(rElbowX, rElbowY);
      ctx.lineTo(rWristX, rWristY);
      ctx.stroke();

      ctx.strokeStyle = '#f2c19b';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(rShoulderX, rShoulderY);
      ctx.lineTo(rElbowX, rElbowY);
      ctx.lineTo(rWristX, rWristY);
      ctx.stroke();

      // Right forearm tattoo (bold dark ink geometric/floral lines)
      ctx.save();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      const txMid = (rElbowX + rWristX) * 0.5;
      const tyMid = (rElbowY + rWristY) * 0.5;
      ctx.beginPath();
      ctx.moveTo(txMid - 4, tyMid + 8);
      ctx.lineTo(txMid + 4, tyMid + 2);
      ctx.lineTo(txMid - 3, tyMid - 4);
      ctx.lineTo(txMid + 4, tyMid - 9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(txMid, tyMid + 1, 3.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Back of right hand (Handrücken) facing viewer clearly
      ctx.fillStyle = '#f2c19b';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.6;
      roundRectPath(ctx, rWristX - 11, rWristY - 14, 22, 18, 7);
      ctx.fill();
      ctx.stroke();
      // Knuckle hint lines along top of Handrücken
      ctx.strokeStyle = '#c98e63';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(rWristX - 6, rWristY - 11);
      ctx.lineTo(rWristX - 6, rWristY - 8);
      ctx.moveTo(rWristX, rWristY - 12);
      ctx.lineTo(rWristX, rWristY - 8);
      ctx.moveTo(rWristX + 6, rWristY - 11);
      ctx.lineTo(rWristX + 6, rWristY - 8);
      ctx.stroke();
      // Small pink motif tattoo on the back of his right hand (Handrücken)!
      ctx.save();
      ctx.translate(rWristX, rWristY - 4);
      ctx.fillStyle = '#f472b6';
      ctx.strokeStyle = '#831843';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(-2.1, -1.2, 2.3, 0, Math.PI * 2);
      ctx.arc(2.1, -1.2, 2.3, 0, Math.PI * 2);
      ctx.moveTo(-4.1, -0.4);
      ctx.lineTo(0, 4.1);
      ctx.lineTo(4.1, -0.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // --- Character's LEFT arm (viewer's RIGHT side) ---
      // Shows iconic SUNFLOWER WRISTBAND on left forearm!
      const lArmLift = moveTimer > 0 && (moveId === 2 || moveId === 4) ? -22 : -4 - Math.cos(visualTime * 7) * 6;
      const lShoulderX = 25;
      const lShoulderY = -144 + bodyY;
      const lElbowX = 46;
      const lElbowY = -124 + bodyY + lArmLift * 0.35;
      const lWristX = 43;
      const lWristY = -156 + bodyY + lArmLift;

      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 20;
      ctx.beginPath();
      ctx.moveTo(lShoulderX, lShoulderY);
      ctx.lineTo(lElbowX, lElbowY);
      ctx.lineTo(lWristX, lWristY);
      ctx.stroke();

      ctx.strokeStyle = '#f2c19b';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(lShoulderX, lShoulderY);
      ctx.lineTo(lElbowX, lElbowY);
      ctx.lineTo(lWristX, lWristY);
      ctx.stroke();

      // Sunflower wristband on left forearm
      ctx.save();
      ctx.translate(lWristX - 1, lWristY + 12);
      ctx.fillStyle = '#451a03';
      roundRectPath(ctx, -9, -6, 18, 12, 3);
      ctx.fill();
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // Sunflower petals
      ctx.fillStyle = '#facc15';
      for (let p = 0; p < 8; p++) {
        const pa = (Math.PI * 2 * p) / 8;
        ctx.beginPath();
        ctx.arc(Math.cos(pa) * 5.2, Math.sin(pa) * 5.2, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Left hand
      ctx.fillStyle = '#f2c19b';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(lWristX, lWristY - 4, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Neck
      ctx.fillStyle = '#e5ad82';
      ctx.fillRect(-8, -166 + bodyY, 16, 16);
      ctx.strokeRect(-8, -166 + bodyY, 16, 16);

      // Head
      const headY = -188 + bodyY;
      ctx.fillStyle = '#f2c19b';
      ctx.beginPath();
      ctx.ellipse(0, headY, 24, 27, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Undercut faded sides
      ctx.fillStyle = '#3b2f2a';
      roundRectPath(ctx, -25, headY - 12, 7, 18, 3);
      ctx.fill();
      roundRectPath(ctx, 18, headY - 12, 7, 18, 3);
      ctx.fill();

      // Voluminous dark curls on top
      const curls = [
        [-16, -22, 11], [-6, -28, 13], [7, -28, 12.5], [17, -21, 10.5],
        [-21, -13, 8.5], [0, -21, 11], [21, -13, 8],
      ];
      for (const [cxOff, cyOff, r] of curls) {
        ctx.fillStyle = '#1f1612';
        ctx.beginPath();
        ctx.arc(cxOff, headY + cyOff, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
      // Hair highlight arcs
      ctx.strokeStyle = '#4b3629';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-5, headY - 26, 6, Math.PI * 1.1, Math.PI * 1.8);
      ctx.stroke();

      // Eyes & happy brows
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.arc(-8, headY - 2, 3.2, 0, Math.PI * 2);
      ctx.arc(8, headY - 2, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-7, headY - 3, 1.1, 0, Math.PI * 2);
      ctx.arc(9, headY - 3, 1.1, 0, Math.PI * 2);
      ctx.fill();

      // Expressive eyebrows
      ctx.strokeStyle = '#1f1612';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-14, headY - 10);
      ctx.lineTo(-4, headY - 8);
      ctx.moveTo(4, headY - 8);
      ctx.lineTo(14, headY - 10);
      ctx.stroke();

      // Neat mustache!
      ctx.fillStyle = '#1f1612';
      ctx.beginPath();
      ctx.moveTo(0, headY + 8);
      ctx.quadraticCurveTo(-9, headY + 6, -13, headY + 12);
      ctx.quadraticCurveTo(-6, headY + 13, 0, headY + 11);
      ctx.quadraticCurveTo(6, headY + 13, 13, headY + 12);
      ctx.quadraticCurveTo(9, headY + 6, 0, headY + 8);
      ctx.fill();

      // Confident grin
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, headY + 14, 7.5, 0.15, Math.PI - 0.15);
      ctx.stroke();

      // Subtle golden rim badge beneath feet
      ctx.fillStyle = '#f59e0b';
      roundRectPath(ctx, -30, 8, 60, 18, 8);
      ctx.fill();
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = '#090d16';
      ctx.font = '900 10.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('TOBI · P1', 0, 17.5);

      ctx.restore();
    }

    function drawAnni(cx, footY, scale, beatPulse, moveId, moveTimer) {
      const bounce = Math.abs(Math.sin(visualTime * Math.PI / BEAT_SEC)) * (7 + beatPulse * 5);
      const sway = Math.sin(visualTime * Math.PI / BEAT_SEC) * 5;
      const hitPop = moveTimer > 0 ? Math.sin((moveTimer / 0.36) * Math.PI) * 10 : 0;

      ctx.save();
      ctx.translate(cx + sway * 0.5, footY);
      // Tall & slim athletic stature (~1.75 m / 58 kg)
      ctx.scale(scale, scale);

      ctx.fillStyle = 'rgba(9,13,22,0.55)';
      ctx.beginPath();
      ctx.ellipse(0, 2, 36, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      const bodyY = -bounce - hitPop * 0.6;
      const lStep = moveTimer > 0 && moveId === 1 ? -10 : 0;
      const rStep = moveTimer > 0 && moveId === 4 ? -10 : 0;

      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.8;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      // Wavy chestnut-brown hair back layer (taller silhouette: head up around -205)
      ctx.fillStyle = '#5c3317';
      ctx.beginPath();
      ctx.moveTo(-22, -214 + bodyY);
      ctx.quadraticCurveTo(-34, -172 + bodyY, -26, -134 + bodyY);
      ctx.lineTo(26, -134 + bodyY);
      ctx.quadraticCurveTo(34, -172 + bodyY, 22, -214 + bodyY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Long slender athletic bare legs
      ctx.fillStyle = '#f7d0b5';
      roundRectPath(ctx, -18, -90 + bodyY, 13.5, 76 + lStep, 6);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, 4.5, -90 + bodyY, 13.5, 76 + rStep, 6);
      ctx.fill();
      ctx.stroke();

      // Subtle shin cel-shading
      ctx.fillStyle = '#ecc0a1';
      ctx.fillRect(-10, -78 + bodyY, 4.5, 52 + lStep);
      ctx.fillRect(12.5, -78 + bodyY, 4.5, 52 + rStep);

      // Black ankle socks
      ctx.fillStyle = '#111827';
      roundRectPath(ctx, -18.5, -28 + lStep + bodyY, 14.5, 16, 3);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, 4, -28 + rStep + bodyY, 14.5, 16, 3);
      ctx.fill();
      ctx.stroke();

      // Clean white/black sneakers
      for (const [sx, sy] of [[-23, -14 + lStep], [1.5, -14 + rStep]]) {
        ctx.fillStyle = '#f8fafc';
        roundRectPath(ctx, sx, sy, 23, 14, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#111827';
        ctx.fillRect(sx + 4, sy + 3, 15, 4);
        ctx.fillRect(sx + 1, sy + 10.5, 21, 3);
      }

      // Medium-blue high-waisted denim cargo mini skirt (#3b6ea5)
      ctx.fillStyle = '#3b6ea5';
      ctx.beginPath();
      ctx.moveTo(-20, -112 + bodyY);
      ctx.lineTo(20, -112 + bodyY);
      ctx.lineTo(25, -74 + bodyY);
      ctx.lineTo(-25, -74 + bodyY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Subtle right-side denim cel shade
      ctx.fillStyle = '#2f5d8f';
      ctx.beginPath();
      ctx.moveTo(8, -112 + bodyY);
      ctx.lineTo(20, -112 + bodyY);
      ctx.lineTo(25, -74 + bodyY);
      ctx.lineTo(10, -74 + bodyY);
      ctx.closePath();
      ctx.fill();

      // Center seam, fly stitching & silver button
      ctx.strokeStyle = '#1e3a5f';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(0, -111 + bodyY);
      ctx.lineTo(0, -75 + bodyY);
      ctx.stroke();
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(0, -106 + bodyY, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Waistband & belt loops
      ctx.strokeStyle = '#1e3a5f';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-20, -103 + bodyY);
      ctx.lineTo(20, -103 + bodyY);
      ctx.stroke();
      ctx.fillStyle = '#60a5fa';
      for (const lx of [-14, -6, 4, 12]) {
        ctx.fillRect(lx, -111 + bodyY, 3, 8);
      }

      // Prominent side flap cargo pockets (#2b5482) + drawstring accents
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.2;
      ctx.fillStyle = '#2b5482';
      roundRectPath(ctx, -29, -98 + bodyY, 10, 21, 3);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, 19, -98 + bodyY, 10, 21, 3);
      ctx.fill();
      ctx.stroke();
      // Cargo pocket flaps & hanging drawstrings
      ctx.strokeStyle = '#1e3a5f';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-29, -91 + bodyY);
      ctx.lineTo(-19, -91 + bodyY);
      ctx.moveTo(19, -91 + bodyY);
      ctx.lineTo(29, -91 + bodyY);
      ctx.stroke();
      ctx.strokeStyle = '#3b6ea5';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-26, -79 + bodyY);
      ctx.lineTo(-30, -69 + bodyY);
      ctx.moveTo(26, -79 + bodyY);
      ctx.lineTo(30, -69 + bodyY);
      ctx.stroke();

      // Exposed toned midriff (slim waist!)
      ctx.fillStyle = '#f7d0b5';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-15.5, -142 + bodyY);
      ctx.lineTo(15.5, -142 + bodyY);
      ctx.lineTo(18.5, -112 + bodyY);
      ctx.lineTo(-18.5, -112 + bodyY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Subtle delicate silver underbust/waist chain (#cbd5e1)
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-15.5, -138 + bodyY);
      ctx.quadraticCurveTo(-8, -131 + bodyY, 0, -136 + bodyY);
      ctx.quadraticCurveTo(8, -131 + bodyY, 15.5, -138 + bodyY);
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(0, -132 + bodyY, 2.0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle navel piercing glint
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(0, -119 + bodyY, 1.5, 0, Math.PI * 2);
      ctx.fill();

      // Slim upper shoulders/neck base
      ctx.fillStyle = '#f7d0b5';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-19, -142 + bodyY);
      ctx.lineTo(-19, -162 + bodyY);
      ctx.quadraticCurveTo(0, -170 + bodyY, 19, -162 + bodyY);
      ctx.lineTo(19, -142 + bodyY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Black V-neck sports bra / bralette (#111827)
      ctx.fillStyle = '#111827';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-19, -138 + bodyY);
      ctx.lineTo(-18, -162 + bodyY);
      ctx.lineTo(-11, -166 + bodyY);
      ctx.lineTo(-7, -166 + bodyY);
      ctx.lineTo(0, -148 + bodyY);
      ctx.lineTo(7, -166 + bodyY);
      ctx.lineTo(11, -166 + bodyY);
      ctx.lineTo(18, -162 + bodyY);
      ctx.lineTo(19, -138 + bodyY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Subtle charcoal highlight along bralette cups
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.32)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-14, -146 + bodyY);
      ctx.quadraticCurveTo(-9, -142 + bodyY, -4, -145 + bodyY);
      ctx.moveTo(4, -145 + bodyY);
      ctx.quadraticCurveTo(9, -142 + bodyY, 14, -146 + bodyY);
      ctx.stroke();

      // Slender arms dancing dynamically
      const rLift = moveTimer > 0 && (moveId === 1 || moveId === 3) ? -22 : -4 - Math.sin(visualTime * 7) * 6;
      const lLift = moveTimer > 0 && (moveId === 2 || moveId === 4) ? -22 : -4 - Math.cos(visualTime * 7) * 6;

      for (const [sx, sy, ex, ey, wx, wy] of [
        [-18, -158 + bodyY, -37, -136 + bodyY + rLift * 0.3, -36, -168 + bodyY + rLift],
        [18, -158 + bodyY, 37, -136 + bodyY + lLift * 0.3, 36, -168 + bodyY + lLift],
      ]) {
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 14.5;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.lineTo(wx, wy);
        ctx.stroke();
        ctx.strokeStyle = '#f7d0b5';
        ctx.lineWidth = 9.5;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.lineTo(wx, wy);
        ctx.stroke();
        ctx.fillStyle = '#f7d0b5';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(wx, wy - 3, 6.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Neck & head (raised higher for tall 1.75 m stature!)
      ctx.fillStyle = '#ecc0a1';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.6;
      ctx.fillRect(-6, -182 + bodyY, 12, 16);
      ctx.strokeRect(-6, -182 + bodyY, 12, 16);

      const headY = -204 + bodyY;
      ctx.fillStyle = '#f7d0b5';
      ctx.beginPath();
      ctx.ellipse(0, headY, 21, 23, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Wavy chestnut-brown hair framing face
      ctx.fillStyle = '#6d3b1a';
      ctx.beginPath();
      ctx.ellipse(-19, headY + 4, 7.5, 21, 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(19, headY + 4, 7.5, 21, -0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Pink snapback cap with purple brim!
      ctx.fillStyle = '#ec4899';
      ctx.beginPath();
      ctx.arc(0, headY - 12, 22, Math.PI, 0, false);
      ctx.lineTo(22, headY - 8);
      ctx.lineTo(-22, headY - 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cap top button
      ctx.fillStyle = '#7e22ce';
      ctx.beginPath();
      ctx.arc(0, headY - 34, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Purple brim curved boldly forward
      ctx.fillStyle = '#7e22ce';
      ctx.beginPath();
      ctx.moveTo(-24, headY - 11);
      ctx.quadraticCurveTo(0, headY - 19, 30, headY - 9);
      ctx.quadraticCurveTo(4, headY - 2, -24, headY - 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Eyes & happy smile
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.arc(-7.5, headY + 1, 2.9, 0, Math.PI * 2);
      ctx.arc(7.5, headY + 1, 2.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(-6.6, headY, 1, 0, Math.PI * 2);
      ctx.arc(8.4, headY, 1, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, headY + 9, 6.8, 0.2, Math.PI - 0.2);
      ctx.stroke();

      // Nameplate
      ctx.fillStyle = '#ec4899';
      roundRectPath(ctx, -30, 8, 60, 18, 8);
      ctx.fill();
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = '#090d16';
      ctx.font = '900 10.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ANNI · P1', 0, 17.5);

      ctx.restore();
    }

    function drawRivalOrP2(cx, footY, scale, beatPulse, moveId, moveTimer, isPartner) {
      const bounce = Math.abs(Math.sin(visualTime * Math.PI / BEAT_SEC + 0.5)) * (7 + beatPulse * 5);
      const sway = Math.cos(visualTime * Math.PI / BEAT_SEC) * 5;
      const hitPop = moveTimer > 0 ? Math.sin((moveTimer / 0.36) * Math.PI) * 10 : 0;

      ctx.save();
      ctx.translate(cx + sway * 0.5, footY);
      ctx.scale(scale, scale);

      // Partner dual cyan/pink glow aura in 2P mode
      if (isPartner) {
        ctx.save();
        const auraGrad = ctx.createRadialGradient(0, -110, 16, 0, -110, 74);
        auraGrad.addColorStop(0, 'rgba(34,211,238,0.34)');
        auraGrad.addColorStop(0.6, 'rgba(236,72,153,0.22)');
        auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.arc(0, -110, 74, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.fillStyle = 'rgba(9,13,22,0.55)';
      ctx.beginPath();
      ctx.ellipse(0, 2, 42, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      const bodyY = -bounce - hitPop * 0.6;
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3.2;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      // Legs
      ctx.fillStyle = isPartner ? '#312e81' : '#111827';
      roundRectPath(ctx, -24, -88 + bodyY, 20, 76, 6);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, 4, -88 + bodyY, 20, 76, 6);
      ctx.fill();
      ctx.stroke();

      // Chunky bunker boots
      for (const sx of [-27, 2]) {
        ctx.fillStyle = '#0f172a';
        roundRectPath(ctx, sx, -15, 27, 15, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isPartner ? '#ec4899' : '#22d3ee';
        ctx.fillRect(sx + 3, -4, 21, 3);
      }

      // Torso: rave vest / jacket
      ctx.fillStyle = isPartner ? '#0891b2' : '#1e293b';
      roundRectPath(ctx, -26, -154 + bodyY, 52, 70, 12);
      ctx.fill();
      ctx.stroke();
      // Center accent stripe
      ctx.fillStyle = isPartner ? '#ec4899' : '#22d3ee';
      ctx.fillRect(-7, -150 + bodyY, 14, 62);
      ctx.strokeRect(-7, -150 + bodyY, 14, 62);

      // Arms
      const rLift = moveTimer > 0 && (moveId === 1 || moveId === 3) ? -22 : -4 - Math.cos(visualTime * 7) * 6;
      const lLift = moveTimer > 0 && (moveId === 2 || moveId === 4) ? -22 : -4 - Math.sin(visualTime * 7) * 6;
      for (const [sx, sy, ex, ey, wx, wy, col] of [
        [-25, -142 + bodyY, -44, -124 + bodyY + rLift * 0.3, -40, -154 + bodyY + rLift, isPartner ? '#ec4899' : '#22d3ee'],
        [25, -142 + bodyY, 44, -124 + bodyY + lLift * 0.3, 40, -154 + bodyY + lLift, '#22d3ee'],
      ]) {
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.lineTo(wx, wy);
        ctx.stroke();
        ctx.strokeStyle = isPartner ? '#0f172a' : '#334155';
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.lineTo(wx, wy);
        ctx.stroke();
        // Glow wristband
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(wx, wy + 7, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e8bea0';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(wx, wy - 4, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Headphones resting around neck
      ctx.fillStyle = isPartner ? '#ec4899' : '#facc15';
      ctx.beginPath();
      ctx.arc(-11, -155 + bodyY, 6, 0, Math.PI * 2);
      ctx.arc(11, -155 + bodyY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Head
      const headY = -186 + bodyY;
      ctx.fillStyle = '#e8bea0';
      ctx.beginPath();
      ctx.ellipse(0, headY, 22, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Stylized spiky rave hair / beanie
      ctx.fillStyle = isPartner ? '#ec4899' : '#0f172a';
      ctx.beginPath();
      ctx.moveTo(-23, headY - 8);
      ctx.lineTo(-18, headY - 29);
      ctx.lineTo(-6, headY - 22);
      ctx.lineTo(2, headY - 34);
      ctx.lineTo(12, headY - 22);
      ctx.lineTo(21, headY - 28);
      ctx.lineTo(23, headY - 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Neon shutter visor shades
      ctx.fillStyle = isPartner ? '#67e8f9' : '#22d3ee';
      roundRectPath(ctx, -18, headY - 6, 36, 11, 4);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-16, headY - 1);
      ctx.lineTo(16, headY - 1);
      ctx.stroke();

      // Smirk
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, headY + 11, 6.5, 0.1, Math.PI - 0.1);
      ctx.stroke();

      // Label pill
      ctx.fillStyle = isPartner ? '#22d3ee' : '#64748b';
      roundRectPath(ctx, -36, 8, 72, 18, 8);
      ctx.fill();
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = '#090d16';
      ctx.font = '900 10.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isPartner ? 'PARTNER · P2' : 'KI-RAVER', 0, 17.5);

      ctx.restore();
    }

    // ------------------------------------------------------------------
    // Beat Track & Notes Rendering
    // ------------------------------------------------------------------
    function drawTrack(track, notes, flashArr, label, feedback, beatPulse, isP2 = false) {
      const { x, w, laneW } = track;
      const trackH = TRACK_BOTTOM - TRACK_TOP;

      // Outer ink frame
      drawInkBadge(ctx, x, TRACK_TOP, w, trackH, 'rgba(9,13,22,0.88)', '#090d16', 3.5, 4, 12);

      // Subtle track header strip
      ctx.fillStyle = isP2 ? '#164e63' : '#4a044e';
      roundRectPath(ctx, x + 3, TRACK_TOP + 3, w - 6, 20, 8);
      ctx.fill();
      ctx.fillStyle = isP2 ? '#67e8f9' : '#fde047';
      ctx.font = '900 10.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x + w * 0.5, TRACK_TOP + 13.5);

      // Horizontal 140-BPM beat grid lines moving down
      const firstBeat = Math.floor(elapsed / BEAT_SEC);
      ctx.save();
      ctx.beginPath();
      roundRectPath(ctx, x + 2, TRACK_TOP + 24, w - 4, trackH - 26, 8);
      ctx.clip();

      for (let b = firstBeat; b < firstBeat + 5; b++) {
        const bt = b * BEAT_SEC;
        const gy = HIT_Y - (bt - elapsed) * NOTE_SPEED;
        if (gy >= TRACK_TOP + 24 && gy <= TRACK_BOTTOM) {
          ctx.strokeStyle = 'rgba(148,163,184,0.22)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(x + 4, gy);
          ctx.lineTo(x + w - 4, gy);
          ctx.stroke();
        }
      }

      // Vertical lane dividers & hit flashes
      for (let i = 0; i < 4; i++) {
        const lx = x + i * laneW;
        if (flashArr[i] > 0.02) {
          const fg = ctx.createLinearGradient(0, TRACK_TOP + 24, 0, HIT_Y + 20);
          fg.addColorStop(0, 'rgba(0,0,0,0)');
          fg.addColorStop(1, LANES[i].glow);
          ctx.globalAlpha = flashArr[i] * 0.85;
          ctx.fillStyle = fg;
          ctx.fillRect(lx + 1, TRACK_TOP + 24, laneW - 2, HIT_Y + 20 - (TRACK_TOP + 24));
          ctx.globalAlpha = 1;
        }
        if (i > 0) {
          ctx.strokeStyle = 'rgba(71,85,105,0.55)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(lx, TRACK_TOP + 24);
          ctx.lineTo(lx, TRACK_BOTTOM - 2);
          ctx.stroke();
        }
      }

      // Drop zone target receptor bar
      const zoneTop = HIT_Y - 18;
      ctx.fillStyle = `rgba(255,255,255,${0.05 + beatPulse * 0.06})`;
      ctx.fillRect(x + 2, zoneTop, w - 4, 36);
      ctx.strokeStyle = 'rgba(248,250,252,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 4, HIT_Y);
      ctx.lineTo(x + w - 4, HIT_Y);
      ctx.stroke();

      // Falling beat notes
      for (let i = 0; i < notes.length; i++) {
        const n = notes[i];
        if (n.hit) continue;
        const dtNote = n.time - elapsed;
        if (dtNote > LEAD_TIME + 0.12 || dtNote < -0.28) continue;
        const ny = HIT_Y - dtNote * NOTE_SPEED;
        const meta = LANES[n.lane];
        const nx = x + n.lane * laneW + 5;
        const nw = laneW - 10;
        const nh = 26;

        ctx.globalAlpha = n.missed ? 0.32 : 1;
        drawInkBadge(ctx, nx, ny - nh * 0.5, nw, nh, meta.color, '#090d16', 2.4, 2, 7);
        // Inner gloss highlight
        ctx.fillStyle = 'rgba(255,255,255,0.34)';
        roundRectPath(ctx, nx + 3, ny - nh * 0.5 + 3, nw - 6, 7, 3);
        ctx.fill();
        // Arrow icon
        ctx.fillStyle = '#090d16';
        ctx.font = '900 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(meta.icon, nx + nw * 0.5, ny + 0.5);
        ctx.globalAlpha = 1;
      }

      ctx.restore();

      // Receptor buttons & lane labels at bottom of track
      for (let i = 0; i < 4; i++) {
        const meta = LANES[i];
        const bx = x + i * laneW + 3;
        const bw = laneW - 6;
        const by = HIT_Y + 8;
        const bh = 46;
        const pressed = flashArr[i] > 0.25;
        drawInkBadge(
          ctx,
          bx,
          by + (pressed ? 2 : 0),
          bw,
          bh - (pressed ? 2 : 0),
          pressed ? meta.color : meta.dark,
          '#090d16',
          2.2,
          pressed ? 0 : 2,
          7
        );
        ctx.fillStyle = pressed ? '#090d16' : '#f8fafc';
        ctx.font = twoPlayer ? '900 12px system-ui, sans-serif' : '900 13.5px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(meta.icon, bx + bw * 0.5, by + 13);

        ctx.font = twoPlayer ? '800 8px system-ui, sans-serif' : '800 9.5px system-ui, sans-serif';
        ctx.fillStyle = pressed ? '#090d16' : '#fde047';
        ctx.fillText(isP2 ? meta.p2Keys.split(' / ')[0] : meta.p1Keys, bx + bw * 0.5, by + 27);

        if (!twoPlayer) {
          ctx.font = '800 8.5px system-ui, sans-serif';
          ctx.fillStyle = pressed ? '#090d16' : '#cbd5e1';
          ctx.fillText(meta.label, bx + bw * 0.5, by + 39);
        }
      }

      // Floating hit feedback pill above hit zone
      if (feedback && feedback.timer > 0) {
        const alpha = clamp(feedback.timer / 0.25, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        const fy = HIT_Y - 52 - (0.62 - feedback.timer) * 26;
        drawInkBadge(ctx, x + w * 0.5 - 64, fy - 12, 128, 24, '#0f172a', '#090d16', 2.4, 2, 999);
        ctx.fillStyle = feedback.color;
        ctx.font = '900 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(feedback.text, x + w * 0.5, fy + 0.5);
        ctx.restore();
      }
    }

    function drawHud(beatPulse) {
      // Top Pop-Art HUD strip
      // Left: P1 Score
      drawInkBadge(ctx, 14, 10, 168, 46, '#0f172a', '#090d16', 3, 3, 10);
      ctx.fillStyle = isMausi ? '#f472b6' : '#f59e0b';
      ctx.font = '900 10.5px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(isMausi ? 'P1 · ANNI' : 'P1 · TOBI', 26, 23);
      ctx.fillStyle = '#fde047';
      ctx.font = '900 20px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText(String(p1Score), 26, 42);

      // Right: Rival / P2 Score
      drawInkBadge(ctx, CW - 182, 10, 168, 46, '#0f172a', '#090d16', 3, 3, 10);
      ctx.fillStyle = twoPlayer ? '#22d3ee' : '#94a3b8';
      ctx.font = '900 10.5px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(twoPlayer ? 'P2 · PARTNER' : 'KI · BUNKER-RAVER', CW - 26, 23);
      ctx.fillStyle = '#67e8f9';
      ctx.font = '900 20px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText(String(rivalScore), CW - 26, 42);

      // Center: Bunker-Vibe Meter (0-100%) + Timer + 140-BPM pulse ring
      drawInkBadge(ctx, 198, 10, 424, 46, '#0f172a', '#090d16', 3, 3, 10);

      // 140-BPM Pulse Ring on left side of center card
      const ringX = 224;
      const ringY = 33;
      const rOuter = 13 + beatPulse * 5;
      ctx.strokeStyle = vibe >= WIN_VIBE ? '#34d399' : '#ec4899';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ringX, ringY, rOuter, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(ringX, ringY, 6 + beatPulse * 2, 0, Math.PI * 2);
      ctx.fill();

      // Vibe Bar
      const bx = 248;
      const by = 28;
      const bw = 278;
      const bh = 18;
      ctx.fillStyle = '#f8fafc';
      ctx.font = '900 10.5px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`BUNKER-VIBE: ${Math.round(vibe)}%`, bx, 19.5);
      ctx.textAlign = 'right';
      ctx.fillStyle = vibe >= WIN_VIBE ? '#34d399' : '#fbbf24';
      ctx.fillText(vibe >= WIN_VIBE ? 'ZIEL ERREICHT!' : `Ziel ≥ ${WIN_VIBE}%`, bx + bw, 19.5);

      ctx.fillStyle = '#1e293b';
      roundRectPath(ctx, bx, by, bw, bh, 9);
      ctx.fill();
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      const fillW = Math.max(0, (clamp(vibe, 0, 100) / 100) * (bw - 4));
      if (fillW > 2) {
        const vg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
        vg.addColorStop(0, '#ec4899');
        vg.addColorStop(0.5, '#a855f7');
        vg.addColorStop(0.75, '#22d3ee');
        vg.addColorStop(1, '#34d399');
        ctx.fillStyle = vg;
        roundRectPath(ctx, bx + 2, by + 2, fillW, bh - 4, 7);
        ctx.fill();
      }
      // 65% threshold tick marker
      const winX = bx + (WIN_VIBE / 100) * bw;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(winX, by - 2);
      ctx.lineTo(winX, by + bh + 2);
      ctx.stroke();

      // Timer display on right of center card
      ctx.fillStyle = timeLeft <= 5 ? '#f87171' : '#f8fafc';
      ctx.font = '900 18px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${timeLeft.toFixed(1)}s`, 608, 34);

      // Combo badge when combo >= 2
      if (combo >= 2) {
        const mult = 1 + Math.min(1.5, Math.floor(combo / 5) * 0.25);
        const cbX = twoPlayer ? 178 : 134;
        const cbY = twoPlayer ? 118 : 152;
        drawInkBadge(ctx, cbX, cbY, 92, 26, '#facc15', '#090d16', 2.4, 2, 999);
        ctx.fillStyle = '#090d16';
        ctx.font = '900 11.5px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${combo}× · x${mult.toFixed(2).replace('.00', '')}`, cbX + 46, cbY + 13.5);
      }

      // 2P center divider pill
      if (twoPlayer) {
        const r = 13 + beatPulse * 3;
        drawInkBadge(ctx, CW * 0.5 - 14, 270, 28, 28, '#ec4899', '#090d16', 2.2, 2, 999);
        ctx.fillStyle = '#090d16';
        ctx.font = '900 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('VS', CW * 0.5, 284.5);

        ctx.strokeStyle = 'rgba(34,211,238,0.5)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(CW * 0.5, 284, r + 4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    function drawParticles() {
      for (const p of particles) {
        const alpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    function updateSimulation(dt) {
      visualTime += dt;
      bassKick = Math.max(0, bassKick - dt * 3.1);
      strobeFlash = Math.max(0, strobeFlash - dt * 1.6);
      p1DanceTimer = Math.max(0, p1DanceTimer - dt);
      p2DanceTimer = Math.max(0, p2DanceTimer - dt);
      for (let i = 0; i < 4; i++) {
        laneFlashP1[i] = Math.max(0, laneFlashP1[i] - dt * 4.5);
        laneFlashP2[i] = Math.max(0, laneFlashP2[i] - dt * 4.5);
      }
      if (p1Feedback) {
        p1Feedback.timer -= dt;
        if (p1Feedback.timer <= 0) p1Feedback = null;
      }
      if (p2Feedback) {
        p2Feedback.timer -= dt;
        if (p2Feedback.timer <= 0) p2Feedback = null;
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      if (readyWaiting || finished || keyModalEl) return;

      elapsed += dt;
      timeLeft = Math.max(0, DURATION - elapsed);

      // Miss detection for P1
      for (let i = 0; i < p1Notes.length; i++) {
        const n = p1Notes[i];
        if (!n.hit && !n.missed) {
          const ny = HIT_Y - (n.time - elapsed) * NOTE_SPEED;
          if (ny > HIT_Y + hitWindowPx + 14) {
            n.missed = true;
            combo = 0;
            vibe = clamp(vibe - 2.0, 0, 100);
            p1Feedback = { text: 'DANEBEN', color: '#f87171', timer: 0.45 };
          }
        }
      }

      // Rival AI or P2 miss detection
      if (!twoPlayer) {
        for (let i = 0; i < p1Notes.length; i++) {
          const n = p1Notes[i];
          if (aiEvaluated.has(n.id)) continue;
          if (elapsed >= n.time + 0.04) {
            aiEvaluated.add(n.id);
            const roll = ((n.id * 37 + 13) % 100) / 100;
            if (roll < 0.68) {
              const pts = roll < 0.34 ? 120 : 80;
              rivalScore += pts;
              p2DanceMove = n.lane + 1;
              p2DanceTimer = 0.32;
            }
          }
        }
      } else {
        for (let i = 0; i < p2Notes.length; i++) {
          const n = p2Notes[i];
          if (!n.hit && !n.missed) {
            const ny = HIT_Y - (n.time - elapsed) * NOTE_SPEED;
            if (ny > HIT_Y + hitWindowPx + 14) {
              n.missed = true;
              p2Combo = 0;
              p2Feedback = { text: 'DANEBEN', color: '#f87171', timer: 0.45 };
            }
          }
        }
      }

      if (timeLeft <= 0) {
        finish();
      }
    }

    function renderFrame() {
      const beatPhase = (visualTime % BEAT_SEC) / BEAT_SEC;
      const beatPulse = Math.max(0, 1 - beatPhase * 2.2) * 0.75 + bassKick * 0.45;

      ctx.clearRect(0, 0, CW, CH);
      drawBunkerBackground(beatPulse);

      const geo = getTrackGeometry();

      // Characters framed cleanly on left & right of the track(s)
      if (!twoPlayer) {
        if (isMausi) drawAnni(176, 428, 0.96, beatPulse, p1DanceMove, p1DanceTimer);
        else drawTobi(176, 428, 0.96, beatPulse, p1DanceMove, p1DanceTimer);
        drawRivalOrP2(644, 428, 0.94, beatPulse, p2DanceMove, p2DanceTimer, false);
      } else {
        if (isMausi) drawAnni(112, 426, 0.76, beatPulse, p1DanceMove, p1DanceTimer);
        else drawTobi(112, 426, 0.76, beatPulse, p1DanceMove, p1DanceTimer);
        drawRivalOrP2(708, 426, 0.76, beatPulse, p2DanceMove, p2DanceTimer, true);
      }

      // Beat tracks
      drawTrack(
        geo.p1,
        p1Notes,
        laneFlashP1,
        twoPlayer ? 'P1: A / W / S / D · 1–4' : '140 BPM · A/W/S/D · 1–4 · SPACE',
        p1Feedback,
        beatPulse,
        false
      );
      if (twoPlayer && geo.p2) {
        drawTrack(
          geo.p2,
          p2Notes,
          laneFlashP2,
          'P2: ◀ / ▲ / ▼ / ▶ · J I K L',
          p2Feedback,
          beatPulse,
          true
        );
      }

      drawParticles();
      drawHud(beatPulse);

      if (strobeFlash > 0.01) {
        ctx.fillStyle = `rgba(255,255,255,${strobeFlash * 0.28})`;
        ctx.fillRect(0, 0, CW, CH);
      }
    }

    function loop(now) {
      if (cleanedUp || destroyed) return;
      const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000));
      lastT = now;
      updateSimulation(dt);
      renderFrame();
      rafId = requestAnimationFrame(loop);
    }

    function cleanup() {
      if (cleanedUp) return;
      cleanedUp = true;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      window.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('pointerdown', onCanvasPointerDown);
      modeBtn?.removeEventListener('click', onModeClick);
      keysBtn?.removeEventListener('click', onKeysClick);
      closeKeyModal();
      readyOverlay?.destroy();
      readyOverlay = null;
      resultOverlay?.destroy();
      resultOverlay = null;
      shell.destroy();
      if (typeof window !== 'undefined' && window.__PLF_LEHMANN_STATE__ === stateHook) {
        delete window.__PLF_LEHMANN_STATE__;
      }
    }

    renderFrame();
    rafId = requestAnimationFrame(loop);
    return cleanup;
  }

  return () => {
    destroyed = true;
    if (typeof closeBrief === 'function') closeBrief();
    if (typeof innerCleanup === 'function') innerCleanup();
  };
}
