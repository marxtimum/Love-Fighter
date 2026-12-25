// Project Love Fighter – Authentic Game Boy Advance (FireRed / Emerald) Pixel-Art Battle Engine
// Supports wild Pokémon encounters (capture + KO + mercy-weaken), trainer duels, and gang battles
// with a low-res 240×128 integer pixel buffer, crisp bitmap pixel font, and 26+ pixel VFX animations.

import { mountComicStageShell } from '../ui/comicStageShell.js';
import {
  POKEMON_CATALOG,
  ensurePokemonState,
  awardPokemonBattleXp,
  getEffectivePokemonStats,
  addCaughtPokemon,
  getPokemonDisplayName,
  setPokemonNickname,
  rollRandomPokemonNickname,
  formatTraitBonusLabel,
} from '../core/pokemonSystem.js';
import * as BattleCatalog from '../core/pokemonBattleCatalog.js';
import { GANG_CATALOG } from './gangCatalog.js';
import { resolveJackpotLoot } from './enemyArsenal.js';
import { getHotelGangBuff } from './hotelAndStreetGangs.js';
import {
  drawGbaBackSprite,
  drawGbaFrontSprite,
  preloadGbaPokemonSprite,
  drawGbaPokemonSprite,
} from './gbaPixelSprites.js';

const {
  TYPE_COLORS,
  STATUS_META,
  consumePokeballImmediate,
  computeGbaCatchChance,
  computeBattleDamage,
  buildPlayerBattleParty,
  buildEnemyEncounter,
  getTypeEffectiveness,
} = BattleCatalog;

// Authentic GBA battle viewport dimensions (blitted 3× nearest-neighbor to 720×384)
const GBA_W = 240;
const GBA_H = 128;
const GBA_SCALE = 3;
const OUT_W = GBA_W * GBA_SCALE;
const OUT_H = GBA_H * GBA_SCALE;
const INK = '#182028';

const ENEMY_POS = { x: 176, y: 65 };
const PLAYER_POS = { x: 60, y: 122 };
const STYLE_ID = 'plf-gba-battle-styles';

const ARENA_TO_BIOME = {
  harbor: 'water',
  beach_barranco: 'beach',
  playground: 'park',
  forest_east: 'forest',
  storefront: 'night',
  munich_street: 'street',
  gym: 'gym',
};

// =========================================================================
// AUTHENTIC 3×5 BITMAP PIXEL FONT (ZERO ANTIALIASING)
// =========================================================================

const PIXEL_FONT_3X5 = {
  A: ['010', '101', '111', '101', '101'],
  B: ['110', '101', '110', '101', '110'],
  C: ['011', '100', '100', '100', '011'],
  D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '110', '100', '111'],
  F: ['111', '100', '110', '100', '100'],
  G: ['011', '100', '101', '101', '011'],
  H: ['101', '101', '111', '101', '101'],
  I: ['111', '010', '010', '010', '111'],
  J: ['001', '001', '001', '101', '010'],
  K: ['101', '101', '110', '101', '101'],
  L: ['100', '100', '100', '100', '111'],
  M: ['101', '111', '111', '101', '101'],
  N: ['101', '111', '111', '111', '101'],
  O: ['010', '101', '101', '101', '010'],
  P: ['110', '101', '110', '100', '100'],
  Q: ['010', '101', '101', '111', '011'],
  R: ['110', '101', '110', '101', '101'],
  S: ['011', '100', '010', '001', '110'],
  T: ['111', '010', '010', '010', '010'],
  U: ['101', '101', '101', '101', '111'],
  V: ['101', '101', '101', '010', '010'],
  W: ['101', '101', '111', '111', '101'],
  X: ['101', '101', '010', '101', '101'],
  Y: ['101', '101', '010', '010', '010'],
  Z: ['111', '001', '010', '100', '111'],
  'Ä': ['101', '010', '111', '101', '101'],
  'Ö': ['101', '010', '101', '101', '010'],
  'Ü': ['101', '000', '101', '101', '111'],
  'ß': ['010', '101', '110', '101', '110'],
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['110', '001', '010', '100', '111'],
  '3': ['110', '001', '010', '001', '110'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '110', '001', '110'],
  '6': ['011', '100', '111', '101', '111'],
  '7': ['111', '001', '010', '010', '010'],
  '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '110'],
  '.': ['000', '000', '000', '000', '010'],
  ',': ['000', '000', '000', '010', '100'],
  ':': ['000', '010', '000', '010', '000'],
  '/': ['001', '001', '010', '100', '100'],
  '-': ['000', '000', '111', '000', '000'],
  '+': ['000', '010', '111', '010', '000'],
  '%': ['101', '001', '010', '100', '101'],
  '!': ['010', '010', '010', '000', '010'],
  '?': ['110', '001', '010', '000', '010'],
  '(': ['001', '010', '010', '010', '001'],
  ')': ['100', '010', '010', '010', '100'],
  '\'': ['010', '010', '000', '000', '000'],
  '·': ['000', '000', '010', '000', '000'],
  ' ': ['000', '000', '000', '000', '000'],
};

function sanitizePixelText(str) {
  return String(str ?? '')
    .replace(/é/gi, 'E')
    .replace(/–|—/g, '-')
    .replace(/„|“|”/g, "'")
    .toUpperCase();
}

function measurePixelText(text) {
  const s = sanitizePixelText(text);
  if (!s.length) return 0;
  return s.length * 4 - 1;
}

function drawPixelText(ctx, text, x, y, color = '#283038', shadow = null, align = 'left') {
  const s = sanitizePixelText(text);
  const tw = measurePixelText(s);
  let sx = Math.round(x);
  if (align === 'right') sx = Math.round(x - tw);
  else if (align === 'center') sx = Math.round(x - tw / 2);
  const sy = Math.round(y);

  const drawPass = (ox, oy, col) => {
    ctx.fillStyle = col;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      const glyph = PIXEL_FONT_3X5[ch] || PIXEL_FONT_3X5[ch === 'É' ? 'E' : ' '] || PIXEL_FONT_3X5[' '];
      const gx = sx + ox + i * 4;
      for (let r = 0; r < 5; r++) {
        const row = glyph[r];
        for (let c = 0; c < 3; c++) {
          if (row[c] === '1') ctx.fillRect(gx + c, sy + oy + r, 1, 1);
        }
      }
    }
  };

  if (shadow) drawPass(1, 1, shadow);
  drawPass(0, 0, color);
}

// =========================================================================
// RETRO GBA CSS STYLES (FireRed / Emerald Dialogue & Command Deck)
// =========================================================================

function ensureGbaStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .gba-battle-wrap {
      position: relative;
      width: 100%;
      max-width: 740px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 8px;
      user-select: none;
      font-family: 'Press Start 2P', 'JetBrains Mono', monospace;
    }
    .gba-canvas-frame {
      position: relative;
      width: 100%;
      aspect-ratio: 240 / 128;
      border: 4px solid #182028;
      border-radius: 4px;
      box-shadow: 0 0 0 2px #d8a838, 4px 4px 0 2px #182028;
      overflow: hidden;
      background: #182028;
    }
    .gba-battle-canvas {
      display: block;
      width: 100%;
      height: 100%;
      image-rendering: pixelated;
      image-rendering: crisp-edges;
    }
    .gba-hotel-buff-pill {
      background: #184838;
      color: #d8f8e0;
      border: 2px solid #48c878;
      box-shadow: 2px 2px 0 #182028;
      padding: 5px 8px;
      font-size: 9px;
      line-height: 1.4;
      text-align: center;
      font-family: 'Press Start 2P', monospace;
    }
    .plf-negotiate-overlay .kb-focus {
      outline: 3px solid #fbbf24;
      box-shadow: 0 0 0 2px #182028, 0 0 12px rgba(251, 191, 36, 0.55);
    }
    .gba-deck {
      display: grid;
      grid-template-columns: minmax(220px, 1.05fr) minmax(300px, 1.35fr);
      gap: 8px;
      width: 100%;
    }
    .gba-deck.is-moves {
      grid-template-columns: 1fr;
    }
    @media (max-width: 680px) {
      .gba-deck {
        grid-template-columns: 1fr;
      }
    }
    #gba-msg-box {
      background: #286878;
      color: #f8f8f8;
      border: 4px solid #182028;
      box-shadow:
        inset 0 0 0 3px #c8a050,
        inset 0 0 0 5px #205060,
        3px 3px 0 #182028;
      border-radius: 4px;
      padding: 13px 15px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 7px;
      min-height: 112px;
      font-family: 'Press Start 2P', 'JetBrains Mono', monospace;
      position: relative;
    }
    #gba-msg-box.is-compact {
      min-height: 54px;
      padding: 10px 14px;
    }
    .gba-msg-main {
      font-size: 10.5px;
      line-height: 1.55;
      color: #f8f8f8;
      text-shadow: 2px 2px 0 #183840;
      letter-spacing: 0.01em;
    }
    .gba-msg-sub {
      font-size: 8.5px;
      line-height: 1.48;
      color: #f8e898;
      text-shadow: 1px 1px 0 #183840;
      border-top: 2px dashed rgba(248, 248, 224, 0.35);
      padding-top: 5px;
    }
    .gba-msg-caret {
      position: absolute;
      right: 11px;
      bottom: 8px;
      font-size: 9px;
      color: #f05848;
      text-shadow: 1px 1px 0 #182028;
      animation: gbaCaretBob 0.7s steps(2, end) infinite;
      pointer-events: none;
    }
    @keyframes gbaCaretBob {
      0%, 49% { transform: translateY(0); }
      50%, 100% { transform: translateY(2px); }
    }
    #gba-menu-box {
      background: #f8f8d8;
      color: #283038;
      border: 4px solid #182028;
      box-shadow:
        inset 0 0 0 3px #8880a0,
        inset 0 0 0 5px #f0ecd0,
        3px 3px 0 #182028;
      border-radius: 4px;
      padding: 10px;
      min-height: 112px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      justify-content: center;
      font-family: 'Press Start 2P', 'JetBrains Mono', monospace;
    }
    .gba-grid-2x2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
      width: 100%;
    }
    .gba-moves-split {
      display: grid;
      grid-template-columns: minmax(0, 1.55fr) minmax(170px, 0.85fr);
      gap: 8px;
      width: 100%;
      align-items: stretch;
    }
    @media (max-width: 600px) {
      .gba-moves-split {
        grid-template-columns: 1fr;
      }
    }
    .gba-move-info-pane {
      background: #e8e4c8;
      border: 3px solid #303c40;
      box-shadow: inset 0 0 0 2px #f8f8e8;
      padding: 8px 10px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 6px;
      font-size: 9px;
      color: #283038;
    }
    .gba-info-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      line-height: 1.4;
    }
    .gba-info-desc {
      font-size: 7.5px;
      line-height: 1.45;
      color: #485058;
      font-family: 'JetBrains Mono', ui-monospace, monospace;
      font-weight: 700;
    }
    .gba-btn {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      justify-content: center;
      gap: 4px;
      width: 100%;
      padding: 9px 8px 9px 20px;
      border: 2px solid transparent;
      border-radius: 2px;
      background: transparent;
      color: #283038;
      font-family: 'Press Start 2P', 'JetBrains Mono', monospace;
      font-size: 10px;
      cursor: pointer;
      text-align: left;
      text-shadow: 1px 1px 0 #d0c8b0;
    }
    .gba-btn::before {
      content: '▸';
      position: absolute;
      left: 6px;
      top: 50%;
      transform: translateY(-50%);
      font-size: 11px;
      color: #283038;
      opacity: 0;
    }
    .gba-btn:hover:not(:disabled),
    .gba-btn.is-cursor:not(:disabled) {
      background: #f0e8a8;
      border-color: #182028;
      outline: none;
    }
    .gba-btn.is-cursor::before,
    .gba-btn:hover:not(:disabled)::before {
      opacity: 1;
    }
    .gba-btn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
    .gba-btn-root {
      font-size: 11px;
      padding: 13px 8px 13px 22px;
      flex-direction: row;
      align-items: center;
      justify-content: flex-start;
    }
    .gba-btn-fight.is-cursor, .gba-btn-fight:hover:not(:disabled) { background: #f8d0c0; }
    .gba-btn-bag.is-cursor, .gba-btn-bag:hover:not(:disabled) { background: #f8e4a8; }
    .gba-btn-team.is-cursor, .gba-btn-team:hover:not(:disabled) { background: #c8f0c8; }
    .gba-btn-run.is-cursor, .gba-btn-run:hover:not(:disabled) { background: #c8e4f8; }
    .gba-btn-move {
      padding: 8px 7px 8px 19px;
      min-height: 44px;
      background: #f0ecd0;
      border-color: #b8b090;
    }
    .gba-btn-move.is-weapon {
      background: #f8ecc0;
      border-color: #a07020;
      box-shadow: inset 0 0 0 1px #f8f0a0;
    }
    .gba-move-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      gap: 4px;
      font-size: 8.5px;
      line-height: 1.3;
    }
    .gba-weapon-badge {
      display: inline-block;
      padding: 1px 4px;
      background: #303c48;
      color: #f8d840;
      border: 1px solid #182028;
      font-size: 7px;
      flex-shrink: 0;
      text-shadow: none;
    }
    .gba-type-pill {
      display: inline-block;
      padding: 2px 5px;
      border: 2px solid #182028;
      font-size: 7.5px;
      color: #182028;
      text-shadow: none;
      line-height: 1.2;
      white-space: nowrap;
    }
    .gba-chip {
      display: inline-block;
      padding: 1px 4px;
      border: 1.5px solid #182028;
      background: #d8e0e8;
      color: #182028;
      font-size: 7px;
      text-shadow: none;
      line-height: 1.25;
    }
    .gba-chip-mercy { background: #a8f0b8; }
    .gba-chip-status { background: #e0c0f8; }
    .gba-chip-eff { background: #f8e070; }
    .gba-back-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      width: 100%;
    }
    .gba-btn-back {
      padding: 5px 9px 5px 19px;
      background: #d8d4b8;
      border-color: #303c40;
      font-size: 8px;
      width: auto;
      flex-shrink: 0;
    }
    .gba-menu-hint {
      font-size: 7.5px;
      color: #505860;
      text-shadow: none;
      line-height: 1.3;
    }
    .gba-team-list {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 5px;
      max-height: 150px;
      overflow-y: auto;
      padding-right: 2px;
    }
    @media (max-width: 560px) {
      .gba-team-list { grid-template-columns: 1fr; }
    }
    .gba-team-row {
      padding: 6px 7px 6px 18px;
      gap: 3px;
      background: #f0ecd0;
      border-color: #989078;
      font-size: 8px;
    }
    .gba-team-row.is-active {
      background: #d0e8f8;
      border-color: #205888;
    }
    .gba-team-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      gap: 4px;
      font-size: 8px;
    }
    .gba-role-chip {
      display: inline-block;
      padding: 1px 4px;
      border: 1.5px solid #182028;
      font-size: 6.5px;
      background: #f8d840;
      color: #182028;
      text-shadow: none;
    }
    .gba-role-gang { background: #f8a098; }
    .gba-role-poke { background: #90d8f8; }
    .gba-mini-kp-track {
      width: 100%;
      height: 6px;
      border: 1.5px solid #182028;
      background: #283038;
      overflow: hidden;
    }
    .gba-mini-kp-fill {
      height: 100%;
    }
    .gba-bag-list {
      display: flex;
      flex-direction: column;
      gap: 5px;
      width: 100%;
    }
    .gba-btn-bag-row {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 8px 9px 8px 20px;
      font-size: 8.5px;
      background: #f0ecd0;
      border-color: #989078;
    }
    .gba-bag-pct {
      font-size: 7.5px;
      background: #182028;
      color: #f8e050;
      padding: 2px 5px;
      text-shadow: none;
    }
  `;
  document.head.appendChild(style);
}

// =========================================================================
// UTILITIES
// =========================================================================

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - clamp(t, 0, 1), 3);
}

function easeInOutQuad(t) {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

function kpColor(ratio) {
  if (ratio > 0.5) return '#38d868';
  if (ratio > 0.2) return '#f8c030';
  return '#e84838';
}

function getTypeColor(type) {
  if (!type) return '#94a3b8';
  if (TYPE_COLORS?.[type]) return TYPE_COLORS[type];
  const first = String(type).split('/')[0];
  return TYPE_COLORS?.[first] || '#94a3b8';
}

function getStatusInfo(status) {
  if (!status) return null;
  const key = String(status).toLowerCase();
  const meta = STATUS_META?.[key] || STATUS_META?.[status];
  if (meta) {
    return {
      label: meta.shortTag || meta.label || String(status).toUpperCase().slice(0, 3),
      fullLabel: meta.label || status,
      color: meta.color || '#64748b',
      textColor: key === 'par' ? '#182028' : '#f8f8f0',
    };
  }
  const map = {
    sleep: { label: 'SLF', fullLabel: 'Schlaf', color: '#9858d8', textColor: '#f8f8f0' },
    slp: { label: 'SLF', fullLabel: 'Schlaf', color: '#9858d8', textColor: '#f8f8f0' },
    par: { label: 'PAR', fullLabel: 'Gelähmt', color: '#f0c030', textColor: '#182028' },
    paralysis: { label: 'PAR', fullLabel: 'Gelähmt', color: '#f0c030', textColor: '#182028' },
    stun: { label: 'PAR', fullLabel: 'Gelähmt', color: '#f0c030', textColor: '#182028' },
    burn: { label: 'BRN', fullLabel: 'Brand', color: '#e86828', textColor: '#f8f8f0' },
    brn: { label: 'BRN', fullLabel: 'Brand', color: '#e86828', textColor: '#f8f8f0' },
    confuse: { label: 'VRW', fullLabel: 'Verwirrt', color: '#e04890', textColor: '#f8f8f0' },
    confused: { label: 'VRW', fullLabel: 'Verwirrt', color: '#e04890', textColor: '#f8f8f0' },
    fear: { label: 'RES', fullLabel: 'Eingeschüchtert', color: '#607080', textColor: '#f8f8f0' },
  };
  return map[key] || { label: String(status).toUpperCase().slice(0, 3), fullLabel: status, color: '#607080', textColor: '#f8f8f0' };
}

function normalizeCatchPct(raw) {
  if (raw == null) return 0;
  if (typeof raw === 'object') {
    const val = raw.percent ?? raw.pct ?? raw.chance ?? 0;
    return clamp(Math.round(val > 0 && val <= 1 ? val * 100 : val), 1, 99);
  }
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return clamp(Math.round(n <= 1 ? n * 100 : n), 1, 99);
}

function getMoveAp(move) {
  const maxAp = Math.max(1, Number(move?.maxAp ?? move?.maxPp ?? move?.pp ?? move?.ap ?? 10));
  const curAp = Number(move?.ap ?? move?.pp ?? maxAp);
  return { curAp: clamp(curAp, 0, maxAp), maxAp };
}

function consumeMoveAp(move) {
  const { curAp, maxAp } = getMoveAp(move);
  const next = Math.max(0, curAp - 1);
  if ('ap' in move) move.ap = next;
  if ('pp' in move) move.pp = next;
  if (!('ap' in move) && !('pp' in move)) {
    move.ap = next;
    move.maxAp = maxAp;
  }
}

function playSfx(sound, method) {
  if (!sound || typeof sound[method] !== 'function') return;
  try {
    sound[method]();
  } catch {
    // ignore audio errors
  }
}

// =========================================================================
// WEAPON -> BATTLE MOVE & VFX MAPPING (defensive fallback + Subagent A compat)
// =========================================================================

function inferWeaponAnimFromId(weaponId) {
  const w = String(weaponId || '').toLowerCase();
  if (!w || w === 'faust') return null;
  if (w === 'flammenwerfer') return 'weapon_flame';
  if (w === 'taser') return 'weapon_taser';
  if (w === 'railgun') return 'weapon_railgun';
  if (w === 'rpg') return 'weapon_rpg';
  if (w === 'katana') return 'weapon_katana';
  if (['handtasche', 'nudelholz', 'gehstock', 'klappstuhl', 'holzhammer', 'schlagring'].includes(w)) {
    return 'weapon_melee';
  }
  if ([
    'pistole', 'schalldaempfer_pistol', 'dual_pistols', 'paintball',
    'verbogene_schrotflinte', 'pump_schrotflinte', 'jagd_schrotflinte',
    'uzi', 'tommy_gun', 'sturmgewehr', 'gewehr', 'minigun',
  ].includes(w)) {
    return 'weapon_shot';
  }
  return 'weapon_melee';
}

function buildFallbackWeaponMove(weaponId, weaponsCatalog, hirn = 55) {
  const w = String(weaponId || '').toLowerCase();
  if (!w || w === 'faust') return null;
  const def = weaponsCatalog?.[w] || null;
  const anim = inferWeaponAnimFromId(w) || 'weapon_melee';
  const rawName = def?.shortName || def?.name || w.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const hirnFactor = clamp(0.65 + (Number(hirn) || 55) / 220, 0.72, 1.04);

  const presets = {
    handtasche: { power: 34, pp: 14, type: 'Street', acc: 0.96 },
    nudelholz: { power: 38, pp: 12, type: 'Kampf', acc: 0.94 },
    gehstock: { power: 36, pp: 14, type: 'Street', acc: 0.95 },
    klappstuhl: { power: 44, pp: 10, type: 'Kampf', acc: 0.90 },
    holzhammer: { power: 46, pp: 10, type: 'Kampf', acc: 0.88 },
    schlagring: { power: 40, pp: 14, type: 'Kampf', acc: 0.95 },
    katana: { power: 58, pp: 8, type: 'Kampf', acc: 0.94, critBonus: 0.35 },
    taser: { power: 40, pp: 12, type: 'Elektro', acc: 0.95, statusEffect: 'par', statusChance: 0.55 },
    paintball: { power: 32, pp: 15, type: 'Street', acc: 0.94, targetDebuff: { atkStage: -1, chance: 0.45 } },
    pistole: { power: 44, pp: 12, type: 'Street', acc: 0.92 },
    schalldaempfer_pistol: { power: 46, pp: 12, type: 'Geist', acc: 0.96, critBonus: 0.2 },
    dual_pistols: { power: 52, pp: 10, type: 'Street', acc: 0.88 },
    verbogene_schrotflinte: { power: 42, pp: 10, type: 'Street', acc: 0.82 },
    pump_schrotflinte: { power: 56, pp: 8, type: 'Street', acc: 0.88, targetDebuff: { defStage: -1, chance: 0.45 } },
    jagd_schrotflinte: { power: 54, pp: 8, type: 'Street', acc: 0.90 },
    uzi: { power: 50, pp: 10, type: 'Street', acc: 0.85 },
    tommy_gun: { power: 54, pp: 8, type: 'Street', acc: 0.86 },
    sturmgewehr: { power: 58, pp: 8, type: 'Street', acc: 0.91 },
    gewehr: { power: 60, pp: 7, type: 'Street', acc: 0.96, critBonus: 0.28 },
    flammenwerfer: { power: 62, pp: 6, type: 'Feuer', acc: 0.90, statusEffect: 'burn', statusChance: 0.45 },
    minigun: { power: 68, pp: 5, type: 'Street', acc: 0.82 },
    railgun: { power: 72, pp: 5, type: 'Elektro', acc: 0.94, statusEffect: 'par', statusChance: 0.35 },
    rpg: { power: 74, pp: 4, type: 'Feuer', acc: 0.84, statusEffect: 'burn', statusChance: 0.4 },
  };
  const pr = presets[w] || { power: Math.max(36, Math.min(68, Math.round((Number(def?.dmg) || 28) * 1.35))), pp: 10, type: 'Street', acc: 0.9 };
  return {
    id: `weapon_${w}`,
    name: rawName,
    type: pr.type,
    power: pr.power,
    accuracy: Number(clamp(pr.acc * hirnFactor, 0.55, 0.99).toFixed(2)),
    pp: pr.pp,
    maxPp: pr.pp,
    ap: pr.pp,
    maxAp: pr.pp,
    anim,
    weaponId: w,
    isWeaponMove: true,
    critBonus: pr.critBonus || 0,
    statusEffect: pr.statusEffect || null,
    statusChance: pr.statusChance || 0,
    targetDebuff: pr.targetDebuff || null,
    desc: `Waffen-Attacke mit ${rawName}.`,
  };
}

function getWeaponMove(weaponId, weaponsCatalog, hirn) {
  if (!weaponId || weaponId === 'faust') return null;
  if (typeof BattleCatalog.buildWeaponBattleMove === 'function') {
    try {
      const m = BattleCatalog.buildWeaponBattleMove(weaponId, weaponsCatalog, hirn);
      if (m && typeof m === 'object') {
        const pp = m.pp ?? m.maxPp ?? m.ap ?? m.maxAp ?? 10;
        return {
          ...m,
          pp,
          maxPp: m.maxPp ?? pp,
          ap: m.ap ?? pp,
          maxAp: m.maxAp ?? pp,
          anim: m.anim || inferWeaponAnimFromId(weaponId) || 'weapon_melee',
          weaponId: m.weaponId || weaponId,
          isWeaponMove: true,
        };
      }
    } catch {
      // fall through to local fallback
    }
  }
  return buildFallbackWeaponMove(weaponId, weaponsCatalog, hirn);
}

function inferAnimKey(move, attacker) {
  const explicit = move?.anim || move?.animKey || move?.animation;
  if (explicit) return String(explicit);
  if (move?.weaponId) {
    const wa = inferWeaponAnimFromId(move.weaponId);
    if (wa) return wa;
  }
  const name = String(move?.name || '').toLowerCase();
  if (name.includes('pole')) return 'pole_spear';
  if (name.includes('hyperfokus')) return 'hyperfocus';
  if (name.includes('roundhouse')) return 'roundhouse_kick';
  if (name.includes('frisbee')) return 'frisbee_throw';
  if (name.includes('hantel')) return 'dumbbell_hurl';
  if (name.includes('schwitzkasten')) return 'headlock';
  if (name.includes('einschüchtern')) return 'intimidate';
  if (name.includes('freistoß')) return 'freekick';
  if (name.includes('gesang') || name.includes('schlaf')) return 'sleep_song';
  if (name.includes('zahltag') || name.includes('münz')) return 'coin_rain';
  if (name.includes('moral') || name.includes('block') || name.includes('heil') || move?.heal) return 'heal_buff';
  if (name.includes('katana') || name.includes('klinge')) return 'weapon_katana';
  if (name.includes('railgun') || name.includes('plasma')) return 'weapon_railgun';
  if (name.includes('flamme') && attacker?.kind !== 'pokemon') return 'weapon_flame';
  if (name.includes('rakete') || name.includes('rpg') || name.includes('bazooka')) return 'weapon_rpg';
  if (name.includes('taser')) return 'weapon_taser';
  if (name.includes('schrot') || name.includes('minigun') || name.includes('pumpgun') || name.includes('pistole') || name.includes('salve')) return 'weapon_shot';
  if (name.includes('schatten') || name.includes('konfusion') || name.includes('teleport') || name.includes('drachen')) return 'shadow_psy';
  const t = String(move?.type || attacker?.type || '').toLowerCase();
  if (t.includes('elektro')) return 'electric';
  if (t.includes('wasser')) return 'water';
  if (t.includes('feuer')) return 'fire';
  if (t.includes('pflanze')) return 'grass';
  if (t.includes('geist') || t.includes('psycho') || t.includes('drache')) return 'shadow_psy';
  if (t.includes('kampf')) return 'brawl_slap';
  return 'default';
}

function makeFighterDefaults(raw, side, gangCatalogRef) {
  const f = { ...raw };
  const kind = f.kind || (POKEMON_CATALOG[f.id] ? 'pokemon' : f.id === 'prollo' || f.id === 'mausi' ? 'player' : 'gang');
  const maxHp = Math.max(1, Math.round(Number(f.maxHp ?? f.hp ?? 100)));
  const hp = clamp(Math.round(Number(f.hp ?? maxHp)), 0, maxHp);
  const level = Math.max(1, Math.round(Number(f.level ?? f.lv ?? 1)));
  const roleLabel = f.roleLabel || f.role || (kind === 'player' ? 'BOSS' : kind === 'gang' ? 'CREW' : 'POKÉ');
  const uid = f.uid || `${kind}:${f.id}`;
  const moves = Array.isArray(f.moves) && f.moves.length > 0
    ? f.moves.map((m) => ({
        ...m,
        ap: m.ap ?? m.pp ?? m.maxAp ?? m.maxPp ?? 15,
        maxAp: m.maxAp ?? m.maxPp ?? m.pp ?? m.ap ?? 15,
      }))
    : [{
        id: 'tackle',
        name: 'Tackle',
        type: 'Street',
        power: 35,
        ap: 20,
        maxAp: 20,
        anim: 'brawl_slap',
        desc: 'Direkter Angriff.',
      }];
  const gangDef = gangCatalogRef?.[f.id] || GANG_CATALOG[f.id];
  return {
    ...f,
    uid,
    kind,
    side,
    name: f.name || POKEMON_CATALOG[f.id]?.name || gangDef?.shortName || f.id || 'Kämpfer',
    shortName: f.shortName || f.name || POKEMON_CATALOG[f.id]?.name || gangDef?.shortName || f.id || 'Kämpfer',
    roleLabel,
    level,
    hp,
    maxHp,
    displayHp: hp,
    atk: Math.max(5, Math.round(Number(f.atk ?? 24))),
    def: Math.max(5, Math.round(Number(f.def ?? 18))),
    spd: Math.max(1, Math.round(Number(f.spd ?? f.speed ?? 15))),
    type: f.type || POKEMON_CATALOG[f.id]?.type || 'Street',
    typeColor: f.typeColor || getTypeColor(f.type || POKEMON_CATALOG[f.id]?.type),
    status: f.status || null,
    statusTurns: Number(f.statusTurns || 0),
    shield: Boolean(f.shield),
    atkStage: Number(f.atkStage || 0),
    defStage: Number(f.defStage || 0),
    accBoost: Boolean(f.accBoost),
    nextMercy1Hp: Boolean(f.nextMercy1Hp),
    xp: Number(f.xp ?? 0),
    nextXp: Number(f.nextXp ?? f.xpToNext ?? 100),
    weaponId: f.weaponId || f.equippedWeapon || null,
    outfitId: f.outfitId || '',
    moves,
    lunge: 0,
    recoil: 0,
    hitFlash: 0,
    scale: 1,
    alpha: 1,
    participated: false,
  };
}

// =========================================================================
// AUTHENTIC GBA PIXEL-ART BIOME BACKDROPS & PLATFORMS (240 × 128)
// =========================================================================

function fillDitherBand(ctx, y0, h, colA, colB) {
  for (let y = y0; y < y0 + h; y++) {
    ctx.fillStyle = y % 2 === 0 ? colA : colB;
    for (let x = y % 2; x < GBA_W; x += 2) {
      ctx.fillRect(x, y, 1, 1);
    }
    ctx.fillStyle = colB;
    for (let x = (y + 1) % 2; x < GBA_W; x += 2) {
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

function drawPixelEllipse(ctx, cx, cy, rx, ry, color) {
  ctx.fillStyle = color;
  const x0 = Math.round(cx);
  const y0 = Math.round(cy);
  const iry = Math.max(1, Math.round(ry));
  for (let dy = -iry; dy <= iry; dy++) {
    const t = dy / iry;
    if (t * t > 1) continue;
    const hw = Math.round(rx * Math.sqrt(1 - t * t));
    ctx.fillRect(x0 - hw, y0 + dy, hw * 2, 1);
  }
}

function drawGbaPlatform(ctx, cx, cy, rx, ry, pal) {
  // Subtle contact shadow
  drawPixelEllipse(ctx, cx, cy + 4, rx + 2, ry, pal.shadow);
  // Dark outer edge / rim
  drawPixelEllipse(ctx, cx, cy + 2, rx + 1, ry, INK);
  drawPixelEllipse(ctx, cx, cy + 1, rx, ry, pal.side);
  // Top turf/surface ellipse
  drawPixelEllipse(ctx, cx, cy, rx, ry - 1, INK);
  drawPixelEllipse(ctx, cx, cy, rx - 1, ry - 2, pal.top);
  // Inner bright band
  drawPixelEllipse(ctx, cx, cy - 1, Math.round(rx * 0.78), Math.max(2, ry - 4), pal.hi);
  // Speckles for authentic FireRed texture
  ctx.fillStyle = pal.speck;
  for (let i = -3; i <= 3; i++) {
    const sx = Math.round(cx + i * (rx * 0.2));
    const sy = Math.round(cy + ((Math.abs(i) % 2 === 0) ? 1 : -2));
    ctx.fillRect(sx, sy, 2, 1);
  }
}

function drawPixelCloud(ctx, x, y) {
  const cx = Math.round(x);
  const cy = Math.round(y);
  ctx.fillStyle = '#d0e8f8';
  ctx.fillRect(cx + 2, cy + 5, 22, 3);
  ctx.fillStyle = '#f8f8f0';
  ctx.fillRect(cx + 4, cy, 10, 3);
  ctx.fillRect(cx + 2, cy + 2, 18, 4);
  ctx.fillRect(cx, cy + 4, 24, 3);
  ctx.fillRect(cx + 12, cy + 1, 7, 2);
}

function drawGbaBackdrop(ctx, biome, sec) {
  const b = String(biome || 'park').toLowerCase();
  const pal = {
    sky0: '#68b8f8', sky1: '#98d0f8', sky2: '#c8e8f8',
    ground0: '#88d868', ground1: '#68b850', ground2: '#489838',
    plat: { top: '#78d060', hi: '#a0e878', side: '#408838', speck: '#50a040', shadow: 'rgba(24,48,24,0.28)' },
  };

  if (b === 'street') {
    pal.sky0 = '#e87838'; pal.sky1 = '#f8a848'; pal.sky2 = '#f8d888';
    pal.ground0 = '#889098'; pal.ground1 = '#687078'; pal.ground2 = '#505860';
    pal.plat = { top: '#a8b0b8', hi: '#c8d0d8', side: '#485058', speck: '#707880', shadow: 'rgba(24,28,36,0.34)' };
  } else if (b === 'beach') {
    pal.sky0 = '#38a8f0'; pal.sky1 = '#78ccf8'; pal.sky2 = '#f8f0b8';
    pal.ground0 = '#f0d888'; pal.ground1 = '#e0b860'; pal.ground2 = '#c89840';
    pal.plat = { top: '#f8e8a8', hi: '#fff4c8', side: '#b88838', speck: '#d8a850', shadow: 'rgba(88,60,24,0.26)' };
  } else if (b === 'water') {
    pal.sky0 = '#48a0e8'; pal.sky1 = '#80c8f8'; pal.sky2 = '#c8ecfc';
    pal.ground0 = '#3898d8'; pal.ground1 = '#2878c0'; pal.ground2 = '#1c5898';
    pal.plat = { top: '#a8d8e8', hi: '#d8f0f8', side: '#205880', speck: '#68b0d0', shadow: 'rgba(16,40,72,0.3)' };
  } else if (b === 'forest') {
    pal.sky0 = '#286838'; pal.sky1 = '#489050'; pal.sky2 = '#88c878';
    pal.ground0 = '#58a848'; pal.ground1 = '#388030'; pal.ground2 = '#205820';
    pal.plat = { top: '#68b850', hi: '#90d868', side: '#205820', speck: '#387828', shadow: 'rgba(16,40,16,0.32)' };
  } else if (b === 'night') {
    pal.sky0 = '#182048'; pal.sky1 = '#2c2868'; pal.sky2 = '#583888';
    pal.ground0 = '#384070'; pal.ground1 = '#282c58'; pal.ground2 = '#1c2040';
    pal.plat = { top: '#4c5488', hi: '#6874a8', side: '#1c2040', speck: '#343c68', shadow: 'rgba(12,12,28,0.4)' };
  } else if (b === 'gym') {
    pal.sky0 = '#28303c'; pal.sky1 = '#384454'; pal.sky2 = '#485468';
    pal.ground0 = '#585860'; pal.ground1 = '#44444c'; pal.ground2 = '#303038';
    pal.plat = { top: '#787888', hi: '#9898a8', side: '#2c2c34', speck: '#50505c', shadow: 'rgba(16,16,24,0.36)' };
  }

  // Dithered GBA sky bands
  ctx.fillStyle = pal.sky0; ctx.fillRect(0, 0, GBA_W, 24);
  fillDitherBand(ctx, 24, 6, pal.sky0, pal.sky1);
  ctx.fillStyle = pal.sky1; ctx.fillRect(0, 30, GBA_W, 20);
  fillDitherBand(ctx, 50, 6, pal.sky1, pal.sky2);
  ctx.fillStyle = pal.sky2; ctx.fillRect(0, 56, GBA_W, 20);

  // Horizon silhouette / props per biome
  if (b === 'night') {
    // Twinkling pixel stars & moon
    ctx.fillStyle = '#f8f0a8';
    for (let i = 0; i < 18; i++) {
      const sx = (i * 37 + 11) % (GBA_W - 8);
      const sy = 5 + ((i * 19) % 34);
      const sz = (Math.floor(sec * 2 + i) % 3 === 0) ? 2 : 1;
      ctx.fillRect(sx, sy, sz, sz);
    }
    ctx.fillStyle = '#f8f0b8';
    ctx.fillRect(198, 10, 12, 12);
    ctx.fillRect(200, 8, 8, 16);
    ctx.fillRect(196, 12, 16, 8);
    // Neon Sendling skyline
    const bldgs = [[0, 44, 24], [22, 34, 20], [40, 48, 26], [64, 38, 18], [80, 50, 28], [106, 36, 20], [124, 46, 24], [146, 32, 22], [166, 48, 28], [192, 36, 24], [214, 44, 28]];
    for (let i = 0; i < bldgs.length; i++) {
      const [bx, by, bw] = bldgs[i];
      ctx.fillStyle = i % 2 === 0 ? '#181834' : '#242048';
      ctx.fillRect(bx, by, bw, 72 - by);
      ctx.fillStyle = i % 3 === 0 ? '#f060b8' : '#48d0f8';
      ctx.fillRect(bx, by, bw, 1);
      ctx.fillStyle = '#f8e070';
      for (let wy = by + 4; wy < 68; wy += 6) {
        for (let wx = bx + 3; wx < bx + bw - 4; wx += 5) {
          if ((wx + wy + i) % 3 !== 0) ctx.fillRect(wx, wy, 2, 2);
        }
      }
    }
  } else if (b === 'street') {
    // Low golden sun
    drawPixelEllipse(ctx, 120, 44, 14, 14, '#fff098');
    // Munich Sendling Altbau roofs + Frauenkirche twin onion domes
    const roofs = [
      [0, 44, 28, '#984828'], [26, 38, 24, '#b05828'], [48, 46, 30, '#783820'],
      [76, 36, 22, '#485060'], [96, 42, 26, '#a03028'], [120, 46, 28, '#683824'],
      [146, 36, 24, '#384454'], [168, 42, 26, '#b04828'], [192, 34, 24, '#505868'], [214, 40, 28, '#884020'],
    ];
    for (const [bx, by, bw, col] of roofs) {
      ctx.fillStyle = col;
      ctx.fillRect(bx, by, bw, 72 - by);
      ctx.fillStyle = '#602018';
      ctx.fillRect(bx - 1, by - 3, bw + 2, 3);
      ctx.fillStyle = '#f8e8a8';
      for (let wy = by + 4; wy < 68; wy += 6) {
        for (let wx = bx + 4; wx < bx + bw - 4; wx += 6) {
          if ((wx + wy) % 2 === 0) ctx.fillRect(wx, wy, 2, 3);
        }
      }
    }
    // Frauenkirche twin domes
    for (const tx of [104, 114]) {
      ctx.fillStyle = '#683020';
      ctx.fillRect(tx, 20, 6, 24);
      ctx.fillStyle = '#287848';
      ctx.fillRect(tx - 1, 16, 8, 4);
      ctx.fillRect(tx + 1, 13, 4, 3);
    }
  } else if (b === 'beach') {
    drawPixelCloud(ctx, 28 + Math.sin(sec * 0.25) * 8, 12);
    drawPixelCloud(ctx, 162 - Math.sin(sec * 0.2) * 6, 16);
    // Distant sea strip
    ctx.fillStyle = '#1888d8';
    ctx.fillRect(0, 56, GBA_W, 18);
    ctx.fillStyle = '#78d8f8';
    for (let i = 0; i < 8; i++) {
      const wx = ((i * 34 + Math.floor(sec * 8)) % (GBA_W + 20)) - 10;
      ctx.fillRect(wx, 60 + (i % 3) * 4, 14, 1);
    }
    // Palm trees left & right
    for (const [px, lean] of [[18, 1], [220, -1]]) {
      ctx.fillStyle = '#784820';
      for (let s = 0; s < 16; s++) ctx.fillRect(px + Math.floor(s * lean * 0.25), 72 - s * 2, 3, 2);
      const topX = px + Math.floor(16 * lean * 0.25);
      ctx.fillStyle = '#289838';
      ctx.fillRect(topX - 10, 38, 22, 3);
      ctx.fillRect(topX - 7, 35, 16, 3);
      ctx.fillStyle = '#58c850';
      ctx.fillRect(topX - 8, 37, 16, 1);
    }
  } else if (b === 'water') {
    drawPixelCloud(ctx, 40 + Math.sin(sec * 0.2) * 7, 14);
    drawPixelCloud(ctx, 148, 10);
    // Distant harbor crane left
    ctx.fillStyle = '#384858';
    ctx.fillRect(22, 32, 3, 40);
    ctx.fillRect(22, 34, 24, 2);
    ctx.fillRect(42, 36, 1, 14);
    // Red-white lighthouse right
    ctx.fillStyle = '#f0f4f8'; ctx.fillRect(204, 34, 8, 38);
    ctx.fillStyle = '#d83028';
    ctx.fillRect(204, 42, 8, 7);
    ctx.fillRect(204, 56, 8, 7);
    ctx.fillStyle = '#f8e050'; ctx.fillRect(205, 30, 6, 4);
    ctx.fillStyle = '#d83028'; ctx.fillRect(204, 28, 8, 2);
  } else if (b === 'forest') {
    // Layered pixel spruces
    for (let i = 0; i < 12; i++) {
      const tx = i * 22 + 8;
      const th = 22 + (i % 3) * 8;
      ctx.fillStyle = i % 2 === 0 ? '#184824' : '#246030';
      for (let r = 0; r < th; r += 2) {
        const hw = Math.floor((r / th) * 11) + 1;
        ctx.fillRect(tx - hw, 72 - th + r, hw * 2, 2);
      }
    }
  } else if (b === 'gym') {
    // Overhead spotlight cones + wall stripes
    ctx.fillStyle = 'rgba(248, 240, 184, 0.08)';
    for (const lx of [58, 182]) {
      ctx.beginPath();
      ctx.moveTo(lx - 10, 0); ctx.lineTo(lx + 10, 0);
      ctx.lineTo(lx + 42, 110); ctx.lineTo(lx - 42, 110);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#202834';
    ctx.fillRect(0, 56, GBA_W, 16);
    // Tiny pixel weight rack silhouette
    ctx.fillStyle = '#182028';
    ctx.fillRect(104, 52, 32, 2);
    for (let dx = 106; dx <= 130; dx += 8) {
      ctx.fillRect(dx, 50, 4, 6);
    }
  } else {
    // Park meadow: clouds, hills, leafy trees, Frauenkirche hint
    drawPixelCloud(ctx, 32 + Math.sin(sec * 0.25) * 9, 12);
    drawPixelCloud(ctx, 166 - Math.sin(sec * 0.18) * 7, 16);
    drawPixelEllipse(ctx, 64, 72, 72, 22, '#50a848');
    drawPixelEllipse(ctx, 188, 72, 68, 26, '#489840');
    // Distant pixel trees along horizon
    for (let i = 0; i < 9; i++) {
      const tx = i * 30 + 10;
      ctx.fillStyle = '#287830';
      drawPixelEllipse(ctx, tx, 64, 11 + (i % 2) * 3, 9, '#287830');
      ctx.fillStyle = '#48a848';
      drawPixelEllipse(ctx, tx - 2, 61, 7, 5, '#48a848');
    }
  }

  // Ground field with authentic GBA horizontal grass/surface dither bands
  ctx.fillStyle = pal.ground0; ctx.fillRect(0, 72, GBA_W, 16);
  fillDitherBand(ctx, 88, 4, pal.ground0, pal.ground1);
  ctx.fillStyle = pal.ground1; ctx.fillRect(0, 92, GBA_W, 18);
  fillDitherBand(ctx, 110, 4, pal.ground1, pal.ground2);
  ctx.fillStyle = pal.ground2; ctx.fillRect(0, 114, GBA_W, GBA_H - 114);

  // Horizon pixel divider line
  ctx.fillStyle = b === 'street' ? '#303840' : b === 'water' ? '#1c5898' : '#285828';
  ctx.fillRect(0, 71, GBA_W, 1);

  // Subtle foreground details (grass blades, flowers, water ripples, road dashes)
  if (b === 'water') {
    ctx.fillStyle = 'rgba(232, 248, 255, 0.55)';
    for (let i = 0; i < 7; i++) {
      const wy = 78 + i * 7;
      const ox = Math.round(Math.sin(sec * 2 + i) * 5);
      ctx.fillRect(14 + ox + (i % 2) * 20, wy, 20, 1);
      ctx.fillRect(140 - ox + (i % 3) * 14, wy + 2, 16, 1);
    }
  } else if (b === 'street') {
    ctx.fillStyle = '#e8d888';
    for (let x = 8; x < GBA_W; x += 28) ctx.fillRect(x, 94, 14, 2);
  } else if (b === 'park' || b === 'forest') {
    for (let i = 0; i < 14; i++) {
      const gx = (i * 23 + 7) % GBA_W;
      const gy = 78 + ((i * 17) % 42);
      ctx.fillStyle = '#307028';
      ctx.fillRect(gx, gy, 1, 2);
      ctx.fillRect(gx + 2, gy + 1, 1, 1);
      if (i % 4 === 0 && b === 'park') {
        ctx.fillStyle = i % 8 === 0 ? '#f8e858' : '#f888a8';
        ctx.fillRect(gx + 5, gy, 2, 2);
      }
    }
  }
}

// =========================================================================
// AUTHENTIC GBA PIXEL STATUS HUD PLATES (drawn directly on 240×128 buffer)
// =========================================================================

function drawGbaPlateFrame(ctx, x, y, w, h, isJackpot = false) {
  // Hard dark drop shadow
  ctx.fillStyle = 'rgba(24, 32, 40, 0.45)';
  ctx.fillRect(x + 2, y + 2, w, h);
  // Dark GBA outer frame
  ctx.fillStyle = isJackpot ? '#a86808' : '#303c3c';
  ctx.fillRect(x, y, w, h);
  // Ivory FireRed body
  ctx.fillStyle = isJackpot ? '#f8f0b8' : '#f8f8d8';
  ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  // Bottom inner shadow bevel
  ctx.fillStyle = isJackpot ? '#e0c868' : '#dcd8b0';
  ctx.fillRect(x + 1, y + h - 3, w - 2, 2);
  // Left colored accent pip
  ctx.fillStyle = isJackpot ? '#f0b820' : '#40a898';
  ctx.fillRect(x + 1, y + 1, 2, h - 2);
}

function drawMiniPokeballPixel(ctx, x, y, active = true) {
  ctx.fillStyle = INK;
  ctx.fillRect(x + 1, y, 4, 1);
  ctx.fillRect(x, y + 1, 6, 4);
  ctx.fillRect(x + 1, y + 5, 4, 1);
  ctx.fillStyle = active ? '#e84038' : '#9098a0';
  ctx.fillRect(x + 1, y + 1, 4, 2);
  ctx.fillStyle = active ? '#f8f8f0' : '#c0c8d0';
  ctx.fillRect(x + 1, y + 3, 4, 2);
  ctx.fillStyle = INK;
  ctx.fillRect(x + 1, y + 2, 4, 1);
  ctx.fillStyle = '#f8f8f0';
  ctx.fillRect(x + 2, y + 2, 2, 1);
}

function drawHpBarPixel(ctx, x, y, w, ratio) {
  // HP label tag
  ctx.fillStyle = '#384048';
  ctx.fillRect(x - 13, y - 1, 13, 6);
  drawPixelText(ctx, 'HP', x - 11, y, '#f8b838');

  // Bar border & track
  ctx.fillStyle = '#283038';
  ctx.fillRect(x, y - 1, w + 2, 6);
  ctx.fillStyle = '#485058';
  ctx.fillRect(x + 1, y, w, 4);

  const fillW = ratio > 0 ? Math.max(1, Math.round(w * clamp(ratio, 0, 1))) : 0;
  if (fillW > 0) {
    const col = kpColor(ratio);
    ctx.fillStyle = col;
    ctx.fillRect(x + 1, y, fillW, 4);
    ctx.fillStyle = ratio > 0.5 ? '#88f8a8' : ratio > 0.2 ? '#fff088' : '#ff9080';
    ctx.fillRect(x + 1, y, fillW, 1);
  }
}

function drawEnemyHudPanel(ctx, enemy, mode, catchPctPoke, teamRemain, teamTotal, alreadyOwned) {
  const x = 5;
  const y = 5;
  const w = 108;
  const h = mode === 'wild' ? 36 : 29;

  drawGbaPlateFrame(ctx, x, y, w, h, Boolean(enemy.isJackpot));

  // Corner pointer triangle (bottom-right pointing toward enemy)
  ctx.fillStyle = '#303c3c';
  ctx.fillRect(x + w - 2, y + h - 5, 4, 2);
  ctx.fillRect(x + w + 2, y + h - 4, 2, 1);

  const rawName = String(enemy.shortName || enemy.name || 'GEGNER');
  const name = rawName.length > 13 ? rawName.slice(0, 12) + '.' : rawName;
  drawPixelText(ctx, name, x + 6, y + 4, '#283038', '#d8d0b0');
  drawPixelText(ctx, `LV${enemy.level}`, x + w - 5, y + 4, '#283038', '#d8d0b0', 'right');

  // Owned Pokéball icon if already caught in wild mode
  let tagX = x + 6;
  if (mode === 'wild' && alreadyOwned) {
    drawMiniPokeballPixel(ctx, tagX, y + 12, true);
    tagX += 8;
  }

  // Status / Jackpot chip
  const st = getStatusInfo(enemy.status);
  if (enemy.isJackpot) {
    ctx.fillStyle = '#f0b820';
    ctx.fillRect(tagX, y + 11, 12, 7);
    ctx.fillStyle = INK;
    ctx.fillRect(tagX, y + 11, 12, 1);
    ctx.fillRect(tagX, y + 17, 12, 1);
    drawPixelText(ctx, 'JP', tagX + 2, y + 12, INK);
    tagX += 14;
  }
  if (st) {
    const sw = measurePixelText(st.label) + 4;
    ctx.fillStyle = st.color;
    ctx.fillRect(tagX, y + 11, sw, 7);
    drawPixelText(ctx, st.label, tagX + 2, y + 12, st.textColor);
    tagX += sw + 3;
  }

  // Remaining team Pokéball dots in trainer / gang modes
  if (mode !== 'wild' && teamTotal > 1) {
    for (let i = 0; i < Math.min(6, teamTotal); i++) {
      const bx = x + w - 10 - (Math.min(6, teamTotal) - 1 - i) * 7;
      drawMiniPokeballPixel(ctx, bx, y + 11, i < teamRemain);
    }
  }

  // HP Bar
  const ratio = clamp(enemy.displayHp / Math.max(1, enemy.maxHp), 0, 1);
  drawHpBarPixel(ctx, x + 20, y + 20, w - 28, ratio);

  // Wild catch chance readout pill
  if (mode === 'wild') {
    const pillBg = catchPctPoke >= 60 ? '#38b858' : catchPctPoke >= 35 ? '#d8a820' : '#d84838';
    ctx.fillStyle = pillBg;
    ctx.fillRect(x + 6, y + 26, 54, 7);
    drawPixelText(ctx, `FANG ${catchPctPoke}%`, x + 9, y + 27, '#f8f8f0', INK);
  }
}

function drawPlayerHudPanel(ctx, fighter) {
  const x = 123;
  const y = 80;
  const w = 112;
  const h = 42;

  drawGbaPlateFrame(ctx, x, y, w, h, false);

  // Corner pointer triangle (bottom-left pointing toward player)
  ctx.fillStyle = '#303c3c';
  ctx.fillRect(x - 3, y + h - 5, 3, 2);

  const rawName = String(fighter.shortName || fighter.name || 'HELD');
  const name = rawName.length > 13 ? rawName.slice(0, 12) + '.' : rawName;
  drawPixelText(ctx, name, x + 6, y + 4, '#283038', '#d8d0b0');
  drawPixelText(ctx, `LV${fighter.level}`, x + w - 5, y + 4, '#283038', '#d8d0b0', 'right');

  // Role/Status/Shield mini-chips
  let cx = x + 6;
  const st = getStatusInfo(fighter.status);
  if (st) {
    const sw = measurePixelText(st.label) + 4;
    ctx.fillStyle = st.color;
    ctx.fillRect(cx, y + 11, sw, 7);
    drawPixelText(ctx, st.label, cx + 2, y + 12, st.textColor);
    cx += sw + 3;
  }
  if (fighter.shield) {
    ctx.fillStyle = '#48b8e8';
    ctx.fillRect(cx, y + 11, 20, 7);
    drawPixelText(ctx, 'SHD', cx + 2, y + 12, INK);
    cx += 22;
  }
  if (fighter.weaponId && fighter.weaponId !== 'faust' && fighter.kind === 'player') {
    ctx.fillStyle = '#303c48';
    ctx.fillRect(cx, y + 11, 16, 7);
    drawPixelText(ctx, 'WAF', cx + 2, y + 12, '#f8d840');
  }

  // Segmented HP bar
  const ratio = clamp(fighter.displayHp / Math.max(1, fighter.maxHp), 0, 1);
  drawHpBarPixel(ctx, x + 20, y + 20, w - 28, ratio);

  // Exact HP / MAX numeric readout
  const hpTxt = `${Math.max(0, Math.round(fighter.hp))}/${fighter.maxHp}`;
  drawPixelText(ctx, hpTxt, x + w - 6, y + 27, '#283038', '#d8d0b0', 'right');

  // Thin cyan XP bar at bottom
  const xpRatio = fighter.nextXp > 0 ? clamp(fighter.xp / fighter.nextXp, 0, 1) : 0;
  drawPixelText(ctx, 'EP', x + 6, y + 34, '#2068a8');
  const xpX = x + 18;
  const xpW = w - 24;
  ctx.fillStyle = '#283038';
  ctx.fillRect(xpX, y + 35, xpW, 4);
  ctx.fillStyle = '#485058';
  ctx.fillRect(xpX + 1, y + 36, xpW - 2, 2);
  if (xpRatio > 0) {
    ctx.fillStyle = '#40b8f8';
    ctx.fillRect(xpX + 1, y + 36, Math.max(1, Math.round((xpW - 2) * xpRatio)), 2);
  }
}

// =========================================================================
// PIXEL POKÉBALL & VFX RENDERER (240 × 128 — ZERO COMIC WORDS!)
// =========================================================================

function drawPixelPokeball(ctx, x, y, r = 5, isSuper = false, angle = 0) {
  const cx = Math.round(x);
  const cy = Math.round(y);
  ctx.save();
  ctx.translate(cx, cy);
  if (angle) ctx.rotate(angle);
  drawPixelEllipse(ctx, 0, 0, r + 1, r + 1, INK);
  // Top half
  ctx.fillStyle = isSuper ? '#2868e0' : '#e83830';
  ctx.fillRect(-r, -r, r * 2, r);
  if (isSuper) {
    ctx.fillStyle = '#e83830';
    ctx.fillRect(-r + 1, -r + 1, 2, 2);
    ctx.fillRect(r - 3, -r + 1, 2, 2);
  }
  // Bottom half
  ctx.fillStyle = '#f8f8f0';
  ctx.fillRect(-r, 0, r * 2, r);
  // Highlight pixel
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillRect(-r + 2, -r + 1, 2, 2);
  // Center seam & button
  ctx.fillStyle = INK;
  ctx.fillRect(-r - 1, -1, r * 2 + 2, 2);
  ctx.fillRect(-2, -2, 4, 4);
  ctx.fillStyle = '#f8f8f0';
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function drawPixelStarBurst(ctx, x, y, count, radius, color, rot = 0) {
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rot;
    const ox = Math.round(x + Math.cos(a) * radius);
    const oy = Math.round(y + Math.sin(a) * radius);
    ctx.fillStyle = INK;
    ctx.fillRect(ox - 2, oy - 2, 4, 4);
    ctx.fillStyle = color;
    ctx.fillRect(ox - 1, oy - 1, 2, 2);
  }
}

function drawPixelLine(ctx, x0, y0, x1, y1, color, size = 2) {
  let ix0 = Math.round(x0);
  let iy0 = Math.round(y0);
  const ix1 = Math.round(x1);
  const iy1 = Math.round(y1);
  const dx = Math.abs(ix1 - ix0);
  const dy = Math.abs(iy1 - iy0);
  const sx = ix0 < ix1 ? 1 : -1;
  const sy = iy0 < iy1 ? 1 : -1;
  let err = dx - dy;
  ctx.fillStyle = color;
  const half = Math.floor(size / 2);
  for (let step = 0; step < 300; step++) {
    ctx.fillRect(ix0 - half, iy0 - half, size, size);
    if (ix0 === ix1 && iy0 === iy1) break;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; ix0 += sx; }
    if (e2 < dx) { err += dx; iy0 += sy; }
  }
}

function drawActiveAnimation(ctx, anim, p, src, dst, sec) {
  const key = anim.key || 'default';
  const dir = dst.x >= src.x ? 1 : -1;
  const sy0 = src.y - 24;
  const dy0 = dst.y - 22;
  ctx.save();

  switch (key) {
    case 'weapon_shot': {
      // Crisp muzzle flash + fast pixel tracer + ejecting brass shell casing + sparks
      if (p < 0.32) {
        const ms = Math.round((1 - p / 0.32) * 8) + 3;
        const mx = src.x + dir * 20;
        const my = sy0 - 2;
        ctx.fillStyle = '#fff8a0';
        ctx.fillRect(mx - ms, my - 2, ms * 2, 4);
        ctx.fillRect(mx - 2, my - ms, 4, ms * 2);
        ctx.fillStyle = '#f89020';
        ctx.fillRect(mx - ms + 2, my - 1, Math.max(2, ms * 2 - 4), 2);
      }
      // Fast pixel tracer streak
      const tt = clamp(p * 2.1, 0, 1);
      const tx = lerp(src.x + dir * 18, dst.x, tt);
      const ty = lerp(sy0 - 2, dy0, tt);
      drawPixelLine(ctx, lerp(src.x + dir * 18, tx, 0.55), lerp(sy0 - 2, ty, 0.55), tx, ty, '#fff080', 2);
      drawPixelLine(ctx, lerp(src.x + dir * 18, tx, 0.72), lerp(sy0 - 2, ty, 0.72), tx, ty, '#ffffff', 1);
      // Brass shell casing arc
      const sxC = src.x + dir * 8 - dir * p * 18;
      const syC = sy0 - 6 - Math.sin(p * Math.PI) * 16 + p * 18;
      ctx.fillStyle = '#f0c030';
      ctx.fillRect(Math.round(sxC), Math.round(syC), 3, 2);
      if (p > 0.38) {
        const rp = (p - 0.38) / 0.62;
        drawPixelStarBurst(ctx, dst.x, dy0, 6, 4 + rp * 18, '#f8e060', rp * 2);
      }
      break;
    }

    case 'weapon_flame': {
      // Billowing pixel flame cone from weapon nozzle to target
      for (let i = 0; i < 16; i++) {
        const ip = clamp(p * 1.4 - i * 0.04, 0, 1);
        const fx = lerp(src.x + dir * 16, dst.x, ip);
        const fy = lerp(sy0, dy0, ip) + Math.sin(i * 2.9 + sec * 18) * (2 + ip * 9) - ip * 3;
        const r = Math.max(2, Math.round((2 + (i % 3) * 2) * (0.6 + ip * 0.9) * (1 - p * 0.4)));
        const col = i % 3 === 0 ? '#fff060' : i % 2 === 0 ? '#f88020' : '#e03020';
        drawPixelEllipse(ctx, fx, fy, r, r, col);
      }
      break;
    }

    case 'weapon_taser': {
      // Jagged cyan-yellow electric arc between shooter & target
      const segs = 7;
      let px = src.x + dir * 16;
      let py = sy0;
      for (let i = 1; i <= segs; i++) {
        const t = i / segs;
        const nx = lerp(src.x + dir * 16, dst.x, t);
        const ny = lerp(sy0, dy0, t) + (i < segs ? Math.sin(sec * 70 + i * 5) * 9 : 0);
        drawPixelLine(ctx, px, py, nx, ny, '#40e8ff', 3);
        drawPixelLine(ctx, px, py, nx, ny, '#fff8a0', 1);
        px = nx; py = ny;
      }
      drawPixelStarBurst(ctx, dst.x, dy0, 6, 4 + p * 16, '#60f0ff', p * 4);
      break;
    }

    case 'weapon_railgun': {
      // Charging orb + full-row high-energy electric plasma beam!
      const beamY = Math.round(lerp(sy0, dy0, 0.5));
      if (p < 0.28) {
        const cr = Math.round(2 + (p / 0.28) * 7);
        drawPixelEllipse(ctx, src.x + dir * 18, sy0, cr, cr, '#40e0ff');
        drawPixelEllipse(ctx, src.x + dir * 18, sy0, Math.max(1, cr - 2), Math.max(1, cr - 2), '#ffffff');
      } else {
        const fade = 1 - (p - 0.28) / 0.72;
        const bh = Math.max(2, Math.round(fade * 10));
        ctx.fillStyle = '#2098e8';
        ctx.fillRect(0, beamY - Math.round(bh / 2) - 2, GBA_W, bh + 4);
        ctx.fillStyle = '#58f0ff';
        ctx.fillRect(0, beamY - Math.round(bh / 2), GBA_W, bh);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, beamY - 1, GBA_W, Math.max(1, Math.round(bh / 3)));
        drawPixelStarBurst(ctx, dst.x, beamY, 8, 6 + (1 - fade) * 20, '#80f8ff', p * 3);
      }
      break;
    }

    case 'weapon_rpg': {
      // Smoking rocket arc + expanding pixel mushroom blast
      if (p < 0.52) {
        const t = p / 0.52;
        const rx = lerp(src.x + dir * 14, dst.x, t);
        const ry = lerp(sy0 - 4, dy0, t) - Math.sin(t * Math.PI) * 22;
        // Smoke trail puffs
        for (let k = 1; k <= 5; k++) {
          const tt = Math.max(0, t - k * 0.08);
          const sxp = lerp(src.x + dir * 14, dst.x, tt);
          const syp = lerp(sy0 - 4, dy0, tt) - Math.sin(tt * Math.PI) * 22;
          drawPixelEllipse(ctx, sxp, syp, 2 + (k % 2), 2 + (k % 2), '#c8c8c0');
        }
        ctx.fillStyle = '#e03020';
        ctx.fillRect(Math.round(rx - 4), Math.round(ry - 2), 8, 4);
        ctx.fillStyle = '#fff080';
        ctx.fillRect(Math.round(rx - dir * 6), Math.round(ry - 1), 3, 2);
      } else {
        const ep = (p - 0.52) / 0.48;
        const r = Math.round(6 + easeOutCubic(ep) * 26);
        drawPixelEllipse(ctx, dst.x, dy0 + 4, r, Math.round(r * 0.8), '#d84020');
        drawPixelEllipse(ctx, dst.x, dy0 - 2, Math.round(r * 0.72), Math.round(r * 0.68), '#f89828');
        drawPixelEllipse(ctx, dst.x, dy0 - 5, Math.round(r * 0.45), Math.round(r * 0.45), '#fff890');
        // Mushroom cap stem
        ctx.fillStyle = '#f8a030';
        ctx.fillRect(Math.round(dst.x - 4), Math.round(dy0 + 4), 8, Math.round(10 * (1 - ep * 0.4)));
      }
      break;
    }

    case 'weapon_katana': {
      // Diagonal razor steel slash arc + glint cross
      const t = easeOutCubic(clamp(p * 1.6, 0, 1));
      const x0 = dst.x + 22;
      const y0 = dy0 - 22;
      const x1 = lerp(x0, dst.x - 22, t);
      const y1 = lerp(y0, dy0 + 22, t);
      drawPixelLine(ctx, x0, y0, x1, y1, '#182028', 5);
      drawPixelLine(ctx, x0, y0, x1, y1, '#b8d8f0', 3);
      drawPixelLine(ctx, x0, y0, x1, y1, '#ffffff', 1);
      if (p > 0.35) {
        const gp = (p - 0.35) / 0.65;
        drawPixelStarBurst(ctx, dst.x, dy0, 4, 4 + gp * 16, '#f8f8f0', gp);
      }
      break;
    }

    case 'weapon_melee': {
      // Crisp pixel impact star burst + kinetic rings
      const r = Math.round(4 + easeOutCubic(p) * 18);
      drawPixelEllipse(ctx, dst.x, dy0, r, Math.round(r * 0.7), '#f8f0a0');
      drawPixelEllipse(ctx, dst.x, dy0, Math.max(1, r - 4), Math.max(1, Math.round(r * 0.7) - 3), '#e85838');
      drawPixelStarBurst(ctx, dst.x, dy0, 8, r + 4, '#fff890', p * 2);
      break;
    }

    case 'pole_spear': {
      const t = easeOutCubic(Math.min(1, p * 1.4));
      const px = lerp(src.x + dir * 10, dst.x - dir * 6, t);
      const py = lerp(sy0, dy0, t);
      drawPixelLine(ctx, px - dir * 24, py + dir * 4, px + dir * 12, py - dir * 2, INK, 5);
      drawPixelLine(ctx, px - dir * 24, py + dir * 4, px + dir * 12, py - dir * 2, '#d8e4ec', 3);
      drawPixelLine(ctx, px - dir * 20, py + dir * 3, px + dir * 10, py - dir * 2, '#ffffff', 1);
      if (p > 0.45) {
        const rp = (p - 0.45) / 0.55;
        drawPixelStarBurst(ctx, dst.x, dy0, 6, 4 + rp * 18, '#80e0ff', rp * 2);
      }
      break;
    }

    case 'hyperfocus': {
      for (let i = 0; i < 3; i++) {
        const lp = clamp((p - i * 0.16) / 0.7, 0, 1);
        if (lp <= 0) continue;
        const r = Math.round(8 + lp * 24);
        ctx.strokeStyle = i % 2 === 0 ? '#8088f8' : '#f8d840';
        ctx.lineWidth = 2;
        ctx.strokeRect(Math.round(src.x - r), Math.round(sy0 - r * 0.6), r * 2, Math.round(r * 1.2));
      }
      drawPixelStarBurst(ctx, src.x, sy0, 8, 6 + p * 18, '#f8e050', p * 3);
      break;
    }

    case 'roundhouse_kick': {
      const a0 = -Math.PI * 0.8 + p * Math.PI * 1.4;
      for (let i = 0; i < 10; i++) {
        const a = a0 - i * 0.22;
        const ax = Math.round(dst.x + Math.cos(a) * 18);
        const ay = Math.round(dy0 + Math.sin(a) * 12);
        ctx.fillStyle = i % 2 === 0 ? '#f060a8' : '#f8d840';
        ctx.fillRect(ax - 2, ay - 2, 4, 4);
      }
      drawPixelStarBurst(ctx, dst.x, dy0, 6, 4 + p * 18, '#f880c0', p * 2.5);
      break;
    }

    case 'frisbee_throw': {
      const t = easeInOutQuad(Math.min(1, p * 1.2));
      const mx = (src.x + dst.x) * 0.5;
      const my = Math.min(sy0, dy0) - 34;
      const fx = (1 - t) * (1 - t) * src.x + 2 * (1 - t) * t * mx + t * t * dst.x;
      const fy = (1 - t) * (1 - t) * sy0 + 2 * (1 - t) * t * my + t * t * dy0;
      drawPixelEllipse(ctx, fx, fy, 8, 3, INK);
      drawPixelEllipse(ctx, fx, fy, 7, 2, '#30d8f0');
      ctx.fillStyle = '#f8e040';
      ctx.fillRect(Math.round(fx - 3), Math.round(fy - 1), 6, 2);
      if (p > 0.65) drawPixelStarBurst(ctx, dst.x, dy0, 6, 4 + (p - 0.65) * 32, '#40e8ff', p * 3);
      break;
    }

    case 'dumbbell_hurl': {
      const t = Math.min(1, p * 1.22);
      const dx = lerp(src.x, dst.x, t);
      const dy = lerp(sy0 - 6, dy0, t) - Math.sin(t * Math.PI) * 38;
      if (t < 1) {
        ctx.save();
        ctx.translate(Math.round(dx), Math.round(dy));
        ctx.rotate(t * Math.PI * 4);
        ctx.fillStyle = '#708090'; ctx.fillRect(-6, -1, 12, 2);
        ctx.fillStyle = INK; ctx.fillRect(-9, -5, 5, 10); ctx.fillRect(4, -5, 5, 10);
        ctx.fillStyle = '#384450'; ctx.fillRect(-8, -4, 3, 8); ctx.fillRect(5, -4, 3, 8);
        ctx.restore();
      } else {
        drawPixelStarBurst(ctx, dst.x, dy0 + 6, 7, 6 + (p - 0.8) * 40, '#f8c040', p * 2);
      }
      break;
    }

    case 'headlock': {
      const gap = lerp(22, 6, easeInOutQuad(Math.min(1, p * 1.5)));
      ctx.fillStyle = '#f07828';
      ctx.fillRect(Math.round(dst.x - gap - 4), Math.round(dy0 - 10), 4, 20);
      ctx.fillRect(Math.round(dst.x + gap), Math.round(dy0 - 10), 4, 20);
      drawPixelStarBurst(ctx, dst.x, dy0, 4, 4 + p * 12, '#60d0f8', p);
      break;
    }

    case 'intimidate': {
      for (let i = 0; i < 3; i++) {
        const lp = clamp((p - i * 0.14) / 0.7, 0, 1);
        if (lp <= 0) continue;
        const xWave = Math.round(lerp(src.x + dir * 12, dst.x, lp));
        const yWave = Math.round(lerp(sy0, dy0, lp));
        ctx.fillStyle = i % 2 === 0 ? '#e03030' : '#f89828';
        ctx.fillRect(xWave - 2, yWave - 10, 4, 20);
      }
      drawPixelStarBurst(ctx, dst.x, dy0 - 6, 6, 5 + p * 14, '#f04040', -p * 2);
      break;
    }

    case 'freekick': {
      const t = easeInOutQuad(Math.min(1, p * 1.2));
      const mx = (src.x + dst.x) * 0.5;
      const my = Math.min(sy0, dy0) - 32;
      const bx = (1 - t) * (1 - t) * src.x + 2 * (1 - t) * t * mx + t * t * dst.x;
      const by = (1 - t) * (1 - t) * sy0 + 2 * (1 - t) * t * my + t * t * dy0;
      for (let k = 1; k <= 4; k++) {
        const tt = Math.max(0, t - k * 0.06);
        const fx = (1 - tt) * (1 - tt) * src.x + 2 * (1 - tt) * tt * mx + tt * tt * dst.x;
        const fy = (1 - tt) * (1 - tt) * sy0 + 2 * (1 - tt) * tt * my + tt * tt * dy0;
        drawPixelEllipse(ctx, fx, fy, 5 - k, 5 - k, '#f88028');
      }
      drawPixelEllipse(ctx, bx, by, 5, 5, INK);
      drawPixelEllipse(ctx, bx, by, 4, 4, '#f8f8f0');
      ctx.fillStyle = INK; ctx.fillRect(Math.round(bx - 1), Math.round(by - 1), 2, 2);
      if (p > 0.72) drawPixelStarBurst(ctx, dst.x, dy0, 6, 4 + (p - 0.72) * 38, '#f8e050', p);
      break;
    }

    case 'electric': {
      // Twin classic GBA jagged thunderbolts down onto target
      for (let b = 0; b < 2; b++) {
        let lx = dst.x + (b === 0 ? -8 : 8);
        let ly = 0;
        for (let seg = 1; seg <= 6; seg++) {
          const nx = dst.x + Math.sin(sec * 65 + seg * 7 + b) * 10;
          const ny = Math.round((dy0 / 6) * seg);
          drawPixelLine(ctx, lx, ly, nx, ny, INK, 4);
          drawPixelLine(ctx, lx, ly, nx, ny, b === 0 ? '#f8e040' : '#ffffff', 2);
          lx = nx; ly = ny;
        }
      }
      drawPixelStarBurst(ctx, dst.x, dy0, 6, 5 + p * 18, '#f8e040', p * 3);
      break;
    }

    case 'water': {
      const reach = easeOutCubic(Math.min(1, p * 1.45));
      const ex = lerp(src.x, dst.x, reach);
      const ey = lerp(sy0, dy0, reach);
      drawPixelLine(ctx, src.x, sy0, ex, ey, '#1878d8', 7);
      drawPixelLine(ctx, src.x, sy0, ex, ey, '#58c8f8', 4);
      drawPixelLine(ctx, src.x, sy0, ex, ey, '#e8f8ff', 1);
      if (p > 0.35) drawPixelStarBurst(ctx, dst.x, dy0, 8, 5 + (p - 0.35) * 26, '#78d8f8', p * 2.5);
      break;
    }

    case 'fire': {
      for (let i = 0; i < 12; i++) {
        const ip = clamp(p * 1.35 - i * 0.04, 0, 1);
        const fx = lerp(src.x, dst.x, ip) + Math.sin(i * 2.4 + sec * 12) * 6 * ip;
        const fy = lerp(sy0, dy0, ip) + Math.cos(i * 3.1) * 5 * ip - ip * 4;
        const r = Math.max(2, Math.round((4 + (i % 3)) * (1 - ip * 0.3)));
        drawPixelEllipse(ctx, fx, fy, r, r, i % 3 === 0 ? '#fff060' : i % 2 === 0 ? '#f88020' : '#e03020');
      }
      break;
    }

    case 'grass': {
      const vp = easeOutCubic(Math.min(1, p * 1.4));
      for (let v = -1; v <= 1; v++) {
        const ex = lerp(src.x, dst.x, vp);
        const ey = lerp(sy0, dy0, vp) + v * Math.sin(p * Math.PI) * 14;
        drawPixelLine(ctx, src.x, sy0, ex, ey, '#185820', 4);
        drawPixelLine(ctx, src.x, sy0, ex, ey, v === 0 ? '#78e860' : '#30a840', 2);
      }
      drawPixelStarBurst(ctx, dst.x, dy0, 7, 4 + p * 18, '#68e860', p * 4);
      break;
    }

    case 'shadow_psy': {
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + p * 8;
        const r = 18 * (1 - p * 0.45);
        drawPixelEllipse(ctx, dst.x + Math.cos(a) * r, dy0 + Math.sin(a) * r * 0.65, 3, 3, k % 2 === 0 ? '#a850e8' : '#e878f8');
      }
      drawPixelStarBurst(ctx, dst.x, dy0, 6, 4 + p * 18, '#d078f8', -p * 2);
      break;
    }

    case 'sleep_song': {
      for (let i = 0; i < 6; i++) {
        const t = clamp(p * 1.2 - i * 0.08, 0, 1);
        const nx = Math.round(lerp(src.x, dst.x, t));
        const ny = Math.round(lerp(sy0, dy0, t) - Math.sin(t * Math.PI * 3 + i) * 10);
        ctx.fillStyle = i % 2 === 0 ? '#f078b8' : '#c088f8';
        ctx.fillRect(nx - 2, ny, 4, 3);
        ctx.fillRect(nx + 1, ny - 6, 1, 6);
        ctx.fillRect(nx + 1, ny - 6, 3, 2);
      }
      break;
    }

    case 'brawl_slap':
    case 'gun_precision': {
      if (key === 'gun_precision') {
        const rad = Math.round(lerp(18, 7, easeOutCubic(Math.min(1, p * 1.4))));
        ctx.strokeStyle = '#e83830';
        ctx.lineWidth = 1;
        ctx.strokeRect(Math.round(dst.x - rad), Math.round(dy0 - rad), rad * 2, rad * 2);
        if (p > 0.35) drawPixelLine(ctx, src.x, sy0, dst.x, dy0, '#f8e050', 2);
      } else {
        drawPixelStarBurst(ctx, dst.x - 5, dy0 - 3, 5, 4 + p * 14, '#f8e040', p * 2);
        if (p > 0.25) drawPixelStarBurst(ctx, dst.x + 6, dy0 + 3, 5, 4 + (p - 0.25) * 18, '#f05040', -p * 2);
      }
      break;
    }

    case 'coin_rain': {
      for (let i = 0; i < 10; i++) {
        const t = clamp(p * 1.3 - (i % 4) * 0.08, 0, 1);
        const cx = Math.round(dst.x + (i - 4.5) * 6);
        const cy = Math.round(lerp(6, dy0 + 12, easeInOutQuad(t)));
        ctx.fillStyle = INK; ctx.fillRect(cx - 2, cy - 3, 4, 6);
        ctx.fillStyle = '#f8d030'; ctx.fillRect(cx - 1, cy - 2, 2, 4);
      }
      break;
    }

    case 'heal_buff': {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + p * 3;
        const my = Math.round(src.y - 6 - p * 34 - (i % 3) * 4);
        const mx = Math.round(src.x + Math.cos(a) * 16);
        ctx.fillStyle = i % 2 === 0 ? '#48e878' : '#fff088';
        ctx.fillRect(mx - 1, my - 2, 2, 4);
        ctx.fillRect(mx - 2, my - 1, 4, 2);
      }
      break;
    }

    case 'pokeball_capture': {
      const isSuper = anim.ballKey === 'superball';
      const wobbles = anim.wobbles ?? 3;
      const caught = Boolean(anim.caught);
      let bx = ENEMY_POS.x;
      let by = ENEMY_POS.y - 6;
      let angle = 0;

      if (p < 0.26) {
        const t = p / 0.26;
        bx = lerp(PLAYER_POS.x + 12, ENEMY_POS.x, t);
        by = lerp(PLAYER_POS.y - 32, ENEMY_POS.y - 24, t) - Math.sin(t * Math.PI) * 38;
        angle = t * Math.PI * 4.5;
        drawPixelPokeball(ctx, bx, by, 5, isSuper, angle);
      } else if (p < 0.40) {
        // Open white flash + red pull-in pixel particles
        const t = (p - 0.26) / 0.14;
        const flashR = Math.round(18 * (1 - t * 0.45));
        drawPixelEllipse(ctx, ENEMY_POS.x, ENEMY_POS.y - 18, flashR, flashR, 'rgba(255,255,248,0.85)');
        drawPixelStarBurst(ctx, ENEMY_POS.x, ENEMY_POS.y - 18, 8, Math.round(20 * (1 - t)), '#f04040', t * 3);
        drawPixelPokeball(ctx, ENEMY_POS.x, ENEMY_POS.y - 26, 5, isSuper, 0);
      } else if (p < 0.54) {
        const t = (p - 0.40) / 0.14;
        const bounce = Math.abs(Math.sin(t * Math.PI * 2)) * (1 - t) * 14;
        by = lerp(ENEMY_POS.y - 26, ENEMY_POS.y - 5, Math.min(1, t * 1.4)) - bounce;
        drawPixelPokeball(ctx, bx, by, 5, isSuper, 0);
      } else if (p < 0.86) {
        const t = (p - 0.54) / 0.32;
        const wobbleIdx = t * wobbles;
        const phase = wobbleIdx % 1;
        angle = phase < 0.4 ? Math.sin(phase / 0.4 * Math.PI * 2) * 0.45 : 0;
        drawPixelPokeball(ctx, bx, ENEMY_POS.y - 5, 5, isSuper, angle);
        if (phase < 0.25) {
          ctx.fillStyle = '#f8e880';
          ctx.fillRect(Math.round(bx - 8), Math.round(ENEMY_POS.y - 11), 2, 1);
          ctx.fillRect(Math.round(bx + 7), Math.round(ENEMY_POS.y - 11), 2, 1);
        }
      } else {
        const t = (p - 0.86) / 0.14;
        if (caught) {
          drawPixelPokeball(ctx, bx, ENEMY_POS.y - 5, 5, isSuper, 0);
          drawPixelStarBurst(ctx, bx, ENEMY_POS.y - 10, 8, 5 + t * 18, '#f8d840', t * 2);
        } else {
          drawPixelEllipse(ctx, bx, ENEMY_POS.y - 10, Math.round(6 + t * 22), Math.round(6 + t * 22), `rgba(255,255,248,${1 - t})`);
          drawPixelStarBurst(ctx, bx, ENEMY_POS.y - 10, 8, 5 + t * 22, '#e84038', -t * 3);
        }
      }
      break;
    }

    case 'pokeball_bounce': {
      const isSuper = anim.ballKey === 'superball';
      if (p < 0.48) {
        const t = p / 0.48;
        const bx = lerp(PLAYER_POS.x + 12, ENEMY_POS.x - 4, t);
        const by = lerp(PLAYER_POS.y - 32, ENEMY_POS.y - 26, t) - Math.sin(t * Math.PI) * 24;
        drawPixelPokeball(ctx, bx, by, 5, isSuper, t * Math.PI * 5);
      } else {
        const t = (p - 0.48) / 0.52;
        if (t < 0.45) drawPixelStarBurst(ctx, ENEMY_POS.x - 4, ENEMY_POS.y - 26, 5, 3 + t * 20, '#f8d840', t * 2);
        const bx = ENEMY_POS.x - 4 - easeOutCubic(t) * 42;
        const by = ENEMY_POS.y - 26 - Math.sin(t * Math.PI) * 20 + t * t * 18;
        drawPixelPokeball(ctx, bx, by, 5, isSuper, -t * Math.PI * 6);
      }
      break;
    }

    case 'switch_swap': {
      const cx = anim.targetSide === 'enemy' ? ENEMY_POS.x : PLAYER_POS.x;
      const cy = anim.targetSide === 'enemy' ? ENEMY_POS.y : PLAYER_POS.y;
      const bw = Math.round(Math.sin(p * Math.PI) * 24);
      ctx.fillStyle = `rgba(80, 210, 255, ${0.7 * Math.sin(p * Math.PI)})`;
      ctx.fillRect(Math.round(cx - bw / 2), 0, bw, cy + 4);
      drawPixelStarBurst(ctx, cx, cy - 16, 6, 4 + p * 18, '#f8e050', p * 2);
      break;
    }

    default: {
      const t = easeInOutQuad(Math.min(1, p * 1.3));
      const color = anim.color || '#f8d840';
      const px = lerp(src.x, dst.x, t);
      const py = lerp(sy0, dy0, t) - Math.sin(t * Math.PI) * 14;
      if (t < 1) {
        drawPixelEllipse(ctx, px, py, 5, 5, INK);
        drawPixelEllipse(ctx, px, py, 4, 4, color);
      }
      if (p > 0.55) {
        drawPixelStarBurst(ctx, dst.x, dy0, 6, 4 + (p - 0.55) * 34, color, p * 2);
      }
      break;
    }
  }

  ctx.restore();
}

// =========================================================================
// MAIN EXPORT: launchPokemonGbaBattle
// =========================================================================

export function launchPokemonGbaBattle(container, player, options = {}, deps = {}, onFinish = () => {}) {
  ensureGbaStyles();
  ensurePokemonState(player);

  const mode = options?.mode === 'gang_battle' ? 'gang_battle' : options?.mode === 'trainer' ? 'trainer' : 'wild';
  const biome = options?.biome || ARENA_TO_BIOME[options?.arena] || 'park';
  const biomeLabel = options?.biomeLabel || '';
  const rawFaction = options?.faction || 'police';
  const faction = rawFaction === 'polizei' ? 'police' : rawFaction;
  const hotelBuff = mode === 'gang_battle' ? getHotelGangBuff(player) : null;
  const sound = deps.sound || null;
  const weaponsCatalog = deps.weaponsCatalog || null;
  const onHudSync = typeof deps.onHudSync === 'function' ? deps.onHudSync : null;
  const hasHostAbort = Boolean(deps.hasHostAbort);
  const gangCatalogRef = deps.gangCatalog || GANG_CATALOG;

  // Build player party (pass weapon info to Subagent A's builder if supported)
  let rawParty = [];
  try {
    const built = buildPlayerBattleParty(player, gangCatalogRef, hotelBuff, {
      equippedWeapon: player?.equippedWeapon || 'faust',
      ownedWeapons: player?.ownedWeapons || [],
      weaponsCatalog,
      hirn: player?.hirn ?? 55,
    });
    if (Array.isArray(built) && built.length > 0) rawParty = built;
  } catch {
    rawParty = [];
  }
  if (rawParty.length === 0) {
    const fallbackId = player?.id === 'prollo' ? 'prollo' : 'mausi';
    const isTobi = fallbackId === 'prollo';
    rawParty = [{
      uid: `player:${fallbackId}`,
      id: fallbackId,
      kind: 'player',
      name: isTobi ? 'Tobi' : 'Anni',
      shortName: isTobi ? 'Tobi' : 'Anni',
      roleLabel: 'BOSS',
      level: 5,
      hp: 110,
      maxHp: 110,
      atk: 26,
      def: 20,
      spd: 22,
      type: isTobi ? 'Kampf' : 'Psycho',
      moves: isTobi
        ? [
            { id: 'hantel', name: 'Hantel-Schleuder', type: 'Kampf', power: 43, ap: 10, maxAp: 10, anim: 'dumbbell_hurl' },
            { id: 'schwitz', name: 'Schwitzkasten', type: 'Kampf', power: 29, ap: 14, maxAp: 14, anim: 'headlock', mercy: true },
            { id: 'einschuech', name: 'Einschüchtern', type: 'Street', power: 0, ap: 12, maxAp: 12, anim: 'intimidate', status: 'par' },
            { id: 'freistoss', name: 'Freistoß', type: 'Street', power: 46, ap: 10, maxAp: 10, anim: 'freekick' },
          ]
        : [
            { id: 'pole', name: 'Pole-Speerstoß', type: 'Kampf', power: 35, ap: 12, maxAp: 12, anim: 'pole_spear' },
            { id: 'hyper', name: 'Hyperfokus', type: 'Psycho', power: 0, ap: 10, maxAp: 10, anim: 'hyperfocus', selfBuff: { atkStage: 2, accBoost: true, nextMercy1Hp: true } },
            { id: 'roundhouse', name: 'Roundhouse Kick', type: 'Kampf', power: 44, ap: 10, maxAp: 10, anim: 'roundhouse_kick', status: 'par' },
            { id: 'frisbee', name: 'Frisbee-Wurf', type: 'Street', power: 27, ap: 15, maxAp: 15, anim: 'frisbee_throw' },
          ],
    }];
  }

  const equippedWeapon = player?.equippedWeapon && player.equippedWeapon !== 'faust' ? player.equippedWeapon : null;

  const team = rawParty.map((f) => {
    const norm = makeFighterDefaults(f, 'player', gangCatalogRef);
    if (norm.kind === 'player' && (norm.id === 'prollo' || norm.id === 'mausi')) {
      const heroRef = norm.id === player?.id ? player : f;
      norm.outfitId = heroRef?.outfitId || '';
      if (norm.id === player?.id && equippedWeapon) {
        norm.weaponId = equippedWeapon;
        // Apply weapon move slot rule ONLY if Subagent A's builder hasn't already injected it:
        // Tobi slot 2 (Einschüchtern) / Anni slot 3 (Frisbee-Wurf)
        const alreadyHasWeaponMove = norm.moves.some((m) => m.isWeaponMove || m.weaponId);
        if (!alreadyHasWeaponMove) {
          const wMove = getWeaponMove(equippedWeapon, weaponsCatalog, player?.hirn ?? 55);
          if (wMove) {
            const slotIdx = norm.id === 'prollo' ? 2 : 3;
            while (norm.moves.length <= slotIdx) {
              norm.moves.push({ ...wMove });
            }
            norm.moves[slotIdx] = wMove;
          }
        }
      }
    }
    if (norm.kind === 'pokemon') {
      const displayName = getPokemonDisplayName(player, norm.id);
      norm.name = displayName;
      norm.shortName = displayName;
      const eff = getEffectivePokemonStats(player, norm.id);
      norm.level = norm.level || eff.level;
      norm.xp = eff.xp;
      norm.nextXp = eff.nextXp;
      preloadGbaPokemonSprite(norm.id);
    }
    return norm;
  });

  // Restore persisted battle HP
  if (player.pokemonBattleHp && typeof player.pokemonBattleHp === 'object') {
    for (const f of team) {
      const saved = player.pokemonBattleHp[f.uid];
      if (saved != null && Number.isFinite(Number(saved))) {
        f.hp = clamp(Math.round(Number(saved)), 0, f.maxHp);
        f.displayHp = f.hp;
      }
    }
  }
  let activeIdx = team.findIndex((f) => f.hp > 0);
  if (activeIdx < 0) {
    activeIdx = 0;
    team[0].hp = Math.max(1, Math.round(team[0].maxHp * 0.5));
    team[0].displayHp = team[0].hp;
  }
  team[activeIdx].participated = true;

  // Build enemy encounter
  let rawEncounter = null;
  try {
    rawEncounter = buildEnemyEncounter({
      mode,
      pokeId: options?.pokeId || 'pikachu',
      biome,
      biomeLabel,
      encounterName: options?.encounterName || '',
      faction,
      severity: options?.severity || 2,
      enemyCount: options?.enemyCount,
      playerLevel: team[activeIdx]?.level || 1,
      weaponsCatalog,
      forceJackpot: Boolean(options?.forceJackpot),
      title: options?.title || '',
    });
  } catch {
    rawEncounter = null;
  }

  let enemyList = [];
  let encounterTitle = options?.title || options?.encounterName || '';
  const rawJackpots = Array.isArray(rawEncounter?.jackpotEnemies) ? rawEncounter.jackpotEnemies : [];
  const rawJpUids = new Set(rawJackpots.map((j) => j?.uid).filter(Boolean));
  if (Array.isArray(rawEncounter)) {
    enemyList = rawEncounter;
  } else if (rawEncounter && Array.isArray(rawEncounter.enemies || rawEncounter.team || rawEncounter.fighters || rawEncounter.enemyTeam)) {
    enemyList = rawEncounter.enemies || rawEncounter.team || rawEncounter.fighters || rawEncounter.enemyTeam;
    encounterTitle = encounterTitle || rawEncounter.encounterName || rawEncounter.trainerName || rawEncounter.title || '';
  } else if (rawEncounter && typeof rawEncounter === 'object' && (rawEncounter.id || rawEncounter.name)) {
    enemyList = [rawEncounter];
    encounterTitle = encounterTitle || rawEncounter.name || '';
  }
  if (enemyList.length === 0) {
    const def = POKEMON_CATALOG[options?.pokeId] || POKEMON_CATALOG.pikachu;
    enemyList = [{
      uid: `wild:${def.id}`,
      id: def.id,
      kind: 'pokemon',
      name: def.name,
      shortName: def.name,
      level: 4,
      hp: def.hp,
      maxHp: def.hp,
      atk: def.atk,
      def: 16,
      spd: 18,
      type: def.type,
      typeColor: def.typeColor,
      moves: [{ id: 'sig', name: def.moveName, type: def.type, power: 40, ap: 15, maxAp: 15 }],
    }];
  }

  const enemyTeam = enemyList.map((f) => {
    const norm = makeFighterDefaults(f, 'enemy', gangCatalogRef);
    if (norm.kind === 'pokemon') preloadGbaPokemonSprite(norm.id);
    return norm;
  });
  const jackpotEnemies = enemyTeam.filter((f) => f.isJackpot || rawJpUids.has(f.uid));
  let enemyIdx = 0;

  // State
  let menuView = 'root'; // 'root' | 'moves' | 'bag' | 'team' | 'forced_switch'
  let cursorIdx = 0;
  let busy = false;
  let finished = false;
  let destroyed = false;
  let surrenderOpen = false;
  let negotiateIdx = 0;
  let surrendered = false;
  let surrenderChoice = null;
  let jackpotKills = 0;
  let bonusCash = 0;
  let lootedWeapons = [];
  let anim = null;
  let lastAnim = null;
  let introTimer = 0;
  let screenShake = 0;
  let floatingPopups = [];
  let paydayCash = 0;
  let xpAwards = [];
  let msgMain = '';
  let msgSub = '';
  let finalPayload = null;
  let rafId = 0;
  let lastTs = 0;
  let sec = 0;
  let onFinishCalled = false;
  const timers = new Set();

  function spawnPopup(x, y, text, color = '#f8f8f0') {
    floatingPopups.push({ x: Math.round(x), y: Math.round(y), text, color, age: 0, life: 0.9 });
  }

  function schedule(fn, ms) {
    const id = setTimeout(() => {
      timers.delete(id);
      if (!destroyed) fn();
    }, ms);
    timers.add(id);
    return id;
  }

  function getActive() { return team[activeIdx] || team[0]; }
  function getEnemy() { return enemyTeam[enemyIdx] || enemyTeam[0]; }
  function getPlayerHpSnapshot() {
    const pf = team.find((f) => f.kind === 'player') || team[0];
    const playerHpRatio = clamp(pf.hp / Math.max(1, pf.maxHp), 0, 1);
    const playerHpAfter = Math.max(0, Math.round((player?.maxHp || 100) * playerHpRatio));
    return { playerHpRatio, playerHpAfter };
  }
  function getCatchChance(ballKey) {
    if (mode !== 'wild') return 0;
    const e = getEnemy();
    try {
      return normalizeCatchPct(computeGbaCatchChance({ pokeId: e.id, hp: e.hp, maxHp: e.maxHp, ballKey, status: e.status }));
    } catch {
      const hpRatio = e.hp / Math.max(1, e.maxHp);
      const base = ballKey === 'superball' ? 68 : 44;
      return clamp(Math.round(base + (1 - hpRatio) * 35), 5, 99);
    }
  }
  function getMedikitCount() { return Math.max(0, Math.floor(Number(player.medikits ?? 0))); }
  function getBallCount(ballKey) { return Math.max(0, Math.floor(Number(player.pokeballs?.[ballKey] ?? 0))); }
  function persistTeamHp() {
    if (!player || typeof player !== 'object') return;
    if (!player.pokemonBattleHp || typeof player.pokemonBattleHp !== 'object') player.pokemonBattleHp = {};
    for (const f of team) player.pokemonBattleHp[f.uid] = Math.max(0, Math.round(f.hp));
  }
  function awardXpToTeam(xpGain) {
    const pokeIds = team.filter((f) => f.kind === 'pokemon' && f.participated && player.pokemonBox?.includes(f.id)).map((f) => f.id);
    if (pokeIds.length === 0) return [];
    const results = awardPokemonBattleXp(player, pokeIds, xpGain);
    for (const res of results) {
      const member = team.find((f) => f.kind === 'pokemon' && f.id === res.pokeId);
      if (member) {
        member.level = res.newLevel;
        member.xp = res.xp;
        member.nextXp = res.nextXp;
      }
    }
    return results;
  }
  function formatXpDetails(awards) {
    if (!Array.isArray(awards) || awards.length === 0) return '';
    return awards.map((a) => `${a.name}: ${a.leveledUp ? `Lv.${a.newLevel}!` : `Lv.${a.newLevel} (${a.xp}/${a.nextXp} EP)`}`).join(' · ');
  }
  function getShellBadges() {
    const pCnt = getBallCount('pokeball');
    const sCnt = getBallCount('superball');
    const list = [
      {
        icon: mode === 'wild' ? '🌿' : mode === 'gang_battle' ? '🥊' : '🏆',
        label: mode === 'wild' ? 'Wild-Kampf' : mode === 'gang_battle' ? 'Bandenkampf' : 'Trainer-Duell',
        tone: mode === 'wild' ? 'win' : mode === 'gang_battle' ? 'loss' : 'accent',
      },
      { label: `🔴 ${pCnt} · 🔵 ${sCnt}`, tone: 'dark' },
    ];
    if (biomeLabel) list.push({ label: biomeLabel });
    return list;
  }
  function callFinishOnce(payload) {
    if (onFinishCalled) return;
    onFinishCalled = true;
    persistTeamHp();
    cleanup();
    onFinish(payload);
  }
  function abortBattle() {
    if (finished) {
      callFinishOnce(finalPayload || { won: false, caught: false, fled: true, aborted: true, paydayCash, xpAwards });
      return;
    }
    const basePayload = {
      won: false, caught: false, fled: true, aborted: true,
      pokeId: getEnemy().id, paydayCash, xpAwards, summary: 'Kampf abgebrochen.',
    };
    if (mode === 'gang_battle') {
      const hpSnap = getPlayerHpSnapshot();
      callFinishOnce({
        ...basePayload, wonFight: false, battleStyle: 'gba_pokemon',
        surrendered: false, surrenderChoice: null,
        playerHpRatio: hpSnap.playerHpRatio, playerHpAfter: hpSnap.playerHpAfter,
        faction, jackpotKills: 0, bonusCash: 0, lootedWeapons: [],
      });
      return;
    }
    callFinishOnce(basePayload);
  }

  // Mount shell
  container.innerHTML = '';
  const initialEnemy = getEnemy();
  const shellTitle = mode === 'wild'
    ? `⚔️ Wildes ${initialEnemy.name} erscheint!`
    : mode === 'gang_battle'
      ? `⚔️ ${encounterTitle || 'Bandenkampf'}`
      : `⚔️ ${encounterTitle || 'GBA-Trainer-Duell'}`;

  const shell = mountComicStageShell(container, {
    title: shellTitle,
    subtitle: mode === 'wild'
      ? 'Schwäche das Ziel für eine höhere Fangchance oder wirf direkt einen Ball.'
      : mode === 'gang_battle'
        ? 'Besiege alle Gegner im Retro-GBA-Bandenkampf oder verhandle [R].'
        : 'Besiege alle gegnerischen Kämpfer im Team-Duell!',
    badges: getShellBadges(),
    controlsHint: mode === 'gang_battle'
      ? 'Pfeile/WASD · Enter/Z/Space · 1–4 Attacken · R Aufgeben · X/ESC Zurück'
      : 'Pfeile/WASD · Enter/Z/Space · 1–4 Attacken · X/ESC Zurück',
    accent: mode === 'wild' ? '#22c55e' : mode === 'gang_battle' ? '#ef4444' : '#f59e0b',
    onAbort: abortBattle,
    hasHostAbort,
  });

  // Surrender button in header (gang_battle)
  let elSurrenderBtn = null;
  if (mode === 'gang_battle') {
    const headerRight = shell.headerEl.querySelector('.comic-shell-header-right');
    if (headerRight) {
      elSurrenderBtn = document.createElement('button');
      elSurrenderBtn.type = 'button';
      elSurrenderBtn.className = 'btn btn-amber';
      elSurrenderBtn.id = 'gc-surrender-btn';
      elSurrenderBtn.style.cssText = 'padding:5px 11px; font-size:12px; font-weight:800;';
      elSurrenderBtn.textContent = '🏳️ Aufgeben / Verhandeln [R]';
      const abortEl = headerRight.querySelector('[data-plf-abort]');
      if (abortEl) headerRight.insertBefore(elSurrenderBtn, abortEl);
      else headerRight.appendChild(elSurrenderBtn);
    }
  }

  const jackpotBannerHtml = mode === 'gang_battle' && jackpotEnemies.length > 0
    ? `<div class="plf-jackpot-banner">⚠️ AUSNAHME-GEGNER ENTDECKT: ${jackpotEnemies.map((j) => `${escapeHtml(j.jackpotTitle || j.shortName || j.name)} (🧠${j.hirn ?? 50} · Extra-Beute +${j.bonusCash || 0} €)`).join(' · ')}</div>`
    : '';
  const hotelBuffBannerHtml = mode === 'gang_battle' && hotelBuff?.active
    ? `<div class="gba-hotel-buff-pill">🚑 ${escapeHtml(hotelBuff.label)}: +${Math.round((hotelBuff.hpMult - 1) * 100)}% HP · +${hotelBuff.accBonus}% ACC · +${Math.round((hotelBuff.dmgMult - 1) * 100)}% DMG</div>`
    : '';

  const isPoliceFight = faction === 'police';
  const hasAbraParty = Boolean(player?.activePokemon?.includes('abra'));
  const hasInventoryLoot = Array.isArray(player?.inventory) && player.inventory.length > 0;
  const hasWeaponToDrop = Boolean(player?.equippedWeapon && player.equippedWeapon !== 'faust');
  const negotiateOverlayHtml = mode === 'gang_battle'
    ? `
      <div class="plf-negotiate-overlay" id="gc-negotiate-overlay" style="display:none; position:absolute; inset:0; z-index:40; background:rgba(16,24,32,0.95); border:4px solid #f0c030; border-radius:4px; padding:18px; flex-direction:column; justify-content:center; align-items:center; gap:12px; text-align:center;">
        <h3 style="margin:0; font-size:15px; color:#f8e050; font-family:'Press Start 2P',monospace;">🏳️ AUFGEBEN / VERHANDELN</h3>
        <p style="margin:0; max-width:460px; font-size:12px; color:#e2e8f0; font-family:'Space Grotesk',sans-serif;">
          ${isPoliceFight
            ? 'Die Polizei bietet eine geordnete Festnahme an — deine HP bleiben gerettet!'
            : 'Verhandle einen sauberen Rückzug, um weitere Verletzungen zu vermeiden:'}
        </p>
        <div style="display:flex; flex-direction:column; gap:8px; width:100%; max-width:390px;">
          ${isPoliceFight
            ? `<button type="button" class="btn btn-amber" data-surrender="police_jail" style="padding:9px 14px; font-size:13px; font-weight:800;">🚔 Ergeben (1 Rd. Revier, HP gerettet!)</button>`
            : `
              <button type="button" class="btn btn-amber" data-surrender="cash25" style="padding:9px 14px; font-size:13px; font-weight:800;">💶 Tribut: 25 % Bargeld</button>
              ${hasInventoryLoot ? `<button type="button" class="btn" data-surrender="loot_item" style="padding:9px 14px; font-size:13px; font-weight:800;">🎁 1 Beute-Item abgeben</button>` : ''}
              ${hasWeaponToDrop ? `<button type="button" class="btn" data-surrender="weapon" style="padding:9px 14px; font-size:13px; font-weight:800;">🔫 Waffe überlassen</button>` : ''}
            `}
          ${hasAbraParty ? `<button type="button" class="btn" data-surrender="abra_teleport" style="padding:9px 14px; font-size:13px; font-weight:900; background:linear-gradient(90deg,#f59e0b,#eab308); color:#182028; border:2px solid #fef08a;">🔮 Abras Teleport (Gratis-Flucht!)</button>` : ''}
          <button type="button" class="btn btn-emerald" id="gc-negotiate-cancel" style="padding:8px 14px; font-size:13px; font-weight:800;">✕ Weiterkämpfen [ESC]</button>
        </div>
        <div style="font-size:11px; color:#94a3b8; font-family:'JetBrains Mono',monospace;">↑/↓ / W/S: Wählen · [1–5]: Direkt · [ENTER]: OK · [ESC]: Zurück</div>
      </div>`
    : '';

  const wrap = document.createElement('div');
  wrap.className = 'gba-battle-wrap';
  wrap.innerHTML = `
    ${jackpotBannerHtml}
    ${hotelBuffBannerHtml}
    <div class="gba-canvas-frame">
      <canvas id="${mode === 'gang_battle' ? 'gc-canvas' : 'gba-battle-canvas'}" class="gba-battle-canvas minigame-canvas" width="${OUT_W}" height="${OUT_H}"></canvas>
    </div>
    <div class="gba-deck">
      <div id="gba-msg-box">
        <div class="gba-msg-main"></div>
        <div class="gba-msg-sub"></div>
        <span class="gba-msg-caret">▼</span>
      </div>
      <div id="gba-menu-box"></div>
    </div>
    ${negotiateOverlayHtml}
  `;
  shell.stageEl.appendChild(wrap);

  const canvas = wrap.querySelector('.gba-battle-canvas');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // Offscreen crisp 240×128 GBA pixel buffer
  const gbaBuf = document.createElement('canvas');
  gbaBuf.width = GBA_W;
  gbaBuf.height = GBA_H;
  const bctx = gbaBuf.getContext('2d');
  bctx.imageSmoothingEnabled = false;

  const deckEl = wrap.querySelector('.gba-deck');
  const msgBoxEl = wrap.querySelector('#gba-msg-box');
  const msgMainEl = wrap.querySelector('.gba-msg-main');
  const msgSubEl = wrap.querySelector('.gba-msg-sub');
  const menuBoxEl = wrap.querySelector('#gba-menu-box');
  const elNegotiate = wrap.querySelector('#gc-negotiate-overlay');

  function getNegotiateButtons() {
    if (!elNegotiate) return [];
    return Array.from(elNegotiate.querySelectorAll('[data-surrender], #gc-negotiate-cancel')).filter((b) => !b.disabled);
  }
  function syncNegotiateFocus() {
    const btns = getNegotiateButtons();
    if (!btns.length) return;
    negotiateIdx = ((negotiateIdx % btns.length) + btns.length) % btns.length;
    btns.forEach((btn, i) => btn.classList.toggle('kb-focus', i === negotiateIdx));
  }
  function closeSurrender() {
    surrenderOpen = false;
    if (elNegotiate) elNegotiate.style.display = 'none';
    getNegotiateButtons().forEach((b) => b.classList.remove('kb-focus'));
  }
  function openSurrender() {
    if (mode !== 'gang_battle' || finished) return;
    surrenderOpen = true;
    negotiateIdx = 0;
    if (elNegotiate) elNegotiate.style.display = 'flex';
    syncNegotiateFocus();
  }

  if (elSurrenderBtn) {
    elSurrenderBtn.addEventListener('click', () => {
      if (finished) callFinishOnce(finalPayload);
      else if (surrenderOpen) closeSurrender();
      else openSurrender();
    });
  }
  if (elNegotiate) {
    elNegotiate.querySelector('#gc-negotiate-cancel')?.addEventListener('click', () => closeSurrender());
    elNegotiate.querySelectorAll('[data-surrender]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const choice = btn.dataset.surrender;
        if (choice) completeSurrender(choice);
      });
    });
  }

  function setMessage(main, sub = '') {
    msgMain = main || '';
    msgSub = sub || '';
    if (msgMainEl) msgMainEl.textContent = msgMain;
    if (msgSubEl) {
      msgSubEl.textContent = msgSub;
      msgSubEl.style.display = msgSub ? 'block' : 'none';
    }
  }
  function updateShellBadges() { shell.setBadges(getShellBadges()); }

  setMessage(
    mode === 'wild'
      ? `Wildes ${initialEnemy.name} (Lv.${initialEnemy.level}) erscheint!`
      : mode === 'gang_battle'
        ? `${initialEnemy.name} stellt sich deiner Crew in den Weg!`
        : `${encounterTitle || 'Trainer'} schickt ${initialEnemy.name}!`,
    `Was wird ${getActive().shortName} tun?`
  );

  // =========================================================================
  // MENU RENDERING (AUTHENTIC GBA 2×2 & SPLIT ATTACK INFO PANE)
  // =========================================================================

  function renderMoveInfoPane(idx) {
    const pane = menuBoxEl?.querySelector('.gba-move-info-pane');
    if (!pane) return;
    const active = getActive();
    const enemy = getEnemy();
    const m = active.moves[idx] || active.moves[0];
    if (!m) { pane.innerHTML = ''; return; }
    const { curAp, maxAp } = getMoveAp(m);
    const tCol = getTypeColor(m.type);
    const pwr = Number(m.power || 0);
    const isMercy = Boolean(m.mercy1Hp || m.mercy || m.nonLethal || m.falseSwipe || m.selfBuff?.nextMercy1Hp);
    const stKey = m.statusEffect || m.status;
    const stMeta = stKey ? getStatusInfo(stKey) : null;
    let effChip = '';
    if (pwr > 0) {
      try {
        const eff = getTypeEffectiveness(m.type, enemy.type);
        if (eff >= 1.25) effChip = `<span class="gba-chip gba-chip-eff">STARK</span>`;
        else if (eff > 0 && eff <= 0.8) effChip = `<span class="gba-chip">SCHW.</span>`;
      } catch { /* ignore */ }
    }
    pane.innerHTML = `
      <div class="gba-info-row">
        <span>AP</span>
        <strong>${curAp}/${maxAp}</strong>
      </div>
      <div class="gba-info-row">
        <span>TYP</span>
        <span class="gba-type-pill" style="background:${tCol}">${escapeHtml(m.type || 'Street')}</span>
      </div>
      <div class="gba-info-row">
        <span>PWR</span>
        <span>${pwr > 0 ? pwr : '--'}</span>
      </div>
      <div style="display:flex; flex-wrap:wrap; gap:3px;">
        ${m.isWeaponMove ? `<span class="gba-weapon-badge">WAFFE</span>` : ''}
        ${isMercy ? `<span class="gba-chip gba-chip-mercy">1 KP</span>` : ''}
        ${stMeta ? `<span class="gba-chip gba-chip-status">${escapeHtml(stMeta.label)}</span>` : ''}
        ${effChip}
      </div>
    `;
  }

  function syncCursorHighlight() {
    const btns = Array.from(menuBoxEl.querySelectorAll('button.gba-btn'));
    if (!btns.length) return;
    if (cursorIdx < 0) cursorIdx = 0;
    if (cursorIdx >= btns.length) cursorIdx = btns.length - 1;
    btns.forEach((b, i) => b.classList.toggle('is-cursor', i === cursorIdx));
    if (menuView === 'moves') {
      const mBtn = btns[cursorIdx];
      const mIdx = mBtn?.hasAttribute('data-gba-move') ? Number(mBtn.getAttribute('data-gba-move')) : 0;
      renderMoveInfoPane(mIdx);
    }
  }

  function renderMenu() {
    if (destroyed) return;
    const isMoves = menuView === 'moves' && !busy && !finished;
    deckEl?.classList.toggle('is-moves', isMoves);
    msgBoxEl?.classList.toggle('is-compact', isMoves);

    if (busy || finished) {
      menuBoxEl.innerHTML = `<div style="text-align:center; font-size:9.5px; color:#505860;">${finished ? 'KAMPF BEENDET' : '...'}</div>`;
      return;
    }

    const active = getActive();

    if (menuView === 'root') {
      const runLabel = mode === 'gang_battle' ? 'AUFGEBEN' : 'FLUCHT';
      menuBoxEl.innerHTML = `
        <div class="gba-grid-2x2">
          <button type="button" id="gba-btn-fight" class="gba-btn gba-btn-root gba-btn-fight" data-idx="0">KAMPF</button>
          <button type="button" id="gba-btn-bag" class="gba-btn gba-btn-root gba-btn-bag" data-idx="1">BEUTEL</button>
          <button type="button" id="gba-btn-team" class="gba-btn gba-btn-root gba-btn-team" data-idx="2">TEAM</button>
          <button type="button" id="gba-btn-run" class="gba-btn gba-btn-root gba-btn-run" data-idx="3">${runLabel}</button>
        </div>
      `;
      menuBoxEl.querySelector('#gba-btn-fight')?.addEventListener('click', () => openSubMenu('moves'));
      menuBoxEl.querySelector('#gba-btn-bag')?.addEventListener('click', () => openSubMenu('bag'));
      menuBoxEl.querySelector('#gba-btn-team')?.addEventListener('click', () => openSubMenu('team'));
      menuBoxEl.querySelector('#gba-btn-run')?.addEventListener('click', () => attemptRun());
    } else if (menuView === 'moves') {
      const moveCards = active.moves.slice(0, 4).map((m, idx) => {
        const { curAp } = getMoveAp(m);
        const isWeapon = Boolean(m.isWeaponMove || m.weaponId);
        return `
          <button type="button" class="gba-btn gba-btn-move ${isWeapon ? 'is-weapon' : ''}" data-gba-move="${idx}" ${curAp <= 0 ? 'disabled' : ''}>
            <div class="gba-move-top">
              <span>${escapeHtml(m.name)}</span>
              ${isWeapon ? `<span class="gba-weapon-badge">WAF</span>` : ''}
            </div>
          </button>
        `;
      }).join('');

      menuBoxEl.innerHTML = `
        <div class="gba-moves-split">
          <div class="gba-grid-2x2">${moveCards}</div>
          <div class="gba-move-info-pane"></div>
        </div>
        <div class="gba-back-row">
          <button type="button" class="gba-btn gba-btn-back" data-gba-back="1">ZURÜCK</button>
          <span class="gba-menu-hint">1–4 DIREKT · ESC ZURÜCK</span>
        </div>
      `;
      menuBoxEl.querySelectorAll('[data-gba-move]').forEach((btn) => {
        const idx = Number(btn.getAttribute('data-gba-move'));
        btn.addEventListener('mouseenter', () => {
          cursorIdx = idx;
          syncCursorHighlight();
        });
        btn.addEventListener('click', () => executePlayerMove(idx));
      });
      menuBoxEl.querySelector('[data-gba-back]')?.addEventListener('click', () => openSubMenu('root'));
    } else if (menuView === 'bag') {
      const pCount = getBallCount('pokeball');
      const sCount = getBallCount('superball');
      const mCount = getMedikitCount();
      const pPct = getCatchChance('pokeball');
      const sPct = getCatchChance('superball');
      const isWild = mode === 'wild';
      const isGang = mode === 'gang_battle';
      const ballEnabled = isWild || isGang;
      const bagHint = isGang
        ? 'GAG-WURF: KEIN VERBRAUCH'
        : pCount === 0 && sCount === 0 && isWild
          ? 'KEINE BÄLLE ÜBRIG'
          : 'BALL WIRD SOFORT GEWORFEN';

      menuBoxEl.innerHTML = `
        <div class="gba-bag-list">
          <button type="button" id="gba-bag-pokeball" class="gba-btn gba-btn-bag-row" ${(!ballEnabled || pCount <= 0) ? 'disabled' : ''}>
            <span>POKÉBALL (${pCount})</span>
            ${isWild ? `<span class="gba-bag-pct">${pPct}%</span>` : isGang ? `<span class="gba-bag-pct" style="background:#f0b820;color:#182028;">GAG</span>` : `<span class="gba-bag-pct">WILD</span>`}
          </button>
          <button type="button" id="gba-bag-superball" class="gba-btn gba-btn-bag-row" ${(!ballEnabled || sCount <= 0) ? 'disabled' : ''}>
            <span>SUPERBALL (${sCount})</span>
            ${isWild ? `<span class="gba-bag-pct">${sPct}%</span>` : isGang ? `<span class="gba-bag-pct" style="background:#f0b820;color:#182028;">GAG</span>` : `<span class="gba-bag-pct">WILD</span>`}
          </button>
          <button type="button" id="gba-bag-medikit" class="gba-btn gba-btn-bag-row" ${mCount <= 0 ? 'disabled' : ''}>
            <span>MEDIKIT (${mCount}) +55</span>
            <span class="gba-bag-pct" style="background:#289848;color:#f8f8f0;">HEIL</span>
          </button>
        </div>
        <div class="gba-back-row">
          <button type="button" class="gba-btn gba-btn-back" data-gba-back="1">ZURÜCK</button>
          <span class="gba-menu-hint">${bagHint}</span>
        </div>
      `;
      menuBoxEl.querySelector('#gba-bag-pokeball')?.addEventListener('click', () => executeThrowBall('pokeball'));
      menuBoxEl.querySelector('#gba-bag-superball')?.addEventListener('click', () => executeThrowBall('superball'));
      menuBoxEl.querySelector('#gba-bag-medikit')?.addEventListener('click', () => executeUseMedikit());
      menuBoxEl.querySelector('[data-gba-back]')?.addEventListener('click', () => openSubMenu('root'));
    } else if (menuView === 'team' || menuView === 'forced_switch') {
      const forced = menuView === 'forced_switch';
      const rows = team.map((f, idx) => {
        const ratio = clamp(f.hp / Math.max(1, f.maxHp), 0, 1);
        const isCurrent = idx === activeIdx;
        const ko = f.hp <= 0;
        const roleCls = f.kind === 'gang' ? 'gba-role-gang' : f.kind === 'pokemon' ? 'gba-role-poke' : '';
        return `
          <button type="button" class="gba-btn gba-team-row ${isCurrent ? 'is-active' : ''}" data-gba-switch="${idx}" ${(ko || isCurrent) ? 'disabled' : ''}>
            <div class="gba-team-top">
              <span>${escapeHtml(f.shortName)} LV${f.level}</span>
              <span class="gba-role-chip ${roleCls}">${escapeHtml(f.kind === 'player' ? 'BOSS' : f.kind === 'gang' ? 'CREW' : 'POKÉ')}</span>
            </div>
            <div class="gba-mini-kp-track">
              <div class="gba-mini-kp-fill" style="width:${Math.round(ratio * 100)}%; background:${kpColor(ratio)};"></div>
            </div>
            <div style="font-size:7px; color:#485058;">${ko ? 'K.O.' : `${f.hp}/${f.maxHp} KP`}${isCurrent ? ' · AKTIV' : ''}</div>
          </button>
        `;
      }).join('');

      menuBoxEl.innerHTML = `
        <div class="gba-team-list">${rows}</div>
        <div class="gba-back-row">
          ${forced ? `<span class="gba-menu-hint" style="color:#c83028;">NÄCHSTEN KÄMPFER WÄHLEN!</span>` : `<button type="button" class="gba-btn gba-btn-back" data-gba-back="1">ZURÜCK</button>`}
          <span class="gba-menu-hint">${forced ? 'FREIER WECHSEL' : 'KOSTET 1 ZUG'}</span>
        </div>
      `;
      menuBoxEl.querySelectorAll('[data-gba-switch]').forEach((btn) => {
        btn.addEventListener('click', () => executeSwitch(Number(btn.getAttribute('data-gba-switch')), forced));
      });
      if (!forced) menuBoxEl.querySelector('[data-gba-back]')?.addEventListener('click', () => openSubMenu('root'));
    }

    syncCursorHighlight();
  }

  function openSubMenu(view) {
    if (busy || finished) return;
    menuView = view;
    cursorIdx = 0;
    renderMenu();
    const btns = Array.from(menuBoxEl.querySelectorAll('button.gba-btn'));
    const firstEnabled = btns.findIndex((b) => !b.disabled);
    if (firstEnabled >= 0) {
      cursorIdx = firstEnabled;
      syncCursorHighlight();
    }
  }

  // =========================================================================
  // ANIMATION RUNNER & TURN RESOLUTION
  // =========================================================================

  function startAnimation(key, durationMs, extra = {}, onDone = () => {}) {
    busy = true;
    lastAnim = key;
    anim = {
      key,
      elapsed: 0,
      duration: Math.max(0.18, durationMs / 1000),
      done: false,
      onDone,
      ...extra,
    };
    renderMenu();
  }

  function applyMoveEffects(attacker, defender, move) {
    let rawRes = null;
    try {
      rawRes = computeBattleDamage({ attacker, defender, move });
    } catch {
      rawRes = null;
    }

    const pos = defender.side === 'enemy' ? ENEMY_POS : PLAYER_POS;
    const missed = Boolean(rawRes?.missed ?? rawRes?.miss);
    if (missed) {
      spawnPopup(pos.x, pos.y - 44, 'MISS', '#e0e8f0');
      return { missed: true, dmg: 0, eff: 1, crit: false, notes: [`${attacker.shortName} verfehlt!`] };
    }

    const power = Number(move?.power ?? 0);
    const dmg = Math.max(0, Math.round(Number(rawRes?.damage ?? rawRes?.dmg ?? (power > 0 ? Math.max(5, Math.round(power * 0.45)) : 0))));
    const eff = Number(rawRes?.effectiveness ?? rawRes?.eff ?? 1);
    const crit = Boolean(rawRes?.crit ?? rawRes?.isCrit);
    const mercy = Boolean(move?.mercy1Hp || move?.mercy || attacker.nextMercy1Hp || rawRes?.mercyCapped);
    const notes = [];

    if (dmg > 0) {
      const floor = mercy && defender.hp >= 1 ? 1 : 0;
      defender.hp = clamp(defender.hp - dmg, floor, defender.maxHp);
      defender.recoil = 1;
      defender.hitFlash = 1; // Triggers white flash + 3x classic blink
      screenShake = Math.max(screenShake, crit ? 0.34 : 0.22);
      if (defender.shield) defender.shield = false;
      playSfx(sound, 'playHit');
      spawnPopup(pos.x, pos.y - 44, `-${dmg}`, crit ? '#f8d830' : '#f8f8f0');
      if (crit) spawnPopup(pos.x, pos.y - 54, 'KRIT!', '#f89028');

      if (mercy && attacker.nextMercy1Hp) attacker.nextMercy1Hp = false;
      if (rawRes?.mercyCapped || (mercy && defender.hp === 1)) notes.push('Auf 1 KP geschwächt!');
      else if (rawRes?.effLabel) notes.push(`${rawRes.effLabel}!`);
      else if (eff >= 1.25) notes.push('Sehr effektiv!');
      else if (eff > 0 && eff <= 0.8) notes.push('Nicht sehr effektiv.');
      if (crit) notes.push('Volltreffer!');
    }

    const healRatio = Number(move?.healRatio || 0);
    if (healRatio > 0) {
      const hAmt = Math.max(6, Math.round(attacker.maxHp * healRatio));
      attacker.hp = clamp(attacker.hp + hAmt, 0, attacker.maxHp);
      const apos = attacker.side === 'enemy' ? ENEMY_POS : PLAYER_POS;
      spawnPopup(apos.x, apos.y - 44, `+${hAmt}`, '#48e878');
      notes.push(`+${hAmt} KP geheilt.`);
    }

    if (move?.selfBuff && typeof move.selfBuff === 'object') {
      const sb = move.selfBuff;
      if (sb.atkStage) {
        attacker.atkStage = clamp((attacker.atkStage || 0) + sb.atkStage, -4, 4);
        notes.push(`Angriff ${sb.atkStage > 0 ? 'erhöht' : 'gesenkt'}.`);
      }
      if (sb.defStage) {
        attacker.defStage = clamp((attacker.defStage || 0) + sb.defStage, -4, 4);
        notes.push(`Abwehr ${sb.defStage > 0 ? 'erhöht' : 'gesenkt'}.`);
      }
      if (sb.accBoost) { attacker.accBoost = true; notes.push('100 % Treffer.'); }
      if (sb.nextMercy1Hp) { attacker.nextMercy1Hp = true; notes.push('Nächster Hit: min. 1 KP!'); }
      if (sb.shield) { attacker.shield = true; notes.push('Schutzschild aktiv.'); }
      if (sb.healRatio) {
        const hAmt = Math.max(6, Math.round(attacker.maxHp * sb.healRatio));
        attacker.hp = clamp(attacker.hp + hAmt, 0, attacker.maxHp);
        const apos = attacker.side === 'enemy' ? ENEMY_POS : PLAYER_POS;
        spawnPopup(apos.x, apos.y - 44, `+${hAmt}`, '#48e878');
        notes.push(`+${hAmt} KP geheilt.`);
      }
    }

    if (move?.targetDebuff && typeof move.targetDebuff === 'object' && defender.hp > 0) {
      const td = move.targetDebuff;
      if (Math.random() <= (Number.isFinite(td.chance) ? td.chance : 1.0)) {
        if (td.atkStage) { defender.atkStage = clamp((defender.atkStage || 0) + td.atkStage, -4, 4); notes.push(`${defender.shortName}: ANG sinkt.`); }
        if (td.defStage) { defender.defStage = clamp((defender.defStage || 0) + td.defStage, -4, 4); notes.push(`${defender.shortName}: VER sinkt.`); }
      }
    }

    const stKey = move?.statusEffect || move?.status || null;
    if (stKey && !defender.status && defender.hp > 0) {
      const chance = Number.isFinite(move?.statusChance) ? move.statusChance : (power === 0 ? 1.0 : 0.35);
      if (Math.random() <= chance) {
        defender.status = stKey;
        defender.statusTurns = Number(STATUS_META?.[stKey]?.defaultTurns ?? 2);
        const sm = getStatusInfo(stKey);
        notes.push(`${defender.shortName}: ${sm ? (sm.fullLabel || sm.label) : stKey}!`);
      }
    }

    const cb = Number(move?.cashBonus ?? move?.paydayBonus ?? 0);
    if (cb > 0 && attacker.side === 'player') {
      paydayCash += Math.round(cb);
      notes.push(`+${Math.round(cb)} € Zahltag!`);
    }

    return { missed: false, dmg, eff, crit, mercy, notes };
  }

  function handlePreTurnStatus(fighter) {
    if (!fighter.status) return { skip: false, msg: '' };
    const st = String(fighter.status).toLowerCase();
    const pos = fighter.side === 'enemy' ? ENEMY_POS : PLAYER_POS;
    if (st === 'burn' || st === 'brn') {
      const bDmg = Math.max(2, Math.round(fighter.maxHp * 0.08));
      fighter.hp = Math.max(0, fighter.hp - bDmg);
      fighter.hitFlash = 0.6;
      spawnPopup(pos.x, pos.y - 44, `-${bDmg}`, '#f88020');
      fighter.statusTurns = Math.max(0, fighter.statusTurns - 1);
      if (fighter.statusTurns === 0) fighter.status = null;
      return { skip: false, msg: `${fighter.shortName} nimmt ${bDmg} Brandschaden.` };
    }
    if (st === 'sleep' || st === 'slp') {
      fighter.statusTurns = Math.max(0, fighter.statusTurns - 1);
      if (fighter.statusTurns === 0) { fighter.status = null; return { skip: false, msg: `${fighter.shortName} wacht auf!` }; }
      return { skip: true, msg: `${fighter.shortName} schläft tief.` };
    }
    if (st === 'par' || st === 'paralysis' || st === 'stun') {
      fighter.statusTurns = Math.max(0, fighter.statusTurns - 1);
      if (fighter.statusTurns === 0) fighter.status = null;
      if (Math.random() < 0.3) return { skip: true, msg: `${fighter.shortName} ist gelähmt!` };
    }
    if (st === 'confuse' || st === 'confused') {
      fighter.statusTurns = Math.max(0, fighter.statusTurns - 1);
      if (fighter.statusTurns === 0) fighter.status = null;
      if (Math.random() < 0.33) {
        const selfDmg = Math.max(3, Math.round(fighter.maxHp * 0.07));
        fighter.hp = Math.max(0, fighter.hp - selfDmg);
        fighter.hitFlash = 0.6;
        spawnPopup(pos.x, pos.y - 44, `-${selfDmg}`, '#e04890');
        return { skip: true, msg: `${fighter.shortName} ist verwirrt (${selfDmg} Schaden).` };
      }
    }
    if (st === 'fear') {
      fighter.statusTurns = Math.max(0, fighter.statusTurns - 1);
      if (fighter.statusTurns === 0) fighter.status = null;
      if (Math.random() < 0.25) return { skip: true, msg: `${fighter.shortName} zögert vor Respekt.` };
    }
    return { skip: false, msg: '' };
  }

  function executePlayerMove(moveIdx, skipBusyCheck = false) {
    if (finished || (!skipBusyCheck && busy)) return;
    const active = getActive();
    const enemy = getEnemy();
    const move = active.moves[moveIdx] || active.moves[0];
    if (!move) return;
    const { curAp } = getMoveAp(move);
    if (curAp <= 0 && !skipBusyCheck) {
      setMessage('Keine AP übrig!', 'Wähle eine andere Attacke.');
      return;
    }

    const pre = handlePreTurnStatus(active);
    if (active.hp <= 0) { afterPlayerFainted(); return; }
    if (pre.skip) {
      setMessage(pre.msg);
      schedule(() => runEnemyTurn(), 620);
      return;
    }

    if (curAp > 0) consumeMoveAp(move);
    const animKey = inferAnimKey(move, active);
    active.lunge = 1;
    setMessage(`${active.shortName} nutzt ${move.name}!`, pre.msg);

    startAnimation(
      animKey,
      animKey === 'weapon_rpg' || animKey === 'weapon_railgun' ? 760 : 620,
      { src: PLAYER_POS, dst: ENEMY_POS, color: getTypeColor(move.type) },
      () => {
        const out = applyMoveEffects(active, enemy, move);
        persistTeamHp();
        if (out.missed) setMessage(`${active.shortName} nutzt ${move.name}.`, out.notes[0]);
        else setMessage(out.dmg > 0 ? `${move.name} trifft für ${out.dmg} Schaden!` : `${active.shortName} nutzt ${move.name}!`, out.notes.join(' · '));

        if (enemy.hp <= 0) handleEnemyDefeated();
        else schedule(() => runEnemyTurn(), 520);
      }
    );
  }

  function pickEnemyMove(enemy, target) {
    const moves = enemy.moves || [];
    if (moves.length <= 1) return moves[0];
    let best = moves[0];
    let bestScore = -1;
    for (const m of moves) {
      const pwr = Number(m.power || 20);
      let eff = 1;
      try { eff = getTypeEffectiveness(m.type, target.type) || 1; } catch { eff = 1; }
      const score = pwr * eff * (0.85 + Math.random() * 0.45);
      if (score > bestScore) { bestScore = score; best = m; }
    }
    return best;
  }

  function runEnemyTurn() {
    if (finished || destroyed) return;
    const enemy = getEnemy();
    const active = getActive();

    const pre = handlePreTurnStatus(enemy);
    if (enemy.hp <= 0) { handleEnemyDefeated(); return; }
    if (pre.skip) {
      busy = false;
      menuView = 'root';
      setMessage(pre.msg, `Du bist dran, ${active.shortName}.`);
      renderMenu();
      return;
    }

    const move = pickEnemyMove(enemy, active);
    const animKey = inferAnimKey(move, enemy);
    enemy.lunge = 1;
    setMessage(`${enemy.shortName} nutzt ${move.name}!`, pre.msg);

    startAnimation(
      animKey,
      animKey === 'weapon_rpg' || animKey === 'weapon_railgun' ? 760 : 620,
      { src: ENEMY_POS, dst: PLAYER_POS, color: getTypeColor(move.type) },
      () => {
        const out = applyMoveEffects(enemy, active, move);
        persistTeamHp();
        if (out.missed) setMessage(`${enemy.shortName} nutzt ${move.name}.`, out.notes[0]);
        else setMessage(out.dmg > 0 ? `${enemy.shortName} trifft (${out.dmg} Schaden).` : `${enemy.shortName} nutzt ${move.name}.`, out.notes.join(' · '));

        if (active.hp <= 0) afterPlayerFainted();
        else { busy = false; menuView = 'root'; renderMenu(); }
      }
    );
  }

  function afterPlayerFainted() {
    const active = getActive();
    persistTeamHp();
    const nextAlive = team.findIndex((f) => f.hp > 0);
    if (nextAlive < 0) {
      finishBattle({
        won: false, caught: false, defeatedWild: false,
        stampText: 'NIEDERLAGE',
        summary: 'Alle deine Kämpfer sind erschöpft!',
        details: 'Erhole dich im Krankenhaus oder nutze Medikits.',
      });
      return;
    }
    busy = false;
    menuView = 'forced_switch';
    cursorIdx = nextAlive;
    setMessage(`${active.shortName} geht K.O.!`, 'Wähle den nächsten Kämpfer.');
    renderMenu();
  }

  function resolveGangVictory() {
    const defeatedJackpots = jackpotEnemies.filter((j) => j.hp <= 0);
    const loot = resolveJackpotLoot(defeatedJackpots, player, weaponsCatalog);
    let resolvedBonusCash = loot.bonusCash || 0;
    const resolvedWeapons = loot.lootedWeapons || [];
    if (team.some((f) => f.id === 'lara_croft' && f.hp > 0)) {
      resolvedBonusCash = Math.round(resolvedBonusCash * 1.2) + 80;
    }
    xpAwards = awardXpToTeam(55);
    const wCat = weaponsCatalog || {};
    const summary = `🏆 SIEG!${resolvedBonusCash > 0 ? ` +${resolvedBonusCash} € Jackpot-Beute!` : ''}${paydayCash > 0 ? ` 💰 +${paydayCash} € Zahltag!` : ''}${resolvedWeapons.length > 0 ? ` 🎁 Abgegriffen: ${resolvedWeapons.map((id) => wCat[id]?.shortName || id).join(', ')}!` : ''}`;
    finishBattle({
      won: true, caught: false, defeatedWild: false,
      paydayCash, paydayBonus: paydayCash,
      jackpotKills: defeatedJackpots.length,
      bonusCash: resolvedBonusCash,
      lootedWeapons: resolvedWeapons,
      xpAwards, stampText: 'SIEG!', summary,
      details: formatXpDetails(xpAwards) || 'Alle gegnerischen Kämpfer wurden besiegt.',
    });
  }

  function handleEnemyDefeated() {
    const enemy = getEnemy();
    if (mode === 'trainer' || mode === 'gang_battle') {
      const nextEnemy = enemyTeam.findIndex((f, i) => i > enemyIdx && f.hp > 0);
      if (nextEnemy >= 0) {
        enemyIdx = nextEnemy;
        const incoming = getEnemy();
        setMessage(`${enemy.shortName} besiegt!`, `${incoming.shortName} (Lv.${incoming.level}) kommt rein.`);
        startAnimation('switch_swap', 560, { targetSide: 'enemy' }, () => {
          busy = false; menuView = 'root'; renderMenu();
        });
        return;
      }
      if (mode === 'gang_battle') { resolveGangVictory(); return; }
      const rewardCash = 120 + enemyTeam.length * 45 + paydayCash;
      xpAwards = awardXpToTeam(55);
      finishBattle({
        won: true, caught: false, defeatedWild: false,
        paydayCash: rewardCash, paydayBonus: rewardCash, xpAwards,
        stampText: 'SIEG!',
        summary: `Trainer-Duell gewonnen! +${rewardCash} € Preisgeld.`,
        details: formatXpDetails(xpAwards) || 'Alle gegnerischen Kämpfer wurden besiegt.',
      });
      return;
    }

    const koCash = 45 + paydayCash;
    xpAwards = awardXpToTeam(35);
    finishBattle({
      won: true, caught: false, defeatedWild: true,
      paydayCash: koCash, paydayBonus: koCash, xpAwards,
      stampText: 'BESIEGT!',
      summary: `${enemy.name} wurde besiegt (+${koCash} €). Tipp: Auf 1 KP schwächen zum Fangen!`,
      details: formatXpDetails(xpAwards),
    });
  }

  function executeSwitch(idx, isForced = false) {
    if (finished || idx < 0 || idx >= team.length || idx === activeIdx) return;
    const next = team[idx];
    if (!next || next.hp <= 0) return;

    activeIdx = idx;
    next.participated = true;
    setMessage(`${next.shortName}, los!`, isForced ? 'Freier Wechsel.' : 'Team-Wechsel.');
    startAnimation('switch_swap', 560, { targetSide: 'player' }, () => {
      if (isForced) { busy = false; menuView = 'root'; renderMenu(); }
      else schedule(() => runEnemyTurn(), 400);
    });
  }

  function executeThrowBall(ballKey, skipBusyCheck = false) {
    if (finished || (!skipBusyCheck && busy)) return;
    if (mode !== 'wild' && mode !== 'gang_battle') return;
    const count = getBallCount(ballKey);
    if (count <= 0) {
      setMessage('Kein Ball dieser Sorte übrig!', 'Kaufe neue Bälle im Poké-Shop.');
      return;
    }

    const enemy = getEnemy();
    const ballLabel = ballKey === 'superball' ? 'Superball' : 'Pokéball';

    if (mode === 'gang_battle') {
      const gagLine = enemy.pokeballGagLine || 'Der Pokéball prallt einfach ab!';
      setMessage(`Du wirfst einen ${ballLabel} auf ${enemy.shortName}!`, gagLine);
      playSfx(sound, 'playJump');
      startAnimation('pokeball_bounce', 450, { ballKey, src: PLAYER_POS, dst: ENEMY_POS }, () => {
        playSfx(sound, 'playError');
        setMessage(gagLine, 'Kein Ball verbraucht – du bist weiter am Zug!');
        busy = false;
        renderMenu();
      });
      return;
    }

    let consumed = false;
    try {
      const r = consumePokeballImmediate(player, ballKey, onHudSync);
      consumed = r === undefined ? true : Boolean(typeof r === 'object' ? (r.ok ?? true) : r);
    } catch {
      player.pokeballs[ballKey] = Math.max(0, count - 1);
      onHudSync?.();
      consumed = true;
    }
    if (!consumed) return;
    updateShellBadges();

    const pct = getCatchChance(ballKey);
    const caught = Math.random() * 100 < pct;
    const wobbles = caught ? 3 : 1 + Math.floor(Math.random() * 2);

    setMessage(`Du wirfst einen ${ballLabel}!`, `Fangchance: ${pct} %`);
    playSfx(sound, 'playJump');

    startAnimation('pokeball_capture', 1550, { ballKey, caught, wobbles }, () => {
      if (caught) {
        playSfx(sound, 'playSuccess');
        xpAwards = awardXpToTeam(40);
        finishBattle({
          won: true, caught: true, defeatedWild: false,
          paydayCash, paydayBonus: paydayCash, xpAwards,
          stampText: 'GEFANGEN!',
          summary: `${enemy.name} wurde gefangen!`,
          details: formatXpDetails(xpAwards) || `${enemy.name} wurde deiner Box hinzugefügt.`,
        });
      } else {
        playSfx(sound, 'playError');
        setMessage(`${enemy.name} ist ausgebrochen!`, 'Schwäche es weiter für höhere Chancen.');
        schedule(() => runEnemyTurn(), 540);
      }
    });
  }

  function executeUseMedikit() {
    if (finished || busy) return;
    const count = getMedikitCount();
    if (count <= 0) return;
    const active = getActive();
    player.medikits = Math.max(0, count - 1);
    onHudSync?.();
    const healAmt = Math.min(55, active.maxHp - active.hp);
    active.hp = clamp(active.hp + 55, 0, active.maxHp);
    persistTeamHp();
    playSfx(sound, 'playCoin');
    spawnPopup(PLAYER_POS.x, PLAYER_POS.y - 44, `+${healAmt}`, '#48e878');
    setMessage(`Medikit auf ${active.shortName}!`, `+${healAmt} KP geheilt.`);
    startAnimation('heal_buff', 620, { src: PLAYER_POS, dst: PLAYER_POS }, () => {
      schedule(() => runEnemyTurn(), 420);
    });
  }

  function completeSurrender(choice) {
    if (finished || mode !== 'gang_battle') return;
    closeSurrender();
    surrendered = true;
    surrenderChoice = choice;
    const labelMap = {
      police_jail: 'Du ergibst dich der Polizei (1 Rd. Revier, HP gerettet!).',
      cash25: 'Du zahlst 25 % Bargeld als Tribut und ziehst dich zurück.',
      loot_item: 'Du überlässt 1 Beute-Item als Tribut und entkommst.',
      weapon: 'Du gibst deine ausgerüstete Waffe ab und kommst davon.',
      abra_teleport: '🔮 Abra teleportiert die Crew gratis in Sicherheit!',
    };
    const msg = labelMap[choice] || 'Verhandlung beendet — Rückzug.';
    if (choice === 'abra_teleport') {
      if (sound?.shinySparkle) sound.shinySparkle();
      else playSfx(sound, 'playSuccess');
    } else if (sound?.tone) {
      sound.tone(240, 0.14, 'triangle', 0.08);
    }
    finishBattle({
      won: false, caught: false, defeatedWild: false,
      fled: true, surrendered: true, surrenderChoice: choice,
      stampText: choice === 'abra_teleport' ? 'TELEPORT!' : 'RÜCKZUG',
      summary: msg, details: '',
    });
  }

  function attemptRun() {
    if (finished || busy) return;
    if (mode === 'gang_battle') { openSurrender(); return; }
    if (mode === 'trainer') {
      finishBattle({
        won: false, caught: false, fled: true,
        stampText: 'AUFGEGEBEN',
        summary: 'Du hast das Trainer-Duell abgebrochen.',
        details: 'Versuche es später mit einem stärkeren Team erneut.',
      });
      return;
    }

    const hasAbra = team.some((f) => f.kind === 'pokemon' && f.id === 'abra' && f.hp > 0);
    if (Math.random() * 100 < (hasAbra ? 100 : 85)) {
      finishBattle({
        won: false, caught: false, fled: true,
        stampText: 'GEFLOHEN',
        summary: hasAbra ? 'Abra teleportiert dich sicher hinaus!' : 'Du bist erfolgreich entkommen!',
        details: 'Kein Schaden entstanden.',
      });
    } else {
      setMessage('Flucht gescheitert!', `${getEnemy().shortName} versperrt den Weg.`);
      busy = true;
      renderMenu();
      schedule(() => runEnemyTurn(), 520);
    }
  }

  function finishBattle({
    won = false, caught = false, defeatedWild = false, fled = false,
    surrendered: didSurrender = surrendered, surrenderChoice: sChoice = surrenderChoice,
    jackpotKills: jpKills = jackpotKills, bonusCash: bCash = bonusCash,
    lootedWeapons: lWeapons = lootedWeapons, stampText = '', summary = '',
    details = '', paydayCash: pCash = paydayCash, paydayBonus = pCash, xpAwards: xps = xpAwards,
  } = {}) {
    if (finished) return;
    finished = true;
    busy = false;
    anim = null;
    surrendered = Boolean(didSurrender);
    surrenderChoice = sChoice || null;
    jackpotKills = Number(jpKills || 0);
    bonusCash = Number(bCash || 0);
    lootedWeapons = Array.isArray(lWeapons) ? lWeapons : [];
    closeSurrender();
    if (elSurrenderBtn) elSurrenderBtn.style.display = 'none';
    persistTeamHp();
    renderMenu();
    updateShellBadges();

    if (won) playSfx(sound, 'playSuccess');
    else if (!fled && !surrendered) playSfx(sound, 'playError');

    const caughtId = getEnemy().id;
    let catchAddRes = null;
    if (caught && mode !== 'gang_battle' && POKEMON_CATALOG[caughtId]) {
      catchAddRes = addCaughtPokemon(player, caughtId, biomeLabel || biome);
      onHudSync?.();
    }

    if (mode === 'gang_battle') {
      const hpSnap = getPlayerHpSnapshot();
      finalPayload = {
        wonFight: Boolean(won), won: Boolean(won), battleStyle: 'gba_pokemon',
        surrendered, surrenderChoice,
        playerHpRatio: hpSnap.playerHpRatio, playerHpAfter: hpSnap.playerHpAfter,
        paydayCash: Number(pCash || 0), faction,
        jackpotKills, bonusCash, lootedWeapons,
        xpAwards: Array.isArray(xps) ? xps : [], summary,
      };
    } else {
      finalPayload = {
        caught: Boolean(caught), won: Boolean(won), defeatedWild: Boolean(defeatedWild),
        fled: Boolean(fled), pokeId: caughtId,
        alreadyAddedToBox: Boolean(catchAddRes), addRes: catchAddRes,
        paydayCash: Number(pCash || 0), paydayBonus: Number(paydayBonus || pCash || 0),
        xpAwards: Array.isArray(xps) ? xps : [], summary,
        playerAlive: team.filter((f) => f.hp > 0).length,
        enemyAlive: enemyTeam.filter((f) => f.hp > 0).length,
      };
    }

    let catchNickInput = null;
    const persistCatchNickname = (valOverride) => {
      if (!caught || !POKEMON_CATALOG[caughtId]) return;
      const raw = valOverride !== undefined ? valOverride : (catchNickInput ? catchNickInput.value : '');
      const saved = setPokemonNickname(player, caughtId, raw);
      if (saved.ok && finalPayload) {
        finalPayload.nickname = saved.nickname;
        finalPayload.displayName = saved.displayName;
      }
    };

    shell.showResult({
      won: Boolean(won),
      stampText: stampText || (caught ? 'GEFANGEN!' : won ? 'SIEG!' : fled ? 'GEFLOHEN' : 'NIEDERLAGE'),
      summary, details,
      exitLabel: '🚪 Weiter [ENTER]',
      onExit: () => {
        if (caught && catchNickInput) persistCatchNickname();
        callFinishOnce(finalPayload);
      },
    });

    if (caught && mode !== 'gang_battle' && POKEMON_CATALOG[caughtId] && shell.endBarEl) {
      const speciesName = POKEMON_CATALOG[caughtId]?.name || caughtId;
      const prof = catchAddRes?.profile || player.pokemonProfiles?.[caughtId] || null;
      const bonusLbl = formatTraitBonusLabel(prof?.trait);
      const nickRow = document.createElement('div');
      nickRow.id = 'plf-catch-nickname-box';
      nickRow.style.cssText = `margin-top:8px; display:flex; align-items:center; gap:7px; flex-wrap:wrap; background:#f8f8d8; color:${INK}; border:2.5px solid ${INK}; border-radius:4px; padding:7px 10px; box-shadow:2px 2px 0 ${INK}; font-family:'Space Grotesk',sans-serif;`;
      nickRow.innerHTML = `
        <label for="plf-catch-nickname-input" style="font-size:12px; font-weight:900; white-space:nowrap;">✏️ Spitzname:</label>
        <input id="plf-catch-nickname-input" type="text" maxlength="18" placeholder="${escapeHtml(speciesName)}" style="flex:1; min-width:130px; padding:5px 9px; font-size:13px; font-weight:800; border:2px solid ${INK}; border-radius:4px; background:#fff; color:${INK}; outline:none;" />
        <button type="button" id="plf-catch-nickname-save" style="padding:5px 10px; font-size:12px; font-weight:900; border:2px solid ${INK}; border-radius:4px; background:#38d868; color:${INK}; cursor:pointer;">💾 Speichern</button>
        <button type="button" id="plf-catch-nickname-random" style="padding:5px 10px; font-size:12px; font-weight:900; border:2px solid ${INK}; border-radius:4px; background:#f8d840; color:${INK}; cursor:pointer;">🎲 Zufall</button>
        ${prof?.trait ? `<span style="font-size:11px; font-weight:900; padding:2px 7px; border-radius:4px; background:#bbf7d0; border:1.5px solid ${INK}; color:#14532d;">${escapeHtml(prof.trait.emoji || '')} ${escapeHtml(prof.trait.name)}${bonusLbl ? ` (${escapeHtml(bonusLbl)})` : ''}</span>` : ''}
      `;
      const _resultInfo = shell.endBarEl.querySelector('.comic-shell-result-info');
      const _exitBtn = shell.endBarEl.querySelector('[data-plf-finish-exit="1"]');
      if (_resultInfo && _exitBtn && _exitBtn.parentElement === _resultInfo) _resultInfo.insertBefore(nickRow, _exitBtn);
      else if (_resultInfo) _resultInfo.appendChild(nickRow);
      else { shell.endBarEl.style.flexDirection = 'column'; shell.endBarEl.appendChild(nickRow); }
      catchNickInput = nickRow.querySelector('#plf-catch-nickname-input');
      if (catchNickInput) {
        catchNickInput.value = prof?.nickname || '';
        catchNickInput.addEventListener('input', () => persistCatchNickname());
        catchNickInput.addEventListener('change', () => persistCatchNickname());
        catchNickInput.addEventListener('keydown', (e) => {
          e.stopPropagation();
          if (e.key === 'Enter') { e.preventDefault(); persistCatchNickname(); catchNickInput.blur(); }
          else if (e.key === 'Escape') { e.preventDefault(); catchNickInput.blur(); }
        });
      }
      nickRow.querySelector('#plf-catch-nickname-save')?.addEventListener('click', (e) => {
        persistCatchNickname();
        e.currentTarget.textContent = '✅ Gespeichert';
      });
      nickRow.querySelector('#plf-catch-nickname-random')?.addEventListener('click', () => {
        const rolled = rollRandomPokemonNickname(caughtId);
        if (catchNickInput) catchNickInput.value = rolled;
        persistCatchNickname(rolled);
      });
    }

    if (mode === 'gang_battle') {
      const exitBtn = shell.endBarEl?.querySelector('[data-plf-finish-exit="1"]');
      if (exitBtn) exitBtn.id = 'gc-exit-btn';
    }
  }

  // =========================================================================
  // 60FPS LOW-RES PIXEL BUFFER RENDER LOOP (240×128 -> 720×384 crisp blit)
  // =========================================================================

  function getPlatPalette() {
    const b = String(biome || 'park').toLowerCase();
    if (b === 'street') return { top: '#a8b0b8', hi: '#c8d0d8', side: '#485058', speck: '#707880', shadow: 'rgba(24,28,36,0.34)' };
    if (b === 'beach') return { top: '#f8e8a8', hi: '#fff4c8', side: '#b88838', speck: '#d8a850', shadow: 'rgba(88,60,24,0.26)' };
    if (b === 'water') return { top: '#a8d8e8', hi: '#d8f0f8', side: '#205880', speck: '#68b0d0', shadow: 'rgba(16,40,72,0.3)' };
    if (b === 'forest') return { top: '#68b850', hi: '#90d868', side: '#205820', speck: '#387828', shadow: 'rgba(16,40,16,0.32)' };
    if (b === 'night') return { top: '#4c5488', hi: '#6874a8', side: '#1c2040', speck: '#343c68', shadow: 'rgba(12,12,28,0.4)' };
    if (b === 'gym') return { top: '#787888', hi: '#9898a8', side: '#2c2c34', speck: '#50505c', shadow: 'rgba(16,16,24,0.36)' };
    return { top: '#78d060', hi: '#a0e878', side: '#408838', speck: '#50a040', shadow: 'rgba(24,48,24,0.28)' };
  }

  function renderFrame(dt) {
    introTimer = Math.min(0.55, introTimer + dt);
    const introP = easeOutCubic(introTimer / 0.55);
    const enemySlideX = Math.round((1 - introP) * -120);
    const playerSlideX = Math.round((1 - introP) * 120);

    screenShake = Math.max(0, screenShake - dt);

    // Smoothly lerp displayed HP bars & decay fighter motion
    for (const f of [...team, ...enemyTeam]) {
      f.displayHp = lerp(f.displayHp, f.hp, clamp(dt * 8, 0, 1));
      if (Math.abs(f.displayHp - f.hp) < 0.25) f.displayHp = f.hp;
      f.lunge = Math.max(0, f.lunge - dt * 4.2);
      f.recoil = Math.max(0, f.recoil - dt * 4.4);
      f.hitFlash = Math.max(0, f.hitFlash - dt * 2.4);
    }

    // Advance floating pixel damage popups
    for (let i = floatingPopups.length - 1; i >= 0; i--) {
      const fp = floatingPopups[i];
      fp.age += dt;
      if (fp.age >= fp.life) floatingPopups.splice(i, 1);
    }

    // Advance active animation
    let animProgress = 0;
    if (anim) {
      anim.elapsed += dt;
      animProgress = clamp(anim.elapsed / anim.duration, 0, 1);
      if (animProgress >= 1 && !anim.done) {
        anim.done = true;
        const doneCb = anim.onDone;
        anim = null;
        if (typeof doneCb === 'function') doneCb();
      }
    }

    // Render onto crisp 240×128 GBA pixel buffer
    bctx.imageSmoothingEnabled = false;
    drawGbaBackdrop(bctx, biome, sec);

    const platPal = getPlatPalette();
    drawGbaPlatform(bctx, ENEMY_POS.x + enemySlideX, ENEMY_POS.y - 3, 44, 11, platPal);
    drawGbaPlatform(bctx, PLAYER_POS.x + playerSlideX, PLAYER_POS.y - 6, 48, 12, platPal);

    const active = getActive();
    const enemy = getEnemy();
    const bobFrame = Math.floor(sec * 2.4) % 2; // Authentic discrete 2-frame pixel idle bob

    // Hide enemy sprite while inside Pokéball
    const enemyHidden = anim && anim.key === 'pokeball_capture' && animProgress >= 0.34 && (animProgress < 0.88 || anim.caught);

    // Draw enemy fighter (front-sprite or 64×64 GBA Pokémon PNG)
    if (!enemyHidden && enemy.hp > 0) {
      const ex = Math.round(ENEMY_POS.x + enemySlideX - enemy.lunge * 10 + Math.sin(enemy.recoil * 30) * 3);
      const ey = Math.round(ENEMY_POS.y + (bobFrame ? -1 : 0));
      const flashWhite = enemy.hitFlash > 0.72;
      // Classic 3× GBA hit blink
      const blinkHide = enemy.hitFlash > 0.08 && enemy.hitFlash <= 0.72 && Math.floor(enemy.hitFlash * 10) % 2 === 1;
      if (!blinkHide) {
        if (enemy.kind === 'pokemon') {
          drawGbaPokemonSprite(bctx, enemy.id, ex, ey, 56, { hitFlash: flashWhite, shadow: false });
        } else {
          const eKind = mode === 'trainer' ? 'team_rocket' : (enemy.archetype || enemy.faction || 'rival');
          drawGbaFrontSprite(bctx, eKind, enemy.weaponId, ex, ey, {
            isJackpot: Boolean(enemy.isJackpot),
            hitFlash: flashWhite,
          });
        }
      }
    }

    // Draw player fighter (3/4 back-sprite or flipped 64×64 GBA Pokémon PNG)
    if (active.hp > 0) {
      const px = Math.round(PLAYER_POS.x + playerSlideX + active.lunge * 12 - Math.sin(active.recoil * 30) * 3);
      const py = Math.round(PLAYER_POS.y + (bobFrame ? 1 : 0));
      const flashWhite = active.hitFlash > 0.72;
      const blinkHide = active.hitFlash > 0.08 && active.hitFlash <= 0.72 && Math.floor(active.hitFlash * 10) % 2 === 1;
      if (!blinkHide) {
        if (active.kind === 'pokemon') {
          drawGbaPokemonSprite(bctx, active.id, px, py - 2, 58, { flipX: true, hitFlash: flashWhite, shadow: false });
        } else {
          drawGbaBackSprite(bctx, active.id, active.weaponId, px, py + 4, {
            outfitId: active.outfitId,
            hitFlash: flashWhite,
          });
        }
      }
    }

    // Active attack / weapon / capture animation layer
    if (anim) {
      drawActiveAnimation(bctx, anim, animProgress, anim.src || PLAYER_POS, anim.dst || ENEMY_POS, sec);
    }

    // Floating pixel damage / status popups
    for (const fp of floatingPopups) {
      const t = fp.age / fp.life;
      const fy = Math.round(fp.y - easeOutCubic(Math.min(1, t * 1.4)) * 12);
      drawPixelText(bctx, fp.text, fp.x, fy, fp.color, INK, 'center');
    }

    // Authentic GBA Status HUD plates (after intro slide settles slightly)
    if (introP > 0.4) {
      const alreadyOwned = mode === 'wild' && Boolean(player.pokemonBox?.includes(enemy.id));
      drawEnemyHudPanel(
        bctx, enemy, mode,
        getCatchChance('pokeball'),
        enemyTeam.filter((f) => f.hp > 0).length,
        enemyTeam.length,
        alreadyOwned
      );
      drawPlayerHudPanel(bctx, active);
    }

    // Nearest-neighbor blit 240×128 -> 720×384 with integer screen shake!
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, OUT_W, OUT_H);
    const shX = screenShake > 0 ? Math.round((Math.random() - 0.5) * 4) * GBA_SCALE : 0;
    const shY = screenShake > 0 ? Math.round((Math.random() - 0.5) * 3) * GBA_SCALE : 0;
    ctx.drawImage(gbaBuf, shX, shY, OUT_W, OUT_H);
  }

  function loop(ts) {
    if (destroyed) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    sec += dt;
    renderFrame(dt);
    rafId = requestAnimationFrame(loop);
  }

  // =========================================================================
  // KEYBOARD NAVIGATION (Arrows/WASD, Enter/Space/Z, Esc/X/Backspace, 1-4, R)
  // =========================================================================

  function onKeyDown(e) {
    if (destroyed || finished) return;
    const tgt = e.target;
    if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA' || tgt.isContentEditable)) return;
    const k = e.key;
    const kl = k.toLowerCase();

    if (surrenderOpen) {
      const nBtns = getNegotiateButtons();
      if (k === 'Escape' || kl === 'x') {
        e.preventDefault(); e.stopPropagation(); closeSurrender();
      } else if (k === 'ArrowDown' || kl === 's' || k === 'ArrowRight' || (k === 'Tab' && !e.shiftKey)) {
        e.preventDefault();
        if (nBtns.length) { negotiateIdx = (negotiateIdx + 1) % nBtns.length; syncNegotiateFocus(); }
      } else if (k === 'ArrowUp' || kl === 'w' || k === 'ArrowLeft' || (k === 'Tab' && e.shiftKey)) {
        e.preventDefault();
        if (nBtns.length) { negotiateIdx = (negotiateIdx - 1 + nBtns.length) % nBtns.length; syncNegotiateFocus(); }
      } else if (kl >= '1' && kl <= '5') {
        const directIdx = Number(kl) - 1;
        if (nBtns[directIdx]) { e.preventDefault(); nBtns[directIdx].click(); }
      } else if (k === 'Enter' || k === ' ' || e.code === 'Space' || kl === 'z') {
        e.preventDefault();
        if (nBtns[negotiateIdx]) nBtns[negotiateIdx].click();
      }
      return;
    }

    if (mode === 'gang_battle' && kl === 'r' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      openSurrender();
      return;
    }

    if (busy) return;

    const btns = Array.from(menuBoxEl.querySelectorAll('button.gba-btn'));
    const count = btns.length;

    if (menuView === 'moves' && ['1', '2', '3', '4'].includes(k)) {
      e.preventDefault();
      executePlayerMove(Number(k) - 1);
      return;
    }

    if (k === 'Backspace' || kl === 'x' || (k === 'Escape' && menuView !== 'root' && menuView !== 'forced_switch')) {
      e.preventDefault(); e.stopPropagation();
      if (menuView !== 'root' && menuView !== 'forced_switch') openSubMenu('root');
      return;
    }
    if (k === 'Escape' && menuView === 'root' && !hasHostAbort) {
      e.preventDefault();
      if (mode === 'gang_battle') { e.stopPropagation(); openSurrender(); }
      else attemptRun();
      return;
    }

    if (count === 0) return;
    const isGrid2x2 = menuView === 'root' || menuView === 'moves';
    if (k === 'ArrowRight' || kl === 'd') {
      e.preventDefault(); cursorIdx = (cursorIdx + 1) % count; syncCursorHighlight();
    } else if (k === 'ArrowLeft' || kl === 'a') {
      e.preventDefault(); cursorIdx = (cursorIdx - 1 + count) % count; syncCursorHighlight();
    } else if (k === 'ArrowDown' || kl === 's') {
      e.preventDefault();
      const step = isGrid2x2 && cursorIdx + 2 < count ? 2 : 1;
      cursorIdx = (cursorIdx + step) % count;
      syncCursorHighlight();
    } else if (k === 'ArrowUp' || kl === 'w') {
      e.preventDefault();
      const step = isGrid2x2 && cursorIdx - 2 >= 0 ? 2 : 1;
      cursorIdx = (cursorIdx - step + count) % count;
      syncCursorHighlight();
    } else if (k === 'Enter' || k === ' ' || e.code === 'Space' || kl === 'z') {
      e.preventDefault();
      const target = btns[cursorIdx];
      if (target && !target.disabled) target.click();
    }
  }

  // =========================================================================
  // TEST / VERIFICATION HOOKS (100% preserved)
  // =========================================================================

  const stateHook = () => ({
    mode,
    battleStyle: 'gba_pokemon',
    faction,
    surrenderOpen,
    openSurrender,
    closeSurrender,
    tryPokeballGag: (ballKey = 'pokeball') => executeThrowBall(ballKey, true),
    menuView,
    cursorIdx,
    activeFighter: getActive(),
    team,
    enemy: getEnemy(),
    pokeId: getEnemy().id,
    pokeballs: { ...(player.pokeballs || {}) },
    catchChancePokeball: getCatchChance('pokeball'),
    catchChanceSuperball: getCatchChance('superball'),
    animActive: Boolean(anim),
    lastAnim,
    finished,
    caught: Boolean(finalPayload?.caught),
    won: Boolean(finalPayload?.won),
    playerAlive: team.filter((f) => f.hp > 0).length,
    enemyAlive: enemyTeam.filter((f) => f.hp > 0).length,
    forceAttack: (idx = 0) => executePlayerMove(idx, true),
    forceSwitch: (idx = 0) => executeSwitch(idx, false),
    forceThrowBall: (ballKey = 'pokeball') => executeThrowBall(ballKey, true),
    forceSetEnemyHp: (hp = 1) => {
      const e = getEnemy();
      e.hp = clamp(Math.round(Number(hp)), 0, e.maxHp);
      e.displayHp = e.hp;
      renderFrame(0.016);
      renderMenu();
    },
    forceCatch: (didCatch = true) => {
      const e = getEnemy();
      if (didCatch) {
        xpAwards = awardXpToTeam(40);
        finishBattle({
          won: true, caught: true, defeatedWild: false, paydayCash, xpAwards,
          stampText: 'GEFANGEN!', summary: `${e.name} wurde gefangen!`,
          details: formatXpDetails(xpAwards) || `${e.name} wurde deiner Box hinzugefügt.`,
        });
      } else {
        finishBattle({
          won: false, caught: false, defeatedWild: false,
          stampText: 'ENTKOMMEN', summary: `${e.name} ist entkommen!`,
          details: 'Versuche es beim nächsten Treffen erneut.',
        });
      }
    },
    forceFinish: (didWin = true) => {
      if (mode === 'gang_battle') {
        if (didWin) {
          for (const e of enemyTeam) { e.hp = 0; e.displayHp = 0; }
          for (const j of jackpotEnemies) { j.hp = 0; j.displayHp = 0; }
          resolveGangVictory();
        } else {
          finishBattle({
            won: false, caught: false, defeatedWild: false,
            stampText: 'NIEDERLAGE', summary: 'Dein Trupp wurde im Kampf überrannt!',
          });
        }
        return;
      }
      finishBattle({
        won: Boolean(didWin), caught: false, defeatedWild: mode === 'wild' && Boolean(didWin),
        paydayCash: didWin ? 120 + paydayCash : paydayCash,
        paydayBonus: didWin ? 120 + paydayCash : paydayCash,
        xpAwards: didWin ? awardXpToTeam(50) : xpAwards,
        stampText: didWin ? 'SIEG!' : 'NIEDERLAGE',
        summary: didWin ? 'Duell gewonnen!' : 'Duell verloren.',
      });
    },
  });

  const forceCombatEndHook = (didWin = true) => stateHook().forceFinish(didWin);
  const combatCheckHook = () => ({
    ...stateHook(),
    hasHostAbort,
    hasSurrenderBtn: Boolean(mode === 'gang_battle'),
    pokemonUnitsCount: team.filter((f) => f.kind === 'pokemon').length,
  });

  if (typeof window !== 'undefined') {
    window.__PLF_GBA_BATTLE_STATE__ = stateHook;
    if (mode === 'wild') window.__PLF_POKE_CATCH_STATE__ = stateHook;
    else if (mode === 'gang_battle') {
      window.__PLF_FORCE_COMBAT_END__ = forceCombatEndHook;
      window.__PLF_COMBAT_CHECK__ = combatCheckHook;
    } else window.__PLF_POKE_DUEL_STATE__ = stateHook;
    window.addEventListener('keydown', onKeyDown);
  }

  function cleanup() {
    if (destroyed) return;
    destroyed = true;
    if (rafId) cancelAnimationFrame(rafId);
    for (const id of timers) clearTimeout(id);
    timers.clear();
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', onKeyDown);
      if (window.__PLF_GBA_BATTLE_STATE__ === stateHook) delete window.__PLF_GBA_BATTLE_STATE__;
      if (window.__PLF_POKE_CATCH_STATE__ === stateHook) delete window.__PLF_POKE_CATCH_STATE__;
      if (window.__PLF_POKE_DUEL_STATE__ === stateHook) delete window.__PLF_POKE_DUEL_STATE__;
      if (window.__PLF_FORCE_COMBAT_END__ === forceCombatEndHook) delete window.__PLF_FORCE_COMBAT_END__;
      if (window.__PLF_COMBAT_CHECK__ === combatCheckHook) delete window.__PLF_COMBAT_CHECK__;
    }
    shell.destroy();
  }

  renderMenu();
  renderFrame(0.016);
  rafId = requestAnimationFrame(loop);

  return {
    cleanup,
    destroy: () => abortBattle(),
  };
}
