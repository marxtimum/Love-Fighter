// Project Love Fighter v4.0 — Universal 3-Second Pop-Art Minigame Countdown Overlay
// Renders directly over the visible, unblurred live minigame screen (Frame 0 paused)
// and counts down 3 -> 2 -> 1 -> LOS! before gameplay timers/enemies start.
// Includes `window.__PLAYWRIGHT_FAST_COUNTDOWN__` automated test bypass & deduplication guard.

const COUNTDOWN_DEDUPE_WINDOW_MS = 1800;
const BRIEFING_HANDSHAKE_WINDOW_MS = 1800;

export function wasCountdownRecentlyCompleted(windowMs = COUNTDOWN_DEDUPE_WINDOW_MS) {
  if (typeof window === 'undefined') return false;
  const ts = Number(window.__PLF_LAST_COUNTDOWN_DONE_AT__ || 0);
  if (!ts) return false;
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return now - ts >= 0 && now - ts < windowMs;
}

export function markCountdownCompleted() {
  if (typeof window === 'undefined') return;
  window.__PLF_LAST_COUNTDOWN_DONE_AT__ =
    typeof performance !== 'undefined' ? performance.now() : Date.now();
}

export function isMinigameCountdownActive() {
  if (typeof window === 'undefined') return false;
  return Number(window.__PLF_ACTIVE_COUNTDOWNS__ || 0) > 0;
}

export function markBriefingAccepted() {
  if (typeof window === 'undefined') return;
  window.__PLF_LAST_BRIEFING_ACCEPTED_AT__ =
    typeof performance !== 'undefined' ? performance.now() : Date.now();
}

export function clearBriefingAccepted() {
  if (typeof window === 'undefined') return;
  window.__PLF_LAST_BRIEFING_ACCEPTED_AT__ = 0;
}

export function consumeBriefingAccepted(windowMs = BRIEFING_HANDSHAKE_WINDOW_MS) {
  if (typeof window === 'undefined') return false;
  const ts = Number(window.__PLF_LAST_BRIEFING_ACCEPTED_AT__ || 0);
  if (!ts) return false;
  window.__PLF_LAST_BRIEFING_ACCEPTED_AT__ = 0;
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return now - ts >= 0 && now - ts < windowMs;
}

function adjustActiveCountdowns(delta) {
  if (typeof window === 'undefined') return;
  const next = Math.max(0, Number(window.__PLF_ACTIVE_COUNTDOWNS__ || 0) + delta);
  window.__PLF_ACTIVE_COUNTDOWNS__ = next;
}

function playCountdownTick(stepNumber) {
  if (typeof window === 'undefined') return;
  try {
    const snd = window.__PLF_SOUND__;
    if (snd && typeof snd.tone === 'function') {
      if (stepNumber === 0) {
        snd.tone(880, 0.14, 'triangle', 0.11, 1175);
      } else {
        const idx = Math.max(0, 3 - stepNumber);
        snd.tone(460 + idx * 75, 0.065, 'triangle', 0.08, 540 + idx * 75);
      }
    }
  } catch {
    // Ignore audio errors
  }
}

/**
 * Runs a crystal-clear Neo-Retro Pop-Art 3-second countdown overlay inside `hostEl`
 * directly over the live rendered minigame screen, then invokes `onComplete`.
 * Keeps `Escape` pass-through active so players can still abort (`[ESC]`), while absorbing gameplay keys.
 *
 * @param {HTMLElement} hostEl
 * @param {Function} onComplete
 * @param {object} [options]
 * @param {string} [options.title='']
 * @param {string} [options.accentColor='#facc15']
 * @param {boolean} [options.skipIfRecent=true]
 * @param {number} [options.seconds=3]
 * @returns {{ cancel: () => void, isRunning: () => boolean }}
 */
export function runMinigameCountdown(
  hostEl,
  onComplete,
  { title = '', accentColor = '#facc15', skipIfRecent = true, seconds = 3 } = {}
) {
  const cb = typeof onComplete === 'function' ? onComplete : () => {};

  if (!hostEl || typeof document === 'undefined') {
    markCountdownCompleted();
    cb();
    return { cancel: () => {}, isRunning: () => false };
  }

  if (skipIfRecent && wasCountdownRecentlyCompleted()) {
    cb();
    return { cancel: () => {}, isRunning: () => false };
  }

  // Ensure relative positioning on host container
  try {
    const inlinePos = hostEl.style?.position || '';
    const computedPos =
      typeof window !== 'undefined' && typeof window.getComputedStyle === 'function'
        ? window.getComputedStyle(hostEl).position
        : '';
    if ((!inlinePos || inlinePos === 'static') && (!computedPos || computedPos === 'static')) {
      hostEl.style.position = 'relative';
    }
  } catch {
    if (hostEl.style && (!hostEl.style.position || hostEl.style.position === 'static')) {
      hostEl.style.position = 'relative';
    }
  }

  // Remove any stale countdown overlay on the same host
  try {
    hostEl.querySelectorAll?.('[data-plf-countdown-overlay="1"]').forEach((el) => el.remove());
  } catch {
    // Ignore
  }

  const totalSteps = Math.max(1, Math.round(Number(seconds) || 3));
  const isFastTest =
    typeof window !== 'undefined' && Boolean(window.__PLAYWRIGHT_FAST_COUNTDOWN__);
  const stepMs = isFastTest ? 12 : 1000;
  const goHoldMs = isFastTest ? 10 : 260;

  let active = true;
  let countedActive = true;
  let timerId = null;
  let step = totalSteps;

  adjustActiveCountdowns(1);

  const safeTitle = String(title || '').replace(/\s*\([^)]*\)/g, '').trim();

  const overlayEl = document.createElement('div');
  overlayEl.id = 'plf-minigame-countdown';
  overlayEl.setAttribute('data-plf-countdown-overlay', '1');
  overlayEl.setAttribute('data-plf-countdown-step', String(step));
  overlayEl.setAttribute('role', 'timer');
  overlayEl.setAttribute('aria-live', 'assertive');
  overlayEl.setAttribute('aria-label', safeTitle ? `${safeTitle} startet in ${step}` : `Startet in ${step}`);
  // Unblurred, ultra-clear overlay positioned at upper-center so 100% of the live game screen is visible!
  overlayEl.style.cssText = [
    'position: absolute',
    'inset: 0',
    'z-index: 55',
    'display: flex',
    'flex-direction: column',
    'align-items: center',
    'justify-content: flex-start',
    'padding-top: clamp(14px, 5.5%, 36px)',
    'gap: 8px',
    'box-sizing: border-box',
    'background: rgba(9, 13, 22, 0.06)',
    'backdrop-filter: none',
    '-webkit-backdrop-filter: none',
    'pointer-events: auto',
    'user-select: none',
  ].join(';');

  overlayEl.innerHTML = `
    ${
      safeTitle
        ? `<div style="padding:3px 13px; border-radius:999px; background:rgba(15,23,42,0.88); border:2.5px solid #090d16; box-shadow:3px 3px 0 #090d16; color:#f8fafc; font-size:12.5px; font-weight:900; letter-spacing:0.03em; max-width:90%; text-align:center;">${safeTitle
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')}</div>`
        : ''
    }
    <div data-plf-countdown-badge="1" data-countdown-number="1" style="min-width:96px; min-height:96px; padding:10px 20px; border-radius:999px; background:radial-gradient(circle at 32% 28%, #fef08a 0%, ${accentColor} 58%, #ea580c 100%); border:4px solid #090d16; box-shadow:5px 5px 0 #090d16, 0 0 24px rgba(250, 204, 21, 0.42); display:flex; align-items:center; justify-content:center; color:#090d16; font-size:50px; font-weight:900; line-height:1; text-shadow:2px 2px 0 rgba(255,255,255,0.65); transform:scale(1); transition:transform 140ms cubic-bezier(0.2, 0.9, 0.3, 1.2);">${step}</div>
    <div data-plf-countdown-sub="1" style="padding:3px 11px; border-radius:8px; background:rgba(9,13,22,0.84); border:2px solid #090d16; box-shadow:2px 2px 0 #090d16; color:#fde047; font-size:11.5px; font-weight:900; letter-spacing:0.06em; text-transform:uppercase;">SPIELFELD PRÜFEN · GLEICH GEHT'S LOS!</div>
  `;

  const badgeEl = overlayEl.querySelector('[data-plf-countdown-badge="1"]');
  const subEl = overlayEl.querySelector('[data-plf-countdown-sub="1"]');

  function blockPrematureKey(e) {
    if (!active) return;
    if (e.key === 'Escape') return; // Keep ESC abort responsive at all times!
    e.preventDefault();
    e.stopPropagation();
  }

  function blockPointer(e) {
    if (!active) return;
    e.stopPropagation();
  }

  function cleanup() {
    if (!active) return;
    active = false;
    if (countedActive) {
      countedActive = false;
      adjustActiveCountdowns(-1);
    }
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', blockPrematureKey, true);
    }
    overlayEl.removeEventListener('pointerdown', blockPointer);
    overlayEl.removeEventListener('click', blockPointer);
    try {
      overlayEl.remove();
    } catch {
      // Ignore
    }
  }

  function tick() {
    if (!active) return;
    // If hostEl was detached from document (e.g. player hit ESC to abort), stop cleanly!
    if (typeof document !== 'undefined' && document.body && !document.body.contains(overlayEl)) {
      cleanup();
      return;
    }

    if (step > 1) {
      step -= 1;
      overlayEl.setAttribute('data-plf-countdown-step', String(step));
      overlayEl.setAttribute(
        'aria-label',
        safeTitle ? `${safeTitle} startet in ${step}` : `Startet in ${step}`
      );
      if (badgeEl) {
        badgeEl.textContent = String(step);
        badgeEl.style.transform = 'scale(1.14)';
        setTimeout(() => {
          if (active && badgeEl) badgeEl.style.transform = 'scale(1)';
        }, Math.min(90, stepMs * 0.5));
      }
      playCountdownTick(step);
      timerId = setTimeout(tick, stepMs);
      return;
    }

    if (step === 1) {
      step = 0;
      overlayEl.setAttribute('data-plf-countdown-step', 'LOS');
      overlayEl.setAttribute('aria-label', 'Los!');
      if (badgeEl) {
        badgeEl.textContent = 'LOS!';
        badgeEl.style.fontSize = '34px';
        badgeEl.style.background = 'linear-gradient(180deg, #6ee7b7 0%, #10b981 100%)';
        badgeEl.style.transform = 'scale(1.16)';
      }
      if (subEl) {
        subEl.textContent = 'VIEL ERFOLG!';
        subEl.style.color = '#34d399';
      }
      playCountdownTick(0);
      timerId = setTimeout(() => {
        if (!active) return;
        markCountdownCompleted();
        cleanup();
        cb();
      }, goHoldMs);
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', blockPrematureKey, true);
  }
  overlayEl.addEventListener('pointerdown', blockPointer);
  overlayEl.addEventListener('click', blockPointer);
  hostEl.appendChild(overlayEl);
  playCountdownTick(step);
  timerId = setTimeout(tick, stepMs);

  return {
    cancel: () => cleanup(),
    isRunning: () => active,
  };
}
