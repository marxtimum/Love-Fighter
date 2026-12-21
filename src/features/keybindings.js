// Project Love Fighter v1.4 – Universal Customizable Multiplayer Keybindings System
// Persists per-game P1/P2 key mappings in localStorage ('plf_keybindings_v1').

const STORAGE_KEY = 'plf_keybindings_v1';

export const GAME_LABELS = {
  little_fighter: '🥋 Little Fighter 2.5D',
  dstroy: '💣 DSTROY (MS-DOS)',
  airhockey: '🏒 Airhockey (DOS-Pong)',
  curve_fever: '🌈 Curve Fever',
  love_worms: '💥 Love Worms 2.5',
  bomberman: '🧨 Pop-Art Bomberman',
  auto_sprint: '🏁 Auto-Sprint (2P)',
  math_blitz: '📐 Mathe-Blitz (2P)',
};

export const ACTION_LABELS = {
  up: 'Hoch',
  down: 'Runter',
  left: 'Links',
  right: 'Rechts',
  aimUp: 'Winkel +',
  aimDown: 'Winkel -',
  attack: 'Kombo / Schlag',
  jump: 'Sprung',
  backflip: 'Salto',
  block: 'Blocken',
  special: 'Spezial (35 MP)',
  fire: 'Feuern / Schlag',
  bomb: 'Bombe legen',
  remote: 'Fernzünder',
  boost: 'Boost / Drift',
  opt1: 'Antwort 1',
  opt2: 'Antwort 2',
  opt3: 'Antwort 3',
  opt4: 'Antwort 4',
};

export const DEFAULT_BINDINGS = {
  little_fighter: {
    p1: { up: '8', left: '4', down: '5', right: '6', attack: '-', jump: '.', block: ',', special: 'm' },
    p2: { up: 't', left: 'f', down: 'g', right: 'h', attack: 'q', jump: 'a', block: 'y', special: 'e' },
  },
  dstroy: {
    p1: { up: 'w', down: 's', left: 'a', right: 'd', bomb: ' ' },
    p2: { up: 'arrowup', down: 'arrowdown', left: 'arrowleft', right: 'arrowright', bomb: 'enter' },
  },
  airhockey: {
    p1: { up: 'w', down: 's' },
    p2: { up: 'arrowup', down: 'arrowdown' },
  },
  curve_fever: {
    p1: { left: 'a', right: 'd' },
    p2: { left: 'arrowleft', right: 'arrowright' },
  },
  love_worms: {
    p1: { left: 'a', right: 'd', aimUp: 'w', aimDown: 's', jump: 'e', backflip: 'q', fire: ' ' },
    p2: { left: 'arrowleft', right: 'arrowright', aimUp: 'arrowup', aimDown: 'arrowdown', jump: 'shift', backflip: 'backspace', fire: 'enter' },
  },
  bomberman: {
    p1: { up: 'w', down: 's', left: 'a', right: 'd', bomb: ' ', remote: 'e' },
    p2: { up: 'arrowup', down: 'arrowdown', left: 'arrowleft', right: 'arrowright', bomb: 'enter', remote: 'shift' },
  },
  auto_sprint: {
    p1: { up: 'w', down: 's', left: 'a', right: 'd', boost: ' ' },
    p2: { up: 'arrowup', down: 'arrowdown', left: 'arrowleft', right: 'arrowright', boost: 'enter' },
  },
  math_blitz: {
    p1: { opt1: '1', opt2: '2', opt3: '3', opt4: '4' },
    p2: { opt1: '7', opt2: '8', opt3: '9', opt4: '0' },
  },
};

function cloneDefaults() {
  return JSON.parse(JSON.stringify(DEFAULT_BINDINGS));
}

function loadStore() {
  const base = cloneDefaults();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    for (const gameId of Object.keys(base)) {
      if (!parsed?.[gameId]) continue;
      for (const pKey of ['p1', 'p2']) {
        if (!parsed[gameId]?.[pKey]) continue;
        for (const act of Object.keys(base[gameId][pKey])) {
          const val = parsed[gameId][pKey][act];
          if (typeof val === 'string' && val.length > 0) {
            base[gameId][pKey][act] = val;
          }
        }
      }
    }
  } catch {
    // Ignore corrupt localStorage
  }
  return base;
}

let store = loadStore();
const changeListeners = new Set();

function saveStore() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
  for (const fn of changeListeners) {
    try { fn(); } catch {}
  }
}

export function onKeybindingsChange(fn) {
  changeListeners.add(fn);
  return () => changeListeners.delete(fn);
}

const NUMPAD_CODE_MAP = {
  Numpad0: '0',
  Numpad1: '1',
  Numpad2: '2',
  Numpad3: '3',
  Numpad4: '4',
  Numpad5: '5',
  Numpad6: '6',
  Numpad7: '7',
  Numpad8: '8',
  Numpad9: '9',
  NumpadSubtract: '-',
  NumpadAdd: '+',
  NumpadDecimal: '.',
  NumpadMultiply: '*',
  NumpadDivide: '/',
  NumpadEnter: 'enter',
  Space: ' ',
};

export function normalizeKey(e) {
  if (!e) return '';
  if (e.code && NUMPAD_CODE_MAP[e.code]) return NUMPAD_CODE_MAP[e.code];
  const k = typeof e.key === 'string' ? e.key : '';
  if (k === ' ') return ' ';
  return k.toLowerCase();
}

export function formatKeyLabel(k) {
  if (k === ' ') return 'SPACE';
  if (k === 'arrowup') return '▲';
  if (k === 'arrowdown') return '▼';
  if (k === 'arrowleft') return '◀';
  if (k === 'arrowright') return '▶';
  if (k === 'enter') return 'ENTER';
  if (k === 'shift') return 'SHIFT';
  if (k === 'control') return 'STRG';
  if (k === 'alt') return 'ALT';
  if (k === 'backspace') return '⌫';
  if (k === 'tab') return 'TAB';
  if (k === ',') return ',';
  if (k === '.') return '.';
  if (k === '-') return '-';
  if (k === '+') return '+';
  if (k.length === 1) return k.toUpperCase();
  return k.toUpperCase();
}

export function getGameBindings(gameId) {
  const b = store[gameId] || DEFAULT_BINDINGS[gameId];
  return b ? { p1: { ...b.p1 }, p2: { ...b.p2 } } : { p1: {}, p2: {} };
}

export function setGameKey(gameId, playerKey, actionKey, newKey) {
  if (!store[gameId] || !store[gameId][playerKey]) return false;
  if (!(actionKey in store[gameId][playerKey])) return false;
  const nk = String(newKey || '').toLowerCase();
  if (!nk || nk === 'escape') return false;
  store[gameId][playerKey][actionKey] = nk;
  saveStore();
  return true;
}

export function resetGameBindings(gameId) {
  if (!DEFAULT_BINDINGS[gameId]) return;
  store[gameId] = JSON.parse(JSON.stringify(DEFAULT_BINDINGS[gameId]));
  saveStore();
}

export function resetAllBindings() {
  store = cloneDefaults();
  saveStore();
}

export function isRebindingOpen() {
  return Boolean(window.__PLF_REBINDING__);
}

export function openKeybindingsModal(initialGameId = 'little_fighter', onChange = null) {
  // Remove existing overlay if any
  const prev = document.getElementById('plf-keybind-overlay');
  if (prev) prev.remove();

  let activeGame = DEFAULT_BINDINGS[initialGameId] ? initialGameId : 'little_fighter';
  let capturing = null; // { gameId, playerKey, actionKey, btnEl }

  window.__PLF_REBINDING__ = true;

  const overlay = document.createElement('div');
  overlay.id = 'plf-keybind-overlay';
  overlay.style.cssText = [
    'position:fixed',
    'inset:0',
    'z-index:99999',
    'background:rgba(2,6,23,0.86)',
    'backdrop-filter:blur(5px)',
    'display:flex',
    'align-items:center',
    'justify-content:center',
    'padding:18px',
    'font-family:"Space Grotesk", system-ui, sans-serif',
  ].join(';');

  function closeModal() {
    window.removeEventListener('keydown', onCaptureKey, true);
    window.__PLF_REBINDING__ = false;
    if (window.__PLF_CLOSE_KEYBIND_MODAL__ === closeModal) window.__PLF_CLOSE_KEYBIND_MODAL__ = null;
    overlay.remove();
    if (typeof onChange === 'function') onChange(getGameBindings(activeGame));
  }
  window.__PLF_CLOSE_KEYBIND_MODAL__ = closeModal;

  function onCaptureKey(e) {
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    if (capturing) {
      if (e.key === 'Escape') {
        capturing = null;
        render();
        return;
      }
      const nk = normalizeKey(e);
      if (nk && nk !== 'dead') {
        setGameKey(capturing.gameId, capturing.playerKey, capturing.actionKey, nk);
        capturing = null;
        render();
        if (typeof onChange === 'function') onChange(getGameBindings(activeGame));
      }
      return;
    }
    if (e.key === 'Escape') {
      closeModal();
    }
  }

  function render() {
    const b = getGameBindings(activeGame);
    const tabsHtml = Object.keys(DEFAULT_BINDINGS)
      .map((gid) => {
        const act = gid === activeGame;
        return `<button type="button" data-kb-tab="${gid}" style="
          padding:6px 11px; border-radius:8px; border:2px solid #0f172a; cursor:pointer;
          font-weight:700; font-size:12.5px; white-space:nowrap;
          background:${act ? '#f59e0b' : '#1e293b'}; color:${act ? '#0f172a' : '#e2e8f0'};
          box-shadow:${act ? '2px 2px 0 #0f172a' : 'none'};
        ">${GAME_LABELS[gid]}</button>`;
      })
      .join('');

    const renderPlayerCol = (pKey, title, accent) => {
      const actions = Object.keys(b[pKey] || {});
      const rows = actions
        .map((act) => {
          const isCap = capturing && capturing.gameId === activeGame && capturing.playerKey === pKey && capturing.actionKey === act;
          const label = ACTION_LABELS[act] || act;
          const keyTxt = isCap ? 'Taste drücken…' : formatKeyLabel(b[pKey][act]);
          return `
            <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; padding:7px 10px; border-radius:8px; background:rgba(15,23,42,0.85); border:1.5px solid #334155;">
              <span style="font-size:13.5px; font-weight:600; color:#f1f5f9;">${label}</span>
              <button type="button" data-kb-bind="${pKey}:${act}" style="
                min-width:96px; padding:5px 10px; border-radius:6px; cursor:pointer;
                font-family:'JetBrains Mono', monospace; font-size:13px; font-weight:700;
                border:2px solid ${isCap ? '#fde047' : accent};
                background:${isCap ? '#f59e0b' : '#0b1120'};
                color:${isCap ? '#0f172a' : '#fef08a'};
              ">${keyTxt}</button>
            </div>
          `;
        })
        .join('');
      return `
        <div style="flex:1 1 280px; background:#0f172a; border:2.5px solid ${accent}; border-radius:12px; padding:12px; display:flex; flex-direction:column; gap:7px;">
          <div style="font-family:Bangers, Impact, sans-serif; font-size:20px; letter-spacing:0.6px; color:${accent}; margin-bottom:2px;">${title}</div>
          ${rows}
        </div>
      `;
    };

    const lfNote =
      activeGame === 'little_fighter'
        ? `<div style="font-size:12.5px; color:#bae6fd; background:rgba(2,132,199,0.18); border:1px solid #38bdf8; border-radius:8px; padding:7px 11px;">
            💡 <strong>Standard-Belegung Little Fighter:</strong> P1 = <strong>8 4 5 6</strong> + <strong>-</strong> (Kombo), <strong>.</strong> (Sprung), <strong>,</strong> (Block), <strong>M</strong> (Spezial) · P2 = <strong>T F G H</strong> + <strong>Q</strong> (Kombo), <strong>A</strong> (Sprung), <strong>Y</strong> (Block), <strong>E</strong> / <strong>Q+A</strong> (Spezial). Numpad-Tasten funktionieren automatisch genauso!
           </div>`
        : `<div style="font-size:12.5px; color:#cbd5e1;">Klicke auf eine Taste und drücke die gewünschte neue Taste (<strong>ESC</strong> bricht die Eingabe ab). Alle Änderungen werden automatisch lokal gespeichert.</div>`;

    overlay.innerHTML = `
      <div style="width:100%; max-width:860px; max-height:92vh; overflow-y:auto; background:#111827; border:4px solid #090d16; border-radius:16px; box-shadow:8px 8px 0 #090d16; display:flex; flex-direction:column; gap:12px; padding:16px 18px; color:#f8fafc;">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; border-bottom:2px solid #334155; padding-bottom:10px;">
          <div>
            <h2 style="margin:0; font-family:Bangers, Impact, sans-serif; font-size:28px; color:#fbbf24; letter-spacing:1px;">⌨️ STEUERUNG &amp; 2P-TASTENBELEGUNG</h2>
            <span style="font-size:12.5px; color:#94a3b8;">Individuell für alle Multiplayer-Spiele anpassbar · Automatisch gespeichert</span>
          </div>
          <button type="button" id="kb-close-btn" style="padding:8px 14px; border-radius:8px; border:2.5px solid #090d16; background:#ef4444; color:#fff; font-weight:800; cursor:pointer;">✕ Schließen [ESC]</button>
        </div>

        <div style="display:flex; gap:6px; flex-wrap:wrap;">${tabsHtml}</div>
        ${lfNote}

        <div style="display:flex; gap:12px; flex-wrap:wrap;">
          ${renderPlayerCol('p1', '🟡 SPIELER 1 (TOBI)', '#f59e0b')}
          ${renderPlayerCol('p2', '🩷 SPIELER 2 (MAUSI)', '#ec4899')}
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; border-top:2px solid #334155; padding-top:10px;">
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" id="kb-reset-game" style="padding:7px 13px; border-radius:8px; border:2px solid #090d16; background:#334155; color:#f8fafc; font-weight:700; cursor:pointer;">↺ Dieses Spiel zurücksetzen</button>
            <button type="button" id="kb-reset-all" style="padding:7px 13px; border-radius:8px; border:2px solid #090d16; background:#1e293b; color:#cbd5e1; font-weight:700; cursor:pointer;">↺ Alle auf Standard</button>
          </div>
          <button type="button" id="kb-done-btn" style="padding:8px 20px; border-radius:8px; border:2.5px solid #090d16; background:#10b981; color:#090d16; font-weight:800; font-size:14px; cursor:pointer;">✅ Übernehmen &amp; Weiter</button>
        </div>
      </div>
    `;

    overlay.querySelectorAll('[data-kb-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        capturing = null;
        activeGame = btn.dataset.kbTab;
        render();
      });
    });
    overlay.querySelectorAll('[data-kb-bind]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [playerKey, actionKey] = btn.dataset.kbBind.split(':');
        capturing = { gameId: activeGame, playerKey, actionKey };
        render();
      });
    });
    overlay.querySelector('#kb-reset-game')?.addEventListener('click', () => {
      capturing = null;
      resetGameBindings(activeGame);
      render();
      if (typeof onChange === 'function') onChange(getGameBindings(activeGame));
    });
    overlay.querySelector('#kb-reset-all')?.addEventListener('click', () => {
      capturing = null;
      resetAllBindings();
      render();
      if (typeof onChange === 'function') onChange(getGameBindings(activeGame));
    });
    overlay.querySelector('#kb-close-btn')?.addEventListener('click', closeModal);
    overlay.querySelector('#kb-done-btn')?.addEventListener('click', closeModal);
  }

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay && !capturing) closeModal();
  });

  document.body.appendChild(overlay);
  window.addEventListener('keydown', onCaptureKey, true);
  render();
  return closeModal;
}
