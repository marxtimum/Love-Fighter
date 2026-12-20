// Project Love Fighter v1.3 – Plug & Play Dual HTML5 Gamepad Controller Support

const KEY_CODE_MAP = {
  ArrowUp: 'ArrowUp',
  ArrowDown: 'ArrowDown',
  ArrowLeft: 'ArrowLeft',
  ArrowRight: 'ArrowRight',
  w: 'KeyW',
  a: 'KeyA',
  s: 'KeyS',
  d: 'KeyD',
  ' ': 'Space',
  Enter: 'Enter',
  Escape: 'Escape',
  f: 'KeyF',
  e: 'KeyE',
  c: 'KeyC',
  g: 'KeyG',
  k: 'KeyK',
  l: 'KeyL',
  m: 'KeyM',
  o: 'KeyO',
  ShiftLeft: 'ShiftLeft',
  ShiftRight: 'ShiftRight',
  Tab: 'Tab',
};

function dispatchSyntheticKey(type, key) {
  const code = KEY_CODE_MAP[key] || key;
  const ev = new KeyboardEvent(type, {
    key: key === 'ShiftLeft' || key === 'ShiftRight' ? 'Shift' : key,
    code,
    bubbles: true,
    cancelable: true,
  });
  window.dispatchEvent(ev);
}

export function initGamepadSupport() {
  if (typeof window === 'undefined' || !navigator.getGamepads) return null;

  const held = new Map(); // `${padIdx}:${key}` -> boolean
  const menuRepeatTimers = new Map();
  let badgeEl = null;
  let rafId = 0;
  let connectedCount = 0;

  function ensureBadge() {
    if (!badgeEl) {
      badgeEl = document.createElement('div');
      badgeEl.id = 'plf-gamepad-badge';
      badgeEl.style.cssText = [
        'position:fixed',
        'bottom:10px',
        'right:12px',
        'z-index:9999',
        'padding:4px 10px',
        'border-radius:999px',
        'border:2px solid #0f172a',
        'background:rgba(16,185,129,0.92)',
        'color:#022c22',
        'font:800 11.5px "Space Grotesk", sans-serif',
        'box-shadow:2px 2px 0 #0f172a',
        'pointer-events:none',
        'display:none',
      ].join(';');
      document.body.appendChild(badgeEl);
    }
    badgeEl.style.display = connectedCount > 0 ? 'inline-flex' : 'none';
    badgeEl.textContent = connectedCount === 1 ? '🎮 Controller aktiv' : `🎮 ${connectedCount} Controller aktiv`;
  }

  function isModalOpen() {
    return Boolean(document.querySelector('.modal-backdrop, .modal-card'));
  }

  function setKeyState(padIdx, key, down, now, allowRepeat = false) {
    const id = `${padIdx}:${key}`;
    const wasDown = held.get(id) || false;
    if (down && !wasDown) {
      held.set(id, true);
      menuRepeatTimers.set(id, now + 260);
      dispatchSyntheticKey('keydown', key);
    } else if (!down && wasDown) {
      held.set(id, false);
      menuRepeatTimers.delete(id);
      dispatchSyntheticKey('keyup', key);
    } else if (down && wasDown && allowRepeat) {
      const nextAt = menuRepeatTimers.get(id) || 0;
      if (now >= nextAt) {
        menuRepeatTimers.set(id, now + 175);
        dispatchSyntheticKey('keydown', key);
      }
    }
  }

  function poll(now) {
    const pads = Array.from(navigator.getGamepads() || []).filter(Boolean);
    if (pads.length !== connectedCount) {
      connectedCount = pads.length;
      ensureBadge();
    }

    const modalActive = isModalOpen();
    const dead = 0.3;

    pads.slice(0, 2).forEach((pad, idx) => {
      const axX = pad.axes?.[0] || 0;
      const axY = pad.axes?.[1] || 0;
      const btn = (i) => Boolean(pad.buttons?.[i]?.pressed);

      const up = btn(12) || axY < -dead;
      const down = btn(13) || axY > dead;
      const left = btn(14) || axX < -dead;
      const right = btn(15) || axX > dead;

      if (idx === 0) {
        setKeyState(0, 'ArrowUp', up, now, modalActive);
        setKeyState(0, 'ArrowDown', down, now, modalActive);
        setKeyState(0, 'ArrowLeft', left, now, modalActive);
        setKeyState(0, 'ArrowRight', right, now, modalActive);
        setKeyState(0, 'Enter', btn(0), now, false);
        setKeyState(0, ' ', btn(0), now, false);
        setKeyState(0, 'Escape', btn(1), now, false);
        setKeyState(0, 'f', btn(2), now, false);
        setKeyState(0, 'e', btn(2), now, false);
        setKeyState(0, 'c', btn(3), now, false);
        setKeyState(0, 'g', btn(3), now, false);
        setKeyState(0, 'ShiftLeft', btn(4), now, false);
        setKeyState(0, 'ShiftRight', btn(5), now, false);
        setKeyState(0, 'Tab', btn(9), now, false);
      } else {
        // Second controller drives P2 in 2P couch duels (Little Fighter, Dstroy, Airhockey, Curve Fever)
        setKeyState(1, 'ArrowUp', up, now, false);
        setKeyState(1, 'ArrowDown', down, now, false);
        setKeyState(1, 'ArrowLeft', left, now, false);
        setKeyState(1, 'ArrowRight', right, now, false);
        setKeyState(1, 'Enter', btn(0), now, false);
        setKeyState(1, 'l', btn(1), now, false);
        setKeyState(1, 'm', btn(2), now, false);
        setKeyState(1, 'k', btn(3), now, false);
        setKeyState(1, 'o', btn(5), now, false);
      }
    });

    rafId = requestAnimationFrame(poll);
  }

  window.addEventListener('gamepadconnected', () => ensureBadge());
  window.addEventListener('gamepaddisconnected', () => ensureBadge());
  rafId = requestAnimationFrame(poll);

  const api = {
    getConnectedCount: () => connectedCount,
    destroy: () => {
      cancelAnimationFrame(rafId);
      badgeEl?.remove();
    },
  };
  window.__PLF_GAMEPAD__ = api;
  return api;
}
