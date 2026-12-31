// Project Love Fighter V2 – Reusable Neo-Retro Pop-Art Comic Stage Shell (V2-M1)
// Provides a unified halftone header, ink-outlined stage frame, badge strip, and finish/EXIT bar.
// Intentionally excludes onomatopoeia bursts and edge speech bubbles for clean gameplay readability.

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderBadgeHtml(badge) {
  if (badge == null) return '';
  if (typeof badge === 'string') {
    return `<span class="plf-badge-pill">${escapeHtml(badge)}</span>`;
  }
  const tone = badge.tone ? ` plf-badge-tone-${escapeHtml(badge.tone)}` : '';
  const label = badge.label ?? badge.text ?? '';
  const icon = badge.icon ? `<span class="plf-badge-icon">${escapeHtml(badge.icon)}</span>` : '';
  return `<span class="plf-badge-pill${tone}">${icon}${escapeHtml(label)}</span>`;
}

/**
 * Mounts a Neo-Retro Pop-Art stage shell into `container`.
 * @param {HTMLElement} container
 * @param {object} [options]
 * @param {string} [options.title='']
 * @param {string} [options.subtitle='']
 * @param {string} [options.portraitUrl='']
 * @param {Array<string|{label?:string,text?:string,icon?:string,tone?:string}>} [options.badges=[]]
 * @param {string} [options.controlsHint='']
 * @param {string} [options.accent='#f59e0b']
 * @param {Function|null} [options.onAbort=null]
 * @param {boolean} [options.hasHostAbort=false]
 */
export function mountComicStageShell(
  container,
  {
    title = '',
    subtitle = '',
    portraitUrl = '',
    badges = [],
    controlsHint = '',
    accent = '#f59e0b',
    onAbort = null,
    hasHostAbort = false,
  } = {}
) {
  if (!container || typeof document === 'undefined') {
    throw new Error('mountComicStageShell requires a valid DOM container element.');
  }

  let destroyed = false;
  let resultShown = false;
  let exitTriggered = false;
  let activeOnExit = null;

  const rootEl = document.createElement('section');
  rootEl.className = 'comic-shell comic-ink-card';
  rootEl.style.setProperty('--comic-accent', accent || '#f59e0b');

  const headerEl = document.createElement('header');
  headerEl.className = 'comic-halftone-header comic-shell-header';

  const cleanTitle = String(title ?? '')
    .replace(/\s*\([^()]*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  const portraitHtml = portraitUrl
    ? `<div class="comic-shell-portrait"><img src="${escapeHtml(portraitUrl)}" alt="${escapeHtml(cleanTitle)}" /></div>`
    : '';

  const subtitleHtml = subtitle
    ? `<div class="comic-shell-subtitle">${escapeHtml(subtitle)}</div>`
    : '';

  const abortBtnHtml =
    typeof onAbort === 'function' && !hasHostAbort
      ? `<button type="button" class="comic-shell-abort-btn" data-plf-abort="1">✕ Abbrechen [ESC]</button>`
      : '';

  headerEl.innerHTML = `
    <div class="comic-shell-header-left">
      ${portraitHtml}
      <div class="comic-shell-title-wrap">
        <h3 class="comic-shell-title">${escapeHtml(cleanTitle)}</h3>
        ${subtitleHtml}
      </div>
    </div>
    <div class="comic-shell-header-right">
      <div class="comic-shell-badges"></div>
      ${abortBtnHtml}
    </div>
  `;

  const badgesEl = headerEl.querySelector('.comic-shell-badges');

  const bodyEl = document.createElement('div');
  bodyEl.className = 'comic-shell-body';

  const stageEl = document.createElement('div');
  stageEl.className = 'comic-shell-stage';

  const hintEl = controlsHint
    ? document.createElement('div')
    : null;
  if (hintEl) {
    hintEl.className = 'comic-shell-hint';
    hintEl.textContent = controlsHint;
  }

  const endBarEl = document.createElement('div');
  endBarEl.className = 'comic-shell-endbar';
  endBarEl.setAttribute('role', 'dialog');
  endBarEl.setAttribute('aria-modal', 'true');
  endBarEl.hidden = true;

  bodyEl.appendChild(stageEl);
  if (hintEl) bodyEl.appendChild(hintEl);

  rootEl.appendChild(headerEl);
  rootEl.appendChild(bodyEl);
  rootEl.appendChild(endBarEl);
  for (const child of Array.from(container.children)) {
    if (!child.classList?.contains('minigame-abort-bar')) {
      child.remove();
    }
  }
  container.appendChild(rootEl);

  function setBadges(nextBadges = []) {
    if (destroyed || !badgesEl) return;
    const list = Array.isArray(nextBadges) ? nextBadges : [];
    badgesEl.innerHTML = list.map(renderBadgeHtml).join('');
  }

  setBadges(badges);

  function triggerExit() {
    if (destroyed || exitTriggered) return;
    exitTriggered = true;
    const cb = activeOnExit;
    activeOnExit = null;
    if (typeof cb === 'function') {
      cb();
    }
  }

  function onFinishKeyDown(e) {
    if (destroyed || !resultShown || exitTriggered) return;
    const tgt = e.target;
    if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA' || tgt.isContentEditable)) {
      return;
    }
    const key = e.key;
    if (key === 'Enter' || key === ' ' || key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      triggerExit();
    }
  }

  function onAbortClick(e) {
    e.preventDefault();
    if (destroyed || typeof onAbort !== 'function') return;
    onAbort();
  }

  const abortBtn = headerEl.querySelector('[data-plf-abort="1"]');
  if (abortBtn) {
    abortBtn.addEventListener('click', onAbortClick);
  }

  function showResult({
    won = true,
    stampText = '',
    summary = '',
    details = '',
    exitLabel = '🚪 EXIT / Weiter [ENTER]',
    onExit = null,
  } = {}) {
    if (destroyed) return;
    resultShown = true;
    exitTriggered = false;
    activeOnExit = typeof onExit === 'function' ? onExit : null;

    const resolvedStamp = stampText || (won ? 'SIEG!' : 'VERLOREN');
    const stampClass = won ? 'comic-stamp comic-stamp-win' : 'comic-stamp comic-stamp-loss';

    endBarEl.hidden = false;
    endBarEl.setAttribute('aria-label', resolvedStamp);
    endBarEl.innerHTML = `
      <div class="comic-shell-result ${won ? 'is-win' : 'is-loss'}">
        <div class="comic-shell-result-info">
          <span class="${stampClass}">${escapeHtml(resolvedStamp)}</span>
          <div class="comic-shell-result-text">
            ${summary ? `<div class="comic-shell-result-summary">${escapeHtml(summary)}</div>` : ''}
            ${details ? `<div class="comic-shell-result-details">${escapeHtml(details)}</div>` : ''}
          </div>
        </div>
        <button type="button" class="comic-shell-exit-btn" data-plf-finish-exit="1">${escapeHtml(exitLabel)}</button>
      </div>
    `;

    const exitBtn = endBarEl.querySelector('[data-plf-finish-exit="1"]');
    if (exitBtn) {
      exitBtn.addEventListener('click', triggerExit, { once: true });
      try {
        exitBtn.focus({ preventScroll: true });
      } catch {
        // Ignore focus errors in detached environments
      }
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', onFinishKeyDown, true);
    }
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    resultShown = false;
    activeOnExit = null;
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', onFinishKeyDown, true);
    }
    if (abortBtn) {
      abortBtn.removeEventListener('click', onAbortClick);
    }
    rootEl.remove();
  }

  return {
    rootEl,
    headerEl,
    bodyEl,
    stageEl,
    endBarEl,
    setBadges,
    showResult,
    destroy,
  };
}
