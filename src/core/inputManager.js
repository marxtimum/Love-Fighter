// Project Love Fighter V2 – Unified Input Manager (V2-M1)
// Wraps src/features/keybindings.js (getGameBindings, normalizeKey) and window.__PLF_GAMEPAD__.

import {
  getGameBindings,
  isRebindingOpen,
  normalizeKey,
  onKeybindingsChange,
} from '../features/keybindings.js';

const GLOBAL_DEFAULT_BINDINGS = {
  p1: {
    up: 'w',
    down: 's',
    left: 'a',
    right: 'd',
    action: ' ',
    fire: ' ',
    attack: ' ',
    jump: 'e',
    confirm: 'enter',
    cancel: 'escape',
  },
  p2: {
    up: 'arrowup',
    down: 'arrowdown',
    left: 'arrowleft',
    right: 'arrowright',
    action: 'enter',
    fire: 'enter',
    attack: 'enter',
    jump: 'shift',
    confirm: 'enter',
    cancel: 'escape',
  },
};

function isEditableTarget(target) {
  if (!target || typeof target !== 'object') return false;
  const tag = String(target.tagName || '').toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target.isContentEditable);
}

/**
 * Creates a scoped input manager supporting customized P1/P2 keybindings and HTML5 Gamepad.
 * @param {object} [options]
 * @param {number} [options.playerIndex=0] - 0 for P1, 1 for P2.
 * @param {string} [options.gameId='global'] - Game ID registered in keybindings.js, or 'global'.
 * @param {(action: string, event: KeyboardEvent) => void} [options.onAction] - Fired on initial keydown of a mapped action.
 * @returns {{ getMoveVector: () => { x: number, y: number }, isDown: (action: string) => boolean, destroy: () => void }}
 */
export function createInputManager({ playerIndex = 0, gameId = 'global', onAction } = {}) {
  const playerKey = playerIndex === 1 ? 'p2' : 'p1';
  const heldKeys = new Set();
  let destroyed = false;

  let bindings = {};
  let reverseMap = new Map(); // normalized key -> action[]

  function refreshBindings() {
    const gameBindings = gameId && gameId !== 'global' ? getGameBindings(gameId) : null;
    const base = gameBindings?.[playerKey] && Object.keys(gameBindings[playerKey]).length > 0
      ? gameBindings[playerKey]
      : GLOBAL_DEFAULT_BINDINGS[playerKey];

    bindings = { ...base };
    reverseMap = new Map();

    const addMap = (keyStr, action) => {
      const nk = String(keyStr || '').toLowerCase();
      if (!nk) return;
      if (!reverseMap.has(nk)) reverseMap.set(nk, []);
      const list = reverseMap.get(nk);
      if (!list.includes(action)) list.push(action);
    };

    for (const [action, keyStr] of Object.entries(bindings)) {
      addMap(keyStr, action);
    }

    // For global single-player exploration, allow arrow keys for P1 as natural secondary bindings.
    if (gameId === 'global' && playerIndex === 0) {
      addMap('arrowup', 'up');
      addMap('arrowdown', 'down');
      addMap('arrowleft', 'left');
      addMap('arrowright', 'right');
    }
  }

  refreshBindings();

  const unsubscribeBindings = typeof onKeybindingsChange === 'function'
    ? onKeybindingsChange(() => {
        if (!destroyed) refreshBindings();
      })
    : () => {};

  function onKeyDown(e) {
    if (destroyed || isRebindingOpen() || isEditableTarget(e.target)) return;
    const nk = normalizeKey(e);
    if (!nk) return;
    const wasHeld = heldKeys.has(nk);
    heldKeys.add(nk);

    if (!wasHeld && typeof onAction === 'function') {
      const actions = reverseMap.get(nk);
      if (actions) {
        for (const action of actions) {
          onAction(action, e);
        }
      }
    }
  }

  function onKeyUp(e) {
    if (destroyed) return;
    const nk = normalizeKey(e);
    if (!nk) return;
    heldKeys.delete(nk);
  }

  function onBlur() {
    heldKeys.clear();
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
  }

  function readGamepad() {
    if (typeof window === 'undefined' || !navigator?.getGamepads) return null;
    const gpApi = window.__PLF_GAMEPAD__;
    if (gpApi && typeof gpApi.getConnectedCount === 'function' && gpApi.getConnectedCount() <= 0) {
      return null;
    }
    try {
      const pads = Array.from(navigator.getGamepads() || []).filter(Boolean);
      return pads[playerIndex] || null;
    } catch {
      return null;
    }
  }

  function isGamepadActionDown(action) {
    const pad = readGamepad();
    if (!pad) return false;
    const btn = (i) => Boolean(pad.buttons?.[i]?.pressed);
    const axX = pad.axes?.[0] || 0;
    const axY = pad.axes?.[1] || 0;
    const dead = 0.3;

    switch (action) {
      case 'up':
      case 'aimUp':
        return btn(12) || axY < -dead;
      case 'down':
      case 'aimDown':
        return btn(13) || axY > dead;
      case 'left':
        return btn(14) || axX < -dead;
      case 'right':
        return btn(15) || axX > dead;
      case 'confirm':
      case 'action':
      case 'fire':
      case 'attack':
      case 'bomb':
      case 'boost':
        return btn(0);
      case 'cancel':
      case 'block':
        return btn(1);
      case 'jump':
      case 'remote':
        return btn(2);
      case 'special':
      case 'backflip':
        return btn(3);
      default:
        return false;
    }
  }

  function isDown(action) {
    if (destroyed || !action) return false;
    const boundKey = bindings[action];
    if (boundKey && heldKeys.has(String(boundKey).toLowerCase())) return true;
    if (gameId === 'global' && playerIndex === 0) {
      if (action === 'up' && heldKeys.has('arrowup')) return true;
      if (action === 'down' && heldKeys.has('arrowdown')) return true;
      if (action === 'left' && heldKeys.has('arrowleft')) return true;
      if (action === 'right' && heldKeys.has('arrowright')) return true;
    }
    return isGamepadActionDown(action);
  }

  function getMoveVector() {
    if (destroyed) return { x: 0, y: 0 };
    let x = 0;
    let y = 0;

    if (isDown('left')) x -= 1;
    if (isDown('right')) x += 1;
    if (isDown('up') || isDown('aimUp')) y -= 1;
    if (isDown('down') || isDown('aimDown')) y += 1;

    // Blend analog stick smoothly when keyboard isn't overriding that axis.
    const pad = readGamepad();
    if (pad) {
      const dead = 0.25;
      const axX = pad.axes?.[0] || 0;
      const axY = pad.axes?.[1] || 0;
      if (x === 0 && Math.abs(axX) > dead) x = axX;
      if (y === 0 && Math.abs(axY) > dead) y = axY;
    }

    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    heldKeys.clear();
    unsubscribeBindings();
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    }
  }

  return {
    getMoveVector,
    isDown,
    destroy,
  };
}
