// Project Love Fighter v4.0 – Reusable Crystal-Clear Pop-Art Ready Overlay + 3s Countdown
// Shows the live rendered minigame screen clearly underneath, and counts down 3 -> 2 -> 1 -> LOS!
// over the unobstructed game screen before gameplay starts (with __PLAYWRIGHT_FAST_COUNTDOWN__ bypass).

import {
  consumeBriefingAccepted,
  runMinigameCountdown,
  wasCountdownRecentlyCompleted,
} from './countdownOverlay.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripTitleParens(str) {
  return String(str ?? '')
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function stripEnergyMentions(str) {
  return String(str ?? '')
    .replace(/\s*[·•|+-]*\s*\d+\s*%\s*(?:En\.|Energie)/gi, '')
    .replace(/\s*[·•|+-]*\s*[+-]?\d+\s*(?:⚡\s*)?(?:En\.|Energie)/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function sanitizeColor(value, fallback = '#facc15') {
  const s = String(value ?? '').trim();
  if (!s) return fallback;
  if (/^(#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)|hsla?\([^)]+\)|[a-zA-Z]{3,24})$/.test(s)) {
    return s;
  }
  return fallback;
}

/**
 * Mounts a crisp Neo-Retro Pop-Art ready overlay inside `hostEl`.
 * Keeps the live game canvas/board clearly visible (unblurred) beneath the card.
 * If the player just confirmed a `We` briefing screen, skips the redundant second
 * Start card and immediately runs the 3-second countdown directly on the visible game screen!
 */
export function mountReadyOverlay(
  hostEl,
  {
    title = '',
    badge = '',
    playerColor = '#facc15',
    playerLabel = '',
    controls = [],
    rewardText = '',
    accentColor = '#fbbf24',
    onStart = null,
  } = {}
) {
  if (!hostEl || typeof document === 'undefined') {
    return {
      isWaiting: () => false,
      dismiss: () => {},
      destroy: () => {},
    };
  }

  if (wasCountdownRecentlyCompleted()) {
    if (typeof onStart === 'function') {
      onStart();
    }
    return {
      isWaiting: () => false,
      dismiss: () => {},
      destroy: () => {},
    };
  }

  try {
    const inlinePos = hostEl.style?.position || '';
    const computedPos =
      typeof window !== 'undefined' && typeof window.getComputedStyle === 'function'
        ? window.getComputedStyle(hostEl).position
        : '';
    if (!inlinePos || inlinePos === 'static') {
      if (!computedPos || computedPos === 'static') {
        hostEl.style.position = 'relative';
      }
    }
  } catch {
    if (hostEl.style && (!hostEl.style.position || hostEl.style.position === 'static')) {
      hostEl.style.position = 'relative';
    }
  }

  try {
    hostEl.querySelectorAll?.('[data-plf-ready-overlay="1"]').forEach((el) => el.remove());
  } catch {
    // Ignore
  }

  const cleanTitle = stripTitleParens(title);
  const cleanBadge = stripTitleParens(badge);
  const cleanReward = stripEnergyMentions(rewardText);
  const safePlayerColor = sanitizeColor(playerColor, '#facc15');
  const safeAccentColor = sanitizeColor(accentColor, '#fbbf24');
  const controlItems = Array.isArray(controls)
    ? controls.map((c) => String(c ?? '').trim()).filter(Boolean)
    : [];

  let waiting = true;
  let destroyed = false;
  let started = false;
  let countdownHandle = null;

  // If the player JUST clicked STARTEN [ENTER] on the `We` briefing dialog, immediately show
  // the newly mounted game screen and count down 3 -> 2 -> 1 -> LOS! while keeping `waiting = true`!
  if (consumeBriefingAccepted()) {
    started = true;
    const cb = typeof onStart === 'function' ? onStart : null;
    countdownHandle = runMinigameCountdown(
      hostEl,
      () => {
        countdownHandle = null;
        if (destroyed) return;
        destroyed = true;
        waiting = false;
        if (cb) cb();
      },
      { title: cleanTitle, accentColor: safeAccentColor }
    );
    return {
      isWaiting: () => waiting,
      dismiss: () => {},
      destroy: () => {
        if (destroyed) return;
        destroyed = true;
        waiting = false;
        if (countdownHandle) {
          countdownHandle.cancel();
          countdownHandle = null;
        }
      },
    };
  }

  const overlayEl = document.createElement('div');
  overlayEl.setAttribute('data-plf-ready-overlay', '1');
  overlayEl.setAttribute('role', 'region');
  overlayEl.setAttribute('aria-label', cleanTitle || 'Minispiel bereit');
  overlayEl.style.cssText = [
    'position: absolute',
    'inset: 0',
    'z-index: 40',
    'display: flex',
    'align-items: center',
    'justify-content: center',
    'padding: 14px',
    'box-sizing: border-box',
    'background: rgba(9, 13, 22, 0.20)',
    'backdrop-filter: none',
    '-webkit-backdrop-filter: none',
    'cursor: pointer',
    'pointer-events: auto',
  ].join(';');

  const headerRowHtml =
    cleanBadge || cleanTitle
      ? `
        <div style="display:flex; flex-direction:column; align-items:center; gap:5px; width:100%;">
          ${
            cleanBadge
              ? `<span style="display:inline-flex; align-items:center; padding:3px 10px; border-radius:999px; border:2px solid #090d16; box-shadow:2px 2px 0 #090d16; background:${safeAccentColor}; color:#090d16; font-size:11px; font-weight:900; letter-spacing:0.04em; text-transform:uppercase; line-height:1.15;">${escapeHtml(cleanBadge)}</span>`
              : ''
          }
          ${
            cleanTitle
              ? `<div style="font-size:18px; font-weight:900; color:#f8fafc; line-height:1.2; text-shadow:2px 2px 0 #090d16; letter-spacing:0.01em;">${escapeHtml(cleanTitle)}</div>`
              : ''
          }
        </div>
      `
      : '';

  const playerPillHtml = playerLabel
    ? `
      <div data-plf-ready-player="1" style="display:inline-flex; align-items:center; justify-content:center; gap:9px; padding:7px 14px; border-radius:999px; border:2.5px solid #090d16; box-shadow:3px 3px 0 #090d16; background:rgba(30, 41, 59, 0.94); color:#f8fafc; font-size:13.5px; font-weight:900; line-height:1.2; max-width:100%; box-sizing:border-box;">
        <span style="width:14px; height:14px; border-radius:999px; background:${safePlayerColor}; border:2px solid #090d16; box-shadow:0 0 11px ${safePlayerColor}, 0 0 4px ${safePlayerColor}; flex-shrink:0; display:inline-block;"></span>
        <span style="overflow-wrap:anywhere;">${escapeHtml(playerLabel)}</span>
      </div>
    `
    : '';

  const rewardPillHtml = cleanReward
    ? `
      <div data-plf-ready-reward="1" style="display:inline-flex; align-items:center; justify-content:center; gap:6px; padding:5px 12px; border-radius:10px; border:2px solid #090d16; box-shadow:2px 2px 0 #090d16; background:linear-gradient(90deg, rgba(16, 185, 129, 0.22), rgba(250, 204, 21, 0.22)); color:#fde047; font-size:12px; font-weight:800; line-height:1.25; max-width:100%; box-sizing:border-box;">
        <span style="color:#34d399; font-weight:900;">🏆</span>
        <span style="color:#ecfdf5;">${escapeHtml(cleanReward)}</span>
      </div>
    `
    : '';

  const controlsHtml =
    controlItems.length > 0
      ? `
        <div data-plf-ready-controls="1" style="display:flex; flex-wrap:wrap; align-items:center; justify-content:center; gap:6px; width:100%;">
          ${controlItems
            .map(
              (chip) =>
                `<span style="display:inline-flex; align-items:center; padding:3px 9px; border-radius:7px; border:1.5px solid #090d16; box-shadow:1.5px 1.5px 0 #090d16; background:rgba(2, 6, 23, 0.82); color:#cbd5e1; font-size:11.5px; font-weight:700; line-height:1.25;">${escapeHtml(chip)}</span>`
            )
            .join('')}
        </div>
      `
      : '';

  overlayEl.innerHTML = `
    <div data-plf-ready-card="1" style="max-width:440px; width:100%; border:3px solid #090d16; box-shadow:5px 5px 0 #090d16; border-radius:14px; background:rgba(15, 23, 42, 0.88); color:#f8fafc; padding:14px 18px; text-align:center; display:flex; flex-direction:column; align-items:center; gap:10px; box-sizing:border-box; cursor:default;">
      ${headerRowHtml}
      ${playerPillHtml}
      ${rewardPillHtml}
      ${controlsHtml}
      <button
        type="button"
        id="plf-ready-start-btn"
        data-plf-ready-start="1"
        class="btn btn-emerald kb-focus"
        style="margin-top:2px; padding:10px 24px; font-size:14.5px; font-weight:900; letter-spacing:0.03em; border:2.5px solid #090d16; box-shadow:3px 3px 0 #090d16; border-radius:10px; background:linear-gradient(180deg, #34d399 0%, #10b981 100%); color:#052e16; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:7px;"
      >▶ STARTEN [ENTER]</button>
    </div>
  `;

  const startBtn = overlayEl.querySelector('#plf-ready-start-btn');

  function detachCard() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', onKey, true);
    }
    if (startBtn) {
      startBtn.removeEventListener('click', onStartClick);
    }
    overlayEl.removeEventListener('click', onBackdropClick);
    overlayEl.removeEventListener('pointerdown', onPointerDown);
    try {
      overlayEl.remove();
    } catch {
      // Ignore if already detached
    }
  }

  function cleanup() {
    if (destroyed) return;
    destroyed = true;
    waiting = false;
    if (countdownHandle) {
      countdownHandle.cancel();
      countdownHandle = null;
    }
    detachCard();
  }

  function triggerStart() {
    if (started || destroyed) return;
    started = true;
    const cb = typeof onStart === 'function' ? onStart : null;
    detachCard();
    // Keep `waiting = true` during the 3-second countdown over the unobstructed live game screen!
    countdownHandle = runMinigameCountdown(
      hostEl,
      () => {
        countdownHandle = null;
        if (destroyed) return;
        destroyed = true;
        waiting = false;
        if (cb) cb();
      },
      { title: cleanTitle, accentColor: safeAccentColor }
    );
  }

  function onStartClick(e) {
    e.preventDefault();
    e.stopPropagation();
    triggerStart();
  }

  function onBackdropClick(e) {
    if (e.target === overlayEl) {
      e.preventDefault();
      e.stopPropagation();
      triggerStart();
    }
  }

  function onPointerDown(e) {
    e.stopPropagation();
  }

  function onKey(e) {
    if (!waiting || started || destroyed) return;
    if (e.repeat) return;
    if (typeof document !== 'undefined' && document.getElementById('plf-keybind-overlay')) {
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      triggerStart();
    }
  }

  if (startBtn) {
    startBtn.addEventListener('click', onStartClick);
  }
  overlayEl.addEventListener('click', onBackdropClick);
  overlayEl.addEventListener('pointerdown', onPointerDown);

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKey, true);
  }

  hostEl.appendChild(overlayEl);

  if (startBtn) {
    try {
      startBtn.focus({ preventScroll: true });
    } catch {
      // Ignore focus errors in detached environments
    }
  }

  return {
    isWaiting: () => waiting,
    dismiss: () => triggerStart(),
    destroy: () => cleanup(),
  };
}
