// Project Love Fighter – Centered Pop-Art Result Modal Overlay
// Displays a crisp centered win/loss/negotiation card over a dimmed backdrop.
// Never auto-closes: waits cleanly for user click or keyboard Enter / Space / Escape.

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Mounts a centered Pop-Art result modal overlay inside `hostStageEl`.
 * @param {HTMLElement} hostStageEl
 * @param {object} [options]
 * @param {boolean} [options.won=true]
 * @param {string} [options.stampText='']
 * @param {string} [options.summaryHtml='']
 * @param {string} [options.exitBtnId='']
 * @param {string} [options.exitLabel='🚪 EXIT / Weiter [ENTER]']
 * @param {string} [options.accentColor='']
 * @param {Function|null} [options.onExit=null]
 * @returns {{ overlayEl: HTMLElement|null, exitBtn: HTMLButtonElement|null, destroy: () => void }}
 */
export function showCenteredResultOverlay(
  hostStageEl,
  {
    won = true,
    stampText = '',
    summaryHtml = '',
    exitBtnId = '',
    exitLabel = '🚪 EXIT / Weiter [ENTER]',
    accentColor = '',
    onExit = null,
  } = {}
) {
  if (!hostStageEl || typeof document === 'undefined') {
    return { overlayEl: null, exitBtn: null, destroy: () => {} };
  }

  // Remove any existing centered result overlays inside the same host stage
  hostStageEl.querySelectorAll('.plf-centered-result-overlay').forEach((el) => el.remove());

  // Ensure the host stage forms a positioning context
  try {
    const computed = window.getComputedStyle(hostStageEl);
    if (computed && computed.position === 'static') {
      hostStageEl.style.position = 'relative';
    }
  } catch {
    if (!hostStageEl.style.position || hostStageEl.style.position === 'static') {
      hostStageEl.style.position = 'relative';
    }
  }

  const accent = accentColor || (won ? '#10b981' : '#ef4444');
  const resolvedStamp = stampText || (won ? 'SIEG!' : 'NIEDERLAGE');
  const idAttr = exitBtnId ? ` id="${escapeHtml(exitBtnId)}"` : '';
  const btnToneClass = won ? 'btn-emerald' : 'btn-amber';

  const overlayEl = document.createElement('div');
  overlayEl.className = 'plf-centered-result-overlay';
  overlayEl.setAttribute('role', 'dialog');
  overlayEl.setAttribute('aria-modal', 'true');
  overlayEl.setAttribute('aria-label', resolvedStamp);
  overlayEl.style.cssText = [
    'position: absolute',
    'inset: 0',
    'z-index: 65',
    'display: flex',
    'align-items: center',
    'justify-content: center',
    'background: rgba(6, 10, 18, 0.78)',
    'backdrop-filter: blur(3px)',
    'padding: 18px',
    'box-sizing: border-box',
  ].join(';');

  const stampBg = accentColor && !won ? accentColor : won ? '#10b981' : '#ef4444';
  const stampFg = accentColor && !won ? '#090d16' : won ? '#022c22' : '#ffffff';

  overlayEl.innerHTML = `
    <div class="plf-centered-result-card ${won ? 'is-win' : 'is-loss'}" style="max-width:520px; width:min(92%, 520px); border-radius:16px; border:3.5px solid ${escapeHtml(accent)}; box-shadow:0 8px 0 #090d16, 0 20px 45px rgba(0,0,0,0.68); background:linear-gradient(180deg, #172236 0%, #0f172a 100%); padding:22px 26px; text-align:center; display:flex; flex-direction:column; align-items:center; gap:14px; box-sizing:border-box;">
      <span class="comic-stamp ${won ? 'comic-stamp-win' : 'comic-stamp-loss'}" style="background:${escapeHtml(stampBg)}; color:${escapeHtml(stampFg)};">${escapeHtml(resolvedStamp)}</span>
      <div class="plf-centered-result-summary" style="font-size:15.5px; font-weight:800; color:#f8fafc; line-height:1.42; max-width:100%; word-break:break-word;">${summaryHtml}</div>
      <button type="button"${idAttr} data-plf-finish-exit="1" class="btn ${btnToneClass} kb-focus" style="padding:11px 26px; font-size:15.5px; font-weight:900; min-width:210px;">${escapeHtml(exitLabel)}</button>
    </div>
  `;

  hostStageEl.appendChild(overlayEl);

  const exitBtn = overlayEl.querySelector('[data-plf-finish-exit="1"]');
  const handleExitClick = () => {
    if (typeof onExit === 'function') {
      onExit();
    }
  };
  if (exitBtn) {
    exitBtn.addEventListener('click', handleExitClick, { once: true });
    try {
      exitBtn.focus({ preventScroll: true });
    } catch {
      try { exitBtn.focus(); } catch {}
    }
  }

  let destroyed = false;
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    if (exitBtn) {
      exitBtn.removeEventListener('click', handleExitClick);
    }
    overlayEl.remove();
  }

  return { overlayEl, exitBtn, destroy };
}
