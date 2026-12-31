// Project Love Fighter v4.0 — Universal 5-Second Pop-Art Minigame Countdown Overlay
// Counts down 5 -> 4 -> 3 -> 2 -> 1 -> LOS! before gameplay starts so the player can prepare.
// Includes `window.__PLAYWRIGHT_FAST_COUNTDOWN__` automated test bypass & deduplication guard.

const COUNTDOWN_DEDUPE_WINDOW_MS = 1800;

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

function playCountdownTick(stepNumber) {
  if (typeof window === 'undefined') return;
  try {
    const snd = window.__PLF_SOUND__;
    if (snd && typeof snd.tone === 'function') {
      if (stepNumber === 0) {
        snd.tone(880, 0.14, 'triangle', 0.11, 1175);
      } else {
        snd.tone(440 + (5 - stepNumber) * 45, 0.065, 'triangle', 0.08, 520 + (5 - stepNumber) * 45);
      }
    }
  } catch {
    // Ignore audio errors
  }
}

/**
 * Runs a bold Neo-Retro Pop-Art 5-second countdown overlay inside `hostEl`, then invokes `onComplete`.
 * Keeps `Escape` pass-through active so players can still abort (`[ESC]`), while absorbing gameplay keys.
 *
 * @param {HTMLElement} hostEl
 * @param {Function} onComplete
 * @param {object} [options]
 * @param {string} [options.title='']
 * @param {string} [options.accentColor='#facc15']
 * @param {boolean} [options.skipIfRecent=true]
 * @returns {{ cancel: () => void, isRunning: () => boolean }}
 */
export function runMinigameCountdown(
  hostEl,
  onComplete,
  { title = '', accentColor = '#facc15', skipIfRecent = true } = {}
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

  const isFastTest =
    typeof window !== 'undefined' && Boolean(window.__PLAYWRIGHT_FAST_COUNTDOWN__);
  const stepMs = isFastTest ? 12 : 1000;
  const goHoldMs = isFastTest ? 10 : 280;

  let active = true;
  let timerId = null;
  let step = 5;

  const overlayEl = document.createElement('div');
  overlayEl.id = 'plf-minigame-countdown';
  overlayEl.setAttribute('data-plf-countdown-overlay', '1');
  overlayEl.setAttribute('data-plf-countdown-step', '5');
  overlayEl.style.cssText = [
    'position: absolute',
    'inset: 0',
    'z-index: 55',
    'display: flex',
    'flex-direction: column',
    'align-items: center',
    'justify-content: center',
    'gap: 10px',
    'background: rgba(9, 13, 22, 0.44)',
    'backdrop-filter: blur(1.5px)',
    '-webkit-backdrop-filter: blur(1.5px)',
    'pointer-events: auto',
    'user-select: none',
  ].join(';');

  const safeTitle = String(title || '').replace(/\s*\([^)]*\)/g, '').trim();

  overlayEl.innerHTML = `
    ${
      safeTitle
        ? `<div style="padding:4px 14px; border-radius:999px; background:rgba(15,23,42,0.92); border:2.5px solid #090d16; box-shadow:3px 3px 0 #090d16; color:#f8fafc; font-size:13px; font-weight:900; letter-spacing:0.03em; max-width:90%; text-align:center;">${safeTitle
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')}</div>`
        : ''
    }
    <div data-plf-countdown-badge="1" data-countdown-number="1" style="min-width:132px; min-height:132px; padding:12px 24px; border-radius:999px; background:radial-gradient(circle at 32% 28%, #fef08a 0%, ${accentColor} 58%, #ea580c 100%); border:4px solid #090d16; box-shadow:6px 6px 0 #090d16, 0 0 28px rgba(250, 204, 21, 0.45); display:flex; align-items:center; justify-content:center; color:#090d16; font-size:64px; font-weight:900; line-height:1; text-shadow:2px 2px 0 rgba(255,255,255,0.65); transform:scale(1); transition:transform 140ms cubic-bezier(0.2, 0.9, 0.3, 1.2);">5</div>
    <div data-plf-countdown-sub="1" style="padding:4px 12px; border-radius:8px; background:rgba(9,13,22,0.88); border:2px solid #090d16; color:#fde047; font-size:12.5px; font-weight:900; letter-spacing:0.06em; text-transform:uppercase;">MACH DICH BEREIT!</div>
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
      if (badgeEl) {
        badgeEl.textContent = 'LOS!';
        badgeEl.style.fontSize = '44px';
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
  playCountdownTick(5);
  timerId = setTimeout(tick, stepMs);

  return {
    cancel: () => cleanup(),
    isRunning: () => active,
  };
}
