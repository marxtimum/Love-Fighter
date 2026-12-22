// Project Love Fighter V2 – Classic GBA Turn-Based Battle Engine & 20 Canvas2D Animations
// Supports wild Pokémon encounters (capture + KO + mercy-weaken) and trainer duels with full party switching.

import { mountComicStageShell } from '../ui/comicStageShell.js';
import {
  drawPokemonSprite,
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
import {
  TYPE_COLORS,
  STATUS_META,
  consumePokeballImmediate,
  computeGbaCatchChance,
  computeBattleDamage,
  buildPlayerBattleParty,
  buildEnemyEncounter,
  getTypeEffectiveness,
} from '../core/pokemonBattleCatalog.js';
import { GANG_PORTRAITS } from '../assets/gangPortraits.js';
import { STREET_GANG_PORTRAITS } from '../assets/streetGangPortraits.js';
import { GANG_CATALOG } from './gangCatalog.js';
import { resolveJackpotLoot } from './enemyArsenal.js';
import { getHotelGangBuff } from './hotelAndStreetGangs.js';
import { resolveHeroOutfitPortrait } from '../core/wardrobeSystem.js';

const INK = '#090d16';
const CW = 780;
const CH = 300;
const ENEMY_POS = { x: 575, y: 152 };
const PLAYER_POS = { x: 205, y: 244 };
const STYLE_ID = 'plf-gba-battle-styles';
const ARENA_TO_BIOME = {
  harbor: 'water',
  beach_barranco: 'beach',
  playground: 'park',
  forest_east: 'forest',
  storefront: 'night',
  munich_street: 'street',
};

function ensureGbaStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .gba-battle-wrap {
      position: relative;
      width: 100%;
      max-width: 800px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      user-select: none;
    }
    .gba-canvas-frame {
      position: relative;
      width: 100%;
      aspect-ratio: 780 / 300;
      border: 3.5px solid #090d16;
      border-radius: 12px;
      box-shadow: 4px 4px 0 #090d16;
      overflow: hidden;
      background: #1e293b;
    }
    .gba-battle-canvas {
      display: block;
      width: 100%;
      height: 100%;
    }
    .gba-hotel-buff-pill {
      background: linear-gradient(90deg, #064e3b, #047857);
      color: #ecfdf5;
      border: 2px solid #34d399;
      border-radius: 8px;
      padding: 4px 10px;
      font-size: 12.5px;
      font-weight: 800;
      text-align: center;
    }
    .plf-negotiate-overlay .kb-focus {
      outline: 3px solid #fbbf24;
      box-shadow: 0 0 0 2px #090d16, 0 0 14px rgba(251, 191, 36, 0.55);
    }
    .gba-deck {
      display: grid;
      grid-template-columns: minmax(210px, 1.05fr) minmax(290px, 1.35fr);
      gap: 10px;
      width: 100%;
    }
    @media (max-width: 680px) {
      .gba-deck {
        grid-template-columns: 1fr;
      }
    }
    #gba-msg-box {
      background: #fefce8;
      color: #090d16;
      border: 3.5px solid #090d16;
      border-radius: 12px;
      box-shadow: 4px 4px 0 #090d16;
      padding: 12px 14px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 6px;
      min-height: 126px;
      font-family: 'Space Grotesk', system-ui, sans-serif;
    }
    .gba-msg-main {
      font-size: 14.5px;
      font-weight: 800;
      line-height: 1.38;
      color: #090d16;
    }
    .gba-msg-sub {
      font-size: 12px;
      font-weight: 700;
      line-height: 1.3;
      color: #334155;
      border-top: 2px dashed rgba(9, 13, 22, 0.22);
      padding-top: 6px;
    }
    #gba-menu-box {
      background: #f8f5ec;
      color: #090d16;
      border: 3.5px solid #090d16;
      border-radius: 12px;
      box-shadow: 4px 4px 0 #090d16;
      padding: 10px;
      min-height: 126px;
      display: flex;
      flex-direction: column;
      gap: 7px;
      justify-content: center;
    }
    .gba-grid-2x2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 7px;
      width: 100%;
    }
    .gba-btn {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      justify-content: center;
      gap: 3px;
      width: 100%;
      padding: 9px 11px 9px 22px;
      border: 2.5px solid #090d16;
      border-radius: 9px;
      background: #ffffff;
      color: #090d16;
      box-shadow: 2px 2px 0 #090d16;
      font-family: 'Space Grotesk', system-ui, sans-serif;
      font-size: 13.5px;
      font-weight: 800;
      cursor: pointer;
      text-align: left;
      transition: transform 0.08s ease, background-color 0.08s ease;
    }
    .gba-btn::before {
      content: '▸';
      position: absolute;
      left: 8px;
      top: 50%;
      transform: translateY(-50%);
      font-size: 13px;
      font-weight: 900;
      color: #090d16;
      opacity: 0;
    }
    .gba-btn:hover:not(:disabled),
    .gba-btn.is-cursor:not(:disabled) {
      background: #fef08a;
      transform: translate(-1px, -1px);
      box-shadow: 3px 3px 0 #090d16;
      outline: none;
    }
    .gba-btn.is-cursor::before {
      opacity: 1;
    }
    .gba-btn:disabled {
      opacity: 0.48;
      cursor: not-allowed;
      background: #e2e8f0;
      box-shadow: none;
    }
    .gba-btn-root {
      font-size: 14.5px;
      padding: 13px 12px 13px 24px;
      align-items: center;
      flex-direction: row;
      justify-content: flex-start;
      gap: 6px;
    }
    .gba-btn-fight { background: #fee2e2; }
    .gba-btn-bag { background: #ffedd5; }
    .gba-btn-team { background: #dcfce7; }
    .gba-btn-run { background: #e0f2fe; }
    .gba-btn-move {
      padding: 7px 9px 7px 20px;
      min-height: 52px;
    }
    .gba-move-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      gap: 4px;
      font-size: 13px;
      font-weight: 900;
    }
    .gba-move-meta {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 4px;
      width: 100%;
      font-size: 10.5px;
      font-weight: 800;
      font-family: 'JetBrains Mono', ui-monospace, monospace;
      color: #334155;
    }
    .gba-type-pill {
      display: inline-block;
      padding: 1px 6px;
      border-radius: 999px;
      border: 1.5px solid #090d16;
      font-size: 10px;
      font-weight: 900;
      color: #090d16;
      line-height: 1.25;
      white-space: nowrap;
    }
    .gba-chip {
      display: inline-block;
      padding: 1px 5px;
      border-radius: 5px;
      border: 1.5px solid #090d16;
      background: #e2e8f0;
      color: #090d16;
      font-size: 9.5px;
      font-weight: 900;
      line-height: 1.25;
    }
    .gba-chip-mercy { background: #bbf7d0; }
    .gba-chip-status { background: #e9d5ff; }
    .gba-chip-eff { background: #fef08a; }
    .gba-back-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      width: 100%;
    }
    .gba-btn-back {
      padding: 6px 12px 6px 22px;
      background: #e2e8f0;
      font-size: 12px;
      width: auto;
      flex-shrink: 0;
    }
    .gba-menu-hint {
      font-size: 11px;
      font-weight: 700;
      color: #475569;
      font-family: 'JetBrains Mono', ui-monospace, monospace;
    }
    .gba-team-list {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
      max-height: 162px;
      overflow-y: auto;
      padding-right: 2px;
    }
    @media (max-width: 560px) {
      .gba-team-list { grid-template-columns: 1fr; }
    }
    .gba-team-row {
      padding: 6px 8px 6px 20px;
      gap: 3px;
    }
    .gba-team-row.is-active {
      background: #dbeafe;
      border-color: #090d16;
    }
    .gba-team-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      gap: 4px;
      font-size: 12px;
      font-weight: 900;
    }
    .gba-role-chip {
      display: inline-block;
      padding: 0 5px;
      border-radius: 4px;
      border: 1.5px solid #090d16;
      font-size: 9px;
      font-weight: 900;
      letter-spacing: 0.03em;
      background: #fde047;
      color: #090d16;
    }
    .gba-role-gang { background: #fca5a5; }
    .gba-role-poke { background: #7dd3fc; }
    .gba-mini-kp-track {
      width: 100%;
      height: 7px;
      border: 1.5px solid #090d16;
      border-radius: 999px;
      background: #1e293b;
      overflow: hidden;
    }
    .gba-mini-kp-fill {
      height: 100%;
      transition: width 0.2s ease;
    }
    .gba-bag-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
      width: 100%;
    }
    .gba-btn-bag-row {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 9px 11px 9px 24px;
      font-size: 13px;
    }
    .gba-bag-pct {
      font-family: 'JetBrains Mono', ui-monospace, monospace;
      font-size: 11.5px;
      font-weight: 900;
      background: #090d16;
      color: #fde047;
      padding: 2px 7px;
      border-radius: 999px;
    }
  `;
  document.head.appendChild(style);
}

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
  if (ratio > 0.5) return '#22c55e';
  if (ratio > 0.2) return '#facc15';
  return '#ef4444';
}

function drawRoundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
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
      label: meta.shortTag || meta.label || String(status).toUpperCase().slice(0, 4),
      fullLabel: meta.label || status,
      color: meta.color || '#64748b',
      textColor: key === 'par' ? '#090d16' : '#ffffff',
    };
  }
  const map = {
    sleep: { label: 'SLF', fullLabel: 'Schlaf', color: '#a855f7', textColor: '#ffffff' },
    slp: { label: 'SLF', fullLabel: 'Schlaf', color: '#a855f7', textColor: '#ffffff' },
    par: { label: 'PAR', fullLabel: 'Gelähmt', color: '#eab308', textColor: '#090d16' },
    paralysis: { label: 'PAR', fullLabel: 'Gelähmt', color: '#eab308', textColor: '#090d16' },
    stun: { label: 'PAR', fullLabel: 'Gelähmt', color: '#eab308', textColor: '#090d16' },
    burn: { label: 'BRN', fullLabel: 'Brand', color: '#f97316', textColor: '#ffffff' },
    brn: { label: 'BRN', fullLabel: 'Brand', color: '#f97316', textColor: '#ffffff' },
    confuse: { label: 'VRW', fullLabel: 'Verwirrt', color: '#ec4899', textColor: '#ffffff' },
    confused: { label: 'VRW', fullLabel: 'Verwirrt', color: '#ec4899', textColor: '#ffffff' },
    fear: { label: 'RES', fullLabel: 'Eingeschüchtert', color: '#64748b', textColor: '#ffffff' },
  };
  return map[key] || { label: String(status).toUpperCase().slice(0, 4), fullLabel: status, color: '#64748b', textColor: '#ffffff' };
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

function inferAnimKey(move, attacker) {
  const explicit = move?.anim || move?.animKey || move?.animation;
  if (explicit) return String(explicit);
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

function playSfx(sound, method) {
  if (!sound || typeof sound[method] !== 'function') return;
  try {
    sound[method]();
  } catch {
    // Ignore audio context errors
  }
}

function resolvePortraitUrl(fighter, portraits, gangCatalogRef) {
  if (!fighter) return '';
  if (fighter.portraitUrl) return fighter.portraitUrl;
  const id = fighter.id;
  if (fighter.kind === 'player') {
    if (fighter.portraitKey && portraits?.[fighter.portraitKey]) return portraits[fighter.portraitKey];
    if (id === 'prollo' && portraits?.prollo) return portraits.prollo;
    if (id === 'mausi' && portraits?.mausi) return portraits.mausi;
    return portraits?.mausi || portraits?.prollo || '';
  }
  if (fighter.streetPortraitKey && STREET_GANG_PORTRAITS[fighter.streetPortraitKey]) {
    return STREET_GANG_PORTRAITS[fighter.streetPortraitKey];
  }
  if (fighter.streetPortraitKey && portraits?.[fighter.streetPortraitKey]) {
    return portraits[fighter.streetPortraitKey];
  }
  if (fighter.portraitKey && STREET_GANG_PORTRAITS[fighter.portraitKey]) {
    return STREET_GANG_PORTRAITS[fighter.portraitKey];
  }
  if (STREET_GANG_PORTRAITS[id]) return STREET_GANG_PORTRAITS[id];
  const def = gangCatalogRef?.[id] || GANG_CATALOG[id];
  if (fighter.portraitKey && portraits?.[fighter.portraitKey]) return portraits[fighter.portraitKey];
  if (def?.portraitKey && portraits?.[def.portraitKey]) return portraits[def.portraitKey];
  if (GANG_PORTRAITS[id]) return GANG_PORTRAITS[id];
  if (def?.portrait && !String(def.portrait).startsWith('data:image/svg+xml')) return def.portrait;
  return def?.portrait || '';
}

function makeFighterDefaults(raw, side, gangCatalogRef) {
  const f = { ...raw };
  const kind = f.kind || (POKEMON_CATALOG[f.id] ? 'pokemon' : f.id === 'prollo' || f.id === 'mausi' ? 'player' : 'gang');
  const maxHp = Math.max(1, Math.round(Number(f.maxHp ?? f.hp ?? 100)));
  const hp = clamp(Math.round(Number(f.hp ?? maxHp)), 0, maxHp);
  const level = Math.max(1, Math.round(Number(f.level ?? f.lv ?? 1)));
  const roleLabel = f.roleLabel || f.role || (kind === 'player' ? 'BOSS' : kind === 'gang' ? 'GANG' : 'POKÉ');
  const uid = f.uid || `${kind}:${f.id}`;
  const moves = Array.isArray(f.moves) && f.moves.length > 0
    ? f.moves.map((m) => ({
        ...m,
        ap: m.ap ?? m.pp ?? m.maxAp ?? m.maxPp ?? 15,
        maxAp: m.maxAp ?? m.maxPp ?? m.pp ?? m.ap ?? 15,
      }))
    : [
        {
          id: 'tackle',
          name: 'Tackle',
          type: 'Normal',
          power: 35,
          ap: 20,
          maxAp: 20,
          anim: 'brawl_slap',
          desc: 'Direkter Angriff.',
        },
      ];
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
    type: f.type || POKEMON_CATALOG[f.id]?.type || 'Normal',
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
    spriteStyle: f.spriteStyle || gangDef?.spriteStyle || null,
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
// BIOME BACKDROPS & PLATFORMS
// =========================================================================

function drawGbaBackdrop(ctx, biome, sec) {
  const b = String(biome || 'park').toLowerCase();
  let skyTop = '#38bdf8';
  let skyBot = '#e0f2fe';
  let hillColor = '#4ade80';
  let groundTop = '#86efac';
  let groundBot = '#22c55e';
  let platTop = '#4ade80';
  let platSide = '#15803d';
  let platRing = '#fef08a';
  let halftone = 'rgba(9,13,22,0.06)';

  if (b === 'water' || b === 'beach') {
    skyTop = b === 'beach' ? '#0ea5e9' : '#0284c7';
    skyBot = b === 'beach' ? '#fef08a' : '#bae6fd';
    hillColor = b === 'beach' ? '#f59e0b' : '#38bdf8';
    groundTop = b === 'beach' ? '#fde68a' : '#7dd3fc';
    groundBot = b === 'beach' ? '#f59e0b' : '#0284c7';
    platTop = b === 'beach' ? '#fef3c7' : '#38bdf8';
    platSide = b === 'beach' ? '#d97706' : '#0369a1';
    platRing = '#ffffff';
  } else if (b === 'night') {
    skyTop = '#0f172a';
    skyBot = '#4c1d95';
    hillColor = '#312e81';
    groundTop = '#4338ca';
    groundBot = '#1e1b4b';
    platTop = '#6366f1';
    platSide = '#1e1b4b';
    platRing = '#e879f9';
    halftone = 'rgba(255,255,255,0.07)';
  } else if (b === 'forest') {
    skyTop = '#166534';
    skyBot = '#bbf7d0';
    hillColor = '#15803d';
    groundTop = '#4ade80';
    groundBot = '#14532d';
    platTop = '#86efac';
    platSide = '#166534';
    platRing = '#fef08a';
  } else if (b === 'street') {
    skyTop = '#f97316';
    skyBot = '#fde68a';
    hillColor = '#475569';
    groundTop = '#94a3b8';
    groundBot = '#475569';
    platTop = '#cbd5e1';
    platSide = '#334155';
    platRing = '#facc15';
  }

  // Sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, 185);
  sky.addColorStop(0, skyTop);
  sky.addColorStop(1, skyBot);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CW, 190);

  // Subtle Pop-Art halftone band across upper sky
  ctx.fillStyle = halftone;
  for (let gx = 12; gx < CW; gx += 22) {
    for (let gy = 10; gy < 120; gy += 18) {
      const r = 1.4 + (1 - gy / 140) * 1.6;
      ctx.beginPath();
      ctx.arc(gx + (gy % 36 === 0 ? 11 : 0), gy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Biome decorative horizon silhouettes (rich Pop-Art 2.5D details)
  if (b === 'night') {
    // Twinkling stars, moon halo & glowing neon skyline
    const moonGlow = ctx.createRadialGradient(685, 52, 10, 685, 52, 68);
    moonGlow.addColorStop(0, 'rgba(254,240,138,0.55)');
    moonGlow.addColorStop(1, 'rgba(254,240,138,0)');
    ctx.fillStyle = moonGlow;
    ctx.beginPath(); ctx.arc(685, 52, 68, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fef08a';
    for (let i = 0; i < 20; i++) {
      const sx = ((i * 97) % (CW - 40)) + 20;
      const sy = 16 + ((i * 41) % 82);
      const sr = 1.4 + Math.abs(Math.sin(sec * 2.2 + i)) * 1.9;
      ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(685, 52, 23, 0, Math.PI * 2);
    ctx.fillStyle = '#fef9c3'; ctx.fill(); ctx.lineWidth = 2.8; ctx.strokeStyle = INK; ctx.stroke();
    // Night skyline + neon accents
    const nBldgs = [[0, 92, 68], [62, 66, 62], [118, 102, 74], [188, 72, 54], [240, 112, 86], [322, 80, 64], [386, 98, 74], [456, 68, 60], [516, 104, 82], [594, 78, 76], [668, 56, 116]];
    for (let bi = 0; bi < nBldgs.length; bi++) {
      const [bx, by, bw] = nBldgs[bi];
      ctx.fillStyle = bi % 2 === 0 ? '#1e1b4b' : '#312e81';
      ctx.fillRect(bx, by, bw, 180 - by);
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
      ctx.strokeRect(bx, by, bw, 180 - by);
      ctx.fillStyle = bi % 3 === 0 ? '#f472b6' : '#38bdf8';
      ctx.fillRect(bx + 2, by + 2, bw - 4, 4);
      ctx.fillStyle = '#fde047';
      for (let wy = by + 13; wy < 168; wy += 16) {
        for (let wx = bx + 9; wx < bx + bw - 12; wx += 15) {
          if (((wx + wy + bi) % 3) !== 0) ctx.fillRect(wx, wy, 7, 8);
        }
      }
    }
  } else if (b === 'street') {
    // Warm golden-hour Munich Altbau skyline + Frauenkirche domes
    ctx.beginPath(); ctx.arc(620, 66, 30, 0, Math.PI * 2);
    ctx.fillStyle = '#fef08a'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#ea580c'; ctx.stroke();
    const bldgs = [
      [0, 102, 74, '#b45309'], [70, 82, 66, '#d97706'], [134, 110, 84, '#9a3412'],
      [216, 70, 56, '#475569'], [270, 96, 72, '#b91c1c'], [340, 112, 86, '#7c2d12'],
      [424, 80, 64, '#334155'], [486, 100, 74, '#c2410c'], [558, 76, 68, '#475569'],
      [624, 92, 78, '#b45309'], [698, 70, 86, '#334155'],
    ];
    for (const [bx, by, bw, col] of bldgs) {
      ctx.fillStyle = col;
      ctx.fillRect(bx, by, bw, 180 - by);
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
      ctx.strokeRect(bx, by, bw, 180 - by);
      // Terracotta roof band
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(bx - 2, by - 7, bw + 4, 8);
      ctx.strokeRect(bx - 2, by - 7, bw + 4, 8);
      ctx.fillStyle = '#fef9c3';
      for (let wy = by + 12; wy < 166; wy += 18) {
        for (let wx = bx + 10; wx < bx + bw - 14; wx += 18) {
          if (((wx + wy) % 3) !== 0) ctx.fillRect(wx, wy, 7, 10);
        }
      }
    }
    // Distant Frauenkirche twin towers
    ctx.fillStyle = '#7c2d12'; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    for (const tx of [306, 326]) {
      ctx.fillRect(tx, 34, 14, 78); ctx.strokeRect(tx, 34, 14, 78);
      ctx.fillStyle = '#15803d';
      ctx.beginPath(); ctx.arc(tx + 7, 34, 8, Math.PI, 0); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#7c2d12';
    }
  } else {
    // Comic fluffy clouds
    const drawCloud = (cx, cy, s) => {
      ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = INK; ctx.lineWidth = 2.2 / s;
      ctx.beginPath();
      ctx.arc(-18, 0, 14, 0, Math.PI * 2);
      ctx.arc(0, -8, 18, 0, Math.PI * 2);
      ctx.arc(20, 0, 13, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-18, -2, 38, 14);
      ctx.restore();
    };
    drawCloud(140 + Math.sin(sec * 0.25) * 14, 48, 0.9);
    drawCloud(565 - Math.sin(sec * 0.2) * 12, 42, 1.05);

    // Sun disc
    ctx.beginPath(); ctx.arc(395, 56, 30, 0, Math.PI * 2);
    ctx.fillStyle = b === 'beach' ? '#fde047' : '#fef9c3'; ctx.fill();
    ctx.lineWidth = 2.8; ctx.strokeStyle = b === 'beach' ? '#f59e0b' : 'rgba(9,13,22,0.22)'; ctx.stroke();

    // Rolling Pop-Art hills
    ctx.fillStyle = hillColor;
    ctx.beginPath();
    ctx.moveTo(0, 180);
    ctx.quadraticCurveTo(130, 114, 290, 158);
    ctx.quadraticCurveTo(460, 102, 620, 148);
    ctx.quadraticCurveTo(720, 116, CW, 144);
    ctx.lineTo(CW, 180); ctx.closePath();
    ctx.fill(); ctx.lineWidth = 2.8; ctx.strokeStyle = INK; ctx.stroke();

    if (b === 'beach') {
      // Algarve golden sea cliff + stylized palm silhouettes
      ctx.fillStyle = '#d97706';
      ctx.beginPath(); ctx.moveTo(0, 180); ctx.lineTo(0, 102); ctx.lineTo(84, 92); ctx.lineTo(132, 180); ctx.closePath();
      ctx.fill(); ctx.stroke();
      const drawPalm = (px, py, sc, lean) => {
        ctx.save(); ctx.translate(px, py); ctx.scale(sc, sc);
        ctx.strokeStyle = INK; ctx.fillStyle = '#78350f'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(-4, 0); ctx.quadraticCurveTo(lean * 12, -26, lean * 22, -52); ctx.lineTo(lean * 28, -50); ctx.quadraticCurveTo(lean * 16, -24, 5, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#16a34a';
        for (const a of [-2.4, -1.7, -0.9, -0.2, 0.5]) {
          ctx.save(); ctx.translate(lean * 24, -52); ctx.rotate(a);
          ctx.beginPath(); ctx.ellipse(16, 0, 18, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      };
      drawPalm(52, 178, 1.0, 0.8);
      drawPalm(718, 178, 1.15, -0.9);
    } else if (b === 'forest') {
      // Layered Bavarian spruce conifer treeline
      for (let i = 0; i < 14; i++) {
        const tx = i * 60 + 18;
        const th = 54 + (i % 3) * 18;
        ctx.fillStyle = i % 2 === 0 ? '#14532d' : '#166534';
        ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(tx - 24, 178); ctx.lineTo(tx, 178 - th); ctx.lineTo(tx + 24, 178); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    } else if (b === 'water') {
      // Harbor dock crane & lighthouse silhouette
      ctx.fillStyle = '#dc2626'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
      ctx.fillRect(674, 112, 16, 66); ctx.strokeRect(674, 112, 16, 66);
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(674, 130, 16, 14); ctx.strokeRect(674, 130, 16, 14);
      ctx.fillStyle = '#fef08a'; ctx.fillRect(677, 102, 10, 10); ctx.strokeRect(677, 102, 10, 10);
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(64, 176); ctx.lineTo(74, 96); ctx.lineTo(138, 112); ctx.stroke();
    } else {
      // Park meadow bushes + distant Frauenkirche silhouette
      ctx.fillStyle = '#16a34a'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
      for (let bx = 26; bx < CW; bx += 78) {
        ctx.beginPath(); ctx.arc(bx, 176, 22 + (bx % 3) * 6, Math.PI, 0); ctx.fill(); ctx.stroke();
      }
    }
  }

  // Ground gradient field
  const gGrad = ctx.createLinearGradient(0, 175, 0, CH);
  gGrad.addColorStop(0, groundTop);
  gGrad.addColorStop(1, groundBot);
  ctx.fillStyle = gGrad;
  ctx.fillRect(0, 175, CW, CH - 175);

  // Horizon ink line + dynamic diagonal speed stripes
  ctx.beginPath();
  ctx.moveTo(0, 175);
  ctx.lineTo(CW, 175);
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = INK;
  ctx.stroke();

  if (b === 'water') {
    ctx.strokeStyle = 'rgba(255,255,255,0.52)';
    ctx.lineWidth = 2.8;
    for (let i = 0; i < 6; i++) {
      const wy = 194 + i * 18;
      const off = Math.sin(sec * 2 + i) * 14;
      ctx.beginPath();
      ctx.moveTo(30 + off + (i % 2) * 50, wy);
      ctx.lineTo(140 + off + (i % 2) * 50, wy);
      ctx.moveTo(430 - off, wy + 5);
      ctx.lineTo(550 - off, wy + 5);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.moveTo(0, 214);
    ctx.lineTo(CW, 196);
    ctx.lineTo(CW, 216);
    ctx.lineTo(0, 238);
    ctx.closePath();
    ctx.fill();
  }

  // Enemy platform (upper-right) & Player platform (lower-left) — slightly wider for Pop-Art standees
  drawBattlePlatform(ctx, ENEMY_POS.x, ENEMY_POS.y + 22, 138, 32, platTop, platSide, platRing);
  drawBattlePlatform(ctx, PLAYER_POS.x, PLAYER_POS.y + 24, 158, 36, platTop, platSide, platRing);
}

function drawBattlePlatform(ctx, cx, cy, rx, ry, topColor, sideColor, ringColor) {
  ctx.save();
  // Hard drop shadow
  ctx.beginPath();
  ctx.ellipse(cx + 4, cy + 12, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(9,13,22,0.34)';
  ctx.fill();

  // Extruded side rim
  ctx.beginPath();
  ctx.ellipse(cx, cy + 7, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = sideColor;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Top ellipse
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = topColor;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Inner ring accent
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.78, ry * 0.68, 0, 0, Math.PI * 2);
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = ringColor;
  ctx.stroke();
  ctx.restore();
}

// =========================================================================
// ARTICULATED POP-ART CHARACTER FIGHTER RENDERER + PORTRAIT BADGE
// =========================================================================

function drawArticulatedFighter(ctx, fighter, x, y, size, sec, imgCache) {
  const isPlayer = fighter.side === 'player';
  const isJackpot = Boolean(fighter.isJackpot);
  const phase = sec * 3.6 + (fighter.id ? fighter.id.charCodeAt(0) * 0.6 : 0);
  const bob = Math.sin(phase) * 2.8;
  const tilt = Math.sin(phase * 0.7) * 0.025 * (isPlayer ? 1 : -1) + (fighter.lunge || 0) * 0.14 * (isPlayer ? 1 : -1);

  const imgUrl = fighter.resolvedPortrait;
  const img = imgUrl ? imgCache.get(imgUrl) : null;
  if (img && img.complete && img.naturalWidth > 0) {
    const cardH = Math.round(size * 1.15);
    const cardW = Math.round(size * 1.04);
    const accent = isJackpot ? '#facc15' : isPlayer ? '#38bdf8' : '#ef4444';
    const accentBg = isJackpot ? '#422006' : isPlayer ? '#0c4a6e' : '#7f1d1d';

    ctx.save();
    ctx.translate(x, y + (isPlayer ? 22 : 16));

    // Ground contact shadow + pulsing aura
    if (isJackpot) {
      const pulse = 0.55 + 0.45 * Math.sin(sec * 6.5);
      ctx.beginPath();
      ctx.ellipse(0, 6, cardW * 0.58 + pulse * 6, 13 + pulse * 3, 0, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(250, 204, 21, ${0.28 + pulse * 0.2})`;
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(0, 4, cardW * 0.48, 9, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(9, 13, 22, 0.38)';
    ctx.fill();

    // Animated standee card frame
    ctx.translate(0, -cardH * 0.5 + bob);
    ctx.rotate(tilt);

    // Hard comic offset shadow
    drawRoundRect(ctx, -cardW * 0.5 + 4, -cardH * 0.5 + 4, cardW, cardH, 11);
    ctx.fillStyle = INK;
    ctx.fill();

    // Outer accent halo border
    drawRoundRect(ctx, -cardW * 0.5 - 2, -cardH * 0.5 - 2, cardW + 4, cardH + 4, 12);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.lineWidth = 3.0;
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Clip & draw crisp cover-fitted Pop-Art portrait (upper bias for faces!)
    ctx.save();
    drawRoundRect(ctx, -cardW * 0.5 + 2, -cardH * 0.5 + 2, cardW - 4, cardH - 4, 9);
    ctx.clip();
    ctx.fillStyle = accentBg;
    ctx.fillRect(-cardW * 0.5, -cardH * 0.5, cardW, cardH);

    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const innerW = cardW - 4;
    const innerH = cardH - 4;
    const scale = Math.max(innerW / iw, innerH / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = -dw * 0.5;
    const dy = -cardH * 0.5 + 2 - Math.max(0, (dh - innerH) * 0.14);
    ctx.drawImage(img, dx, dy, dw, dh);

    // Subtle bottom nameplate ribbon inside card
    const barH = 20;
    const grad = ctx.createLinearGradient(0, cardH * 0.5 - barH - 5, 0, cardH * 0.5);
    grad.addColorStop(0, 'rgba(9,13,22,0)');
    grad.addColorStop(0.5, 'rgba(9,13,22,0.82)');
    grad.addColorStop(1, 'rgba(9,13,22,0.96)');
    ctx.fillStyle = grad;
    ctx.fillRect(-cardW * 0.5, cardH * 0.5 - barH - 5, cardW, barH + 7);
    ctx.font = '800 10.5px "Space Grotesk", system-ui, sans-serif';
    ctx.fillStyle = isJackpot ? '#fde047' : '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const rawTag =
      fighter.id === 'prollo'
        ? 'Tobi'
        : fighter.id === 'mausi'
          ? 'Anni'
          : fighter.weaponName || fighter.shortName || fighter.name || '';
    const tag = rawTag.length > 16 ? rawTag.slice(0, 15) + '…' : rawTag;
    ctx.fillText(tag, 0, cardH * 0.5 - 10);
    ctx.restore();

    // Inner black comic ink stroke
    drawRoundRect(ctx, -cardW * 0.5 + 2, -cardH * 0.5 + 2, cardW - 4, cardH - 4, 9);
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Jackpot crown star chip
    if (isJackpot) {
      ctx.beginPath();
      ctx.arc(cardW * 0.44, -cardH * 0.44, 13, 0, Math.PI * 2);
      ctx.fillStyle = '#facc15';
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.font = '900 13px sans-serif';
      ctx.fillStyle = INK;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', cardW * 0.44, -cardH * 0.44 + 0.5);
    }

    ctx.restore();
    return;
  }

  const s = size / 84;
  const isFactionHuman = fighter.kind === 'faction_human';
  const archetype = isFactionHuman ? String(fighter.archetype || fighter.faction || 'guard').toLowerCase() : '';
  const armSwing = Math.sin(phase) * 0.16;

  const style = fighter.spriteStyle || {};
  const isAnni = !isFactionHuman && fighter.id === 'mausi';
  const isTobi = !isFactionHuman && fighter.id === 'prollo';

  let shirt = style.shirt || (isAnni ? '#111827' : isTobi ? '#2563eb' : '#f59e0b');
  let pants = style.pants || (isAnni ? '#3b6ea5' : isTobi ? '#0f172a' : '#1e293b');
  let skin = style.skin || '#f5cba7';
  let hair = style.hair || (isAnni ? '#7c2d12' : '#451a03');
  let shoeColor = isAnni ? '#f8fafc' : '#facc15';
  let stripeColor = isAnni ? '#cbd5e1' : isTobi ? '#38bdf8' : 'rgba(255,255,255,0.28)';

  if (isFactionHuman) {
    if (archetype === 'oma') {
      shirt = '#7e22ce'; pants = '#4c1d95'; skin = '#f5d0b5'; hair = '#cbd5e1'; shoeColor = '#334155'; stripeColor = '#d8b4fe';
    } else if (archetype === 'police') {
      shirt = '#1e3a8a'; pants = '#0f172a'; skin = '#f1c27d'; hair = '#334155'; shoeColor = '#090d16'; stripeColor = '#f8fafc';
    } else if (archetype === 'trump') {
      shirt = '#172554'; pants = '#0f172a'; skin = '#fb923c'; hair = '#fde047'; shoeColor = '#090d16'; stripeColor = '#dc2626';
    } else if (archetype === 'bloods') {
      shirt = '#dc2626'; pants = '#18181b'; skin = '#8d5524'; hair = '#0f172a'; shoeColor = '#b91c1c'; stripeColor = '#991b1b';
    } else if (archetype === 'afd') {
      shirt = '#0284c7'; pants = '#1e293b'; skin = '#f1c27d'; hair = '#64748b'; shoeColor = '#334155'; stripeColor = '#e0f2fe';
    } else if (archetype === 'skinhead') {
      shirt = '#4d5d2b'; pants = '#1c1917'; skin = '#eab676'; hair = ''; shoeColor = '#090d16'; stripeColor = '#365314';
    } else {
      // guard / bouncer
      shirt = '#1f2937'; pants = '#090d16'; skin = '#e5b887'; hair = '#1e293b'; shoeColor = '#090d16'; stripeColor = '#475569';
    }
  }

  const facing = isPlayer ? 1 : -1;

  ctx.save();
  ctx.translate(x, y);

  // Pulsing golden jackpot aura ring on ground
  if (isJackpot) {
    const pulse = 0.5 + 0.5 * Math.sin(sec * 6.5);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 26 * s, (34 + pulse * 8) * s, (11 + pulse * 3) * s, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(250, 204, 21, ${0.18 + pulse * 0.16})`;
    ctx.fill();
    ctx.lineWidth = (2.8 + pulse * 1.4) * s;
    ctx.strokeStyle = '#fde047';
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(0, 26 * s, (42 + pulse * 10) * s, (14 + pulse * 4) * s, 0, 0, Math.PI * 2);
    ctx.lineWidth = 1.8 * s;
    ctx.strokeStyle = `rgba(245, 158, 11, ${0.65 - pulse * 0.3})`;
    ctx.stroke();
    ctx.restore();
  }

  // Ground shadow
  ctx.beginPath();
  ctx.ellipse(0, 26 * s, (isAnni ? 22 : 26) * s, 8 * s, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(9,13,22,0.32)';
  ctx.fill();

  ctx.translate(0, bob);
  ctx.scale(facing * s, s);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (isAnni) {
    // Slightly taller & slimmer silhouette in her default streetwear look:
    // Black V-neck sports bra + silver chain + medium-blue cargo denim mini skirt + pink snapback cap
    ctx.translate(0, -4);

    // Back leg (slim bare leg + black ankle sock + white sneaker)
    ctx.save();
    ctx.translate(-6, 8);
    ctx.rotate(-0.1 - armSwing * 0.4);
    drawRoundRect(ctx, -4, 0, 8, 22, 4);
    ctx.fillStyle = skin; ctx.fill(); ctx.lineWidth = 2.3; ctx.strokeStyle = INK; ctx.stroke();
    drawRoundRect(ctx, -4.2, 16, 8.4, 6.5, 2.5);
    ctx.fillStyle = '#111827'; ctx.fill(); ctx.stroke();
    drawRoundRect(ctx, -5, 20.5, 13.5, 6, 3);
    ctx.fillStyle = '#f8fafc'; ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#111827'; ctx.fillRect(-1, 22.8, 6.5, 1.8);
    ctx.restore();

    // Front leg (slim bare leg + black ankle sock + white sneaker)
    ctx.save();
    ctx.translate(6, 8);
    ctx.rotate(0.12 + armSwing * 0.4);
    drawRoundRect(ctx, -4, 0, 8, 22, 4);
    ctx.fillStyle = skin; ctx.fill(); ctx.lineWidth = 2.3; ctx.strokeStyle = INK; ctx.stroke();
    drawRoundRect(ctx, -4.2, 16, 8.4, 6.5, 2.5);
    ctx.fillStyle = '#111827'; ctx.fill(); ctx.stroke();
    drawRoundRect(ctx, -4.5, 20.5, 14, 6, 3);
    ctx.fillStyle = '#f8fafc'; ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#111827'; ctx.fillRect(-0.5, 22.8, 7, 1.8);
    ctx.restore();

    // Medium-blue cargo denim mini skirt with side pockets
    ctx.beginPath();
    ctx.moveTo(-11.5, -2.5);
    ctx.lineTo(11.5, -2.5);
    ctx.lineTo(14.5, 13.5);
    ctx.lineTo(-14.5, 13.5);
    ctx.closePath();
    ctx.fillStyle = '#3b6ea5'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
    // Waistband seam & button
    ctx.fillStyle = '#2b5482';
    ctx.fillRect(-11.5, -2.5, 23, 3.8);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.strokeRect(-11.5, -2.5, 23, 3.8);
    ctx.beginPath(); ctx.arc(2.5, -0.6, 1.3, 0, Math.PI * 2); ctx.fillStyle = '#cbd5e1'; ctx.fill();
    // Side cargo pockets with flap
    for (const [px, pw] of [[-12.5, 6.5], [6, 6.5]]) {
      drawRoundRect(ctx, px, 4, pw, 7.2, 1.5);
      ctx.fillStyle = '#2b5482'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
      ctx.fillStyle = '#3b6ea5'; ctx.fillRect(px, 4, pw, 2.2);
      ctx.strokeRect(px, 4, pw, 2.2);
    }

    // Slim bare midriff & shoulders base
    drawRoundRect(ctx, -10.5, -29, 21, 27, 7);
    ctx.fillStyle = skin; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();

    // Black V-neck sports bra
    ctx.beginPath();
    ctx.moveTo(-10.5, -28.5);
    ctx.lineTo(-4.8, -28.5);
    ctx.lineTo(0.8, -19.5);
    ctx.lineTo(6.2, -28.5);
    ctx.lineTo(10.5, -28.5);
    ctx.lineTo(10.5, -13);
    ctx.lineTo(-10.5, -13);
    ctx.closePath();
    ctx.fillStyle = '#111827'; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
    // Fine silver band accent & necklace chain
    ctx.fillStyle = '#cbd5e1'; ctx.fillRect(-10, -14.2, 20, 1.8);
    ctx.beginPath();
    ctx.moveTo(-4.5, -29);
    ctx.quadraticCurveTo(0.8, -21.5, 6.2, -29);
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1.5; ctx.stroke();

    // Slim back arm
    ctx.save();
    ctx.translate(-11.5, -25.5);
    ctx.rotate(0.42 + armSwing);
    drawRoundRect(ctx, -3.6, 0, 7.2, 22, 3.6);
    ctx.fillStyle = skin; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 22.2, 4.4, 0, Math.PI * 2);
    ctx.fillStyle = skin; ctx.fill(); ctx.stroke();
    ctx.restore();

    // Head (slightly higher for taller proportions)
    ctx.beginPath();
    ctx.arc(0, -45.5, 14.5, 0, Math.PI * 2);
    ctx.fillStyle = skin; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();

    // Brown hair & ponytail tucked under snapback
    ctx.beginPath();
    ctx.ellipse(-14.5, -41, 5.2, 13.5, 0.34, 0, Math.PI * 2);
    ctx.fillStyle = hair; ctx.fill(); ctx.lineWidth = 2.3; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -47, 14.8, Math.PI * 0.92, Math.PI * 2.02);
    ctx.quadraticCurveTo(8, -50, -14, -44);
    ctx.closePath();
    ctx.fillStyle = hair; ctx.fill(); ctx.stroke();

    // Pink snapback cap (crown, button, upturned flat brim)
    ctx.beginPath();
    ctx.arc(0, -49.5, 15.2, Math.PI * 0.96, Math.PI * 2.04);
    ctx.closePath();
    ctx.fillStyle = '#ec4899'; ctx.fill(); ctx.lineWidth = 2.3; ctx.strokeStyle = INK; ctx.stroke();
    drawRoundRect(ctx, -15.5, -51.2, 31, 4.8, 2);
    ctx.fillStyle = '#db2777'; ctx.fill(); ctx.lineWidth = 1.9; ctx.strokeStyle = INK; ctx.stroke();
    // Flat snapback visor pointing forward
    drawRoundRect(ctx, 4.5, -51.8, 17, 4.5, 2);
    ctx.fillStyle = '#f472b6'; ctx.fill(); ctx.lineWidth = 2.0; ctx.strokeStyle = INK; ctx.stroke();
    // Snapback top button
    ctx.beginPath(); ctx.arc(0, -64.5, 2.1, 0, Math.PI * 2);
    ctx.fillStyle = '#f472b6'; ctx.fill(); ctx.stroke();

    // Expressive eyes & confident grin
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(5.5, -44.2, 2.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(10.8, -44.2, 1.9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.arc(7.5, -39, 3.6, 0.1, Math.PI * 0.85);
    ctx.lineWidth = 1.9; ctx.strokeStyle = INK; ctx.stroke();

    // Slim front arm + sleek chrome pole prop
    ctx.save();
    ctx.translate(10.8, -24.5);
    ctx.rotate(-0.46 - armSwing);
    drawRoundRect(ctx, -3.6, 0, 7.2, 22, 3.6);
    ctx.fillStyle = skin; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 22.2, 4.4, 0, Math.PI * 2);
    ctx.fillStyle = skin; ctx.fill(); ctx.stroke();
    ctx.save();
    ctx.translate(2, 20);
    ctx.rotate(-0.88);
    drawRoundRect(ctx, -2.2, -26, 4.4, 46, 2);
    ctx.fillStyle = '#e2e8f0'; ctx.fill(); ctx.lineWidth = 1.9; ctx.strokeStyle = INK; ctx.stroke();
    ctx.restore();
    ctx.restore();
  } else {

  // Back leg
  ctx.save();
  ctx.translate(-8, 6);
  ctx.rotate(-0.12 - armSwing * 0.4);
  drawRoundRect(ctx, -6, 0, 12, 22, 5);
  ctx.fillStyle = pants; ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
  drawRoundRect(ctx, -7, 19, 16, 7, 3);
  ctx.fillStyle = isFactionHuman && archetype === 'skinhead' ? '#1c1917' : '#f8fafc'; ctx.fill(); ctx.stroke();
  ctx.restore();

  // Front leg
  ctx.save();
  ctx.translate(8, 6);
  ctx.rotate(0.14 + armSwing * 0.4);
  drawRoundRect(ctx, -6, 0, 12, 22, 5);
  ctx.fillStyle = pants; ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
  drawRoundRect(ctx, -6, 19, 17, 7, 3);
  ctx.fillStyle = shoeColor; ctx.fill(); ctx.stroke();
  ctx.restore();

  // Torso jacket/shirt
  drawRoundRect(ctx, -16, -24, 32, 34, 9);
  ctx.fillStyle = shirt; ctx.fill(); ctx.lineWidth = 2.8; ctx.strokeStyle = INK; ctx.stroke();

  if (isFactionHuman && archetype === 'trump') {
    // Crisp white dress shirt V + iconic long red tie
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.moveTo(-6, -23); ctx.lineTo(6, -23); ctx.lineTo(0, -4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-2.5, -22); ctx.lineTo(2.5, -22); ctx.lineTo(4.5, 11); ctx.lineTo(0, 17); ctx.lineTo(-4.5, 11);
    ctx.closePath(); ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
  } else if (isFactionHuman && archetype === 'police') {
    // Tactical vest plate + white stripe badge
    drawRoundRect(ctx, -12, -20, 24, 24, 4);
    ctx.fillStyle = '#0f172a'; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-11, -9, 22, 5);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(3, -16, 6, 5);
  } else if (isFactionHuman && archetype === 'oma') {
    // Purple cardigan button placket & collar
    ctx.fillStyle = '#f3e8ff';
    ctx.beginPath(); ctx.moveTo(-7, -23); ctx.lineTo(7, -23); ctx.lineTo(2, -8); ctx.lineTo(-2, -8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#facc15';
    for (const by of [-4, 2]) {
      ctx.beginPath(); ctx.arc(0, by, 1.8, 0, Math.PI * 2); ctx.fill();
    }
  } else if (isFactionHuman && archetype === 'bloods') {
    // Crimson hoodie front pocket & drawstrings
    drawRoundRect(ctx, -10, -2, 20, 10, 3);
    ctx.fillStyle = '#b91c1c'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.strokeStyle = '#fef2f2'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-3, -22); ctx.lineTo(-3, -11); ctx.moveTo(3, -22); ctx.lineTo(3, -11); ctx.stroke();
  } else if (isFactionHuman && archetype === 'afd') {
    // Blue vest lapel stripe
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(-3, -22, 6, 29);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.strokeRect(-3, -22, 6, 29);
  } else {
    // Standard stripe accent
    ctx.fillStyle = stripeColor;
    ctx.fillRect(-4, -22, 8, 30);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.strokeRect(-4, -22, 8, 30);
  }

  // Back arm
  ctx.save();
  ctx.translate(-14, -18);
  ctx.rotate(0.4 + armSwing);
  drawRoundRect(ctx, -5, 0, 10, 22, 5);
  ctx.fillStyle = shirt; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 22, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = skin; ctx.fill(); ctx.stroke();
  ctx.restore();

  // Head
  ctx.beginPath();
  ctx.arc(0, -39, 16, 0, Math.PI * 2);
  ctx.fillStyle = skin; ctx.fill(); ctx.lineWidth = 2.8; ctx.strokeStyle = INK; ctx.stroke();

  // Hair / headwear
  if (isFactionHuman && archetype === 'oma') {
    // Silver curly hair + bun on back
    ctx.fillStyle = '#cbd5e1'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(-16, -45, 8.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -43, 16, Math.PI * 0.9, Math.PI * 2.05); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (isFactionHuman && archetype === 'police') {
    // Visored tactical helmet + white stripe
    ctx.fillStyle = '#1e3a8a'; ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(0, -43, 17.5, Math.PI * 0.95, Math.PI * 2.08); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f8fafc'; ctx.fillRect(-14, -46, 28, 3.5);
    // Dark visor shield
    drawRoundRect(ctx, 2, -45, 16, 9, 2);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.72)'; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
  } else if (isFactionHuman && archetype === 'trump') {
    // Swept golden quiff hair
    ctx.fillStyle = '#fde047'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-16, -40);
    ctx.quadraticCurveTo(-18, -59, 6, -58);
    ctx.quadraticCurveTo(22, -56, 17, -43);
    ctx.quadraticCurveTo(6, -48, -16, -40);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (isFactionHuman && archetype === 'bloods') {
    // Red bandana headband + trailing knot
    ctx.fillStyle = '#dc2626'; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    ctx.fillRect(-16, -49, 32, 7.5);
    ctx.strokeRect(-16, -49, 32, 7.5);
    ctx.beginPath(); ctx.moveTo(-16, -46); ctx.lineTo(-24, -41); ctx.lineTo(-21, -35); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (isFactionHuman && archetype === 'skinhead') {
    // Smooth bald dome with specular shine
    ctx.fillStyle = 'rgba(255,255,255,0.48)';
    ctx.beginPath(); ctx.ellipse(-4, -49, 5.5, 2.8, -0.35, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(0, -42, 16.5, Math.PI * 0.92, Math.PI * 2.08);
    ctx.quadraticCurveTo(8, -46, 0, -47);
    ctx.quadraticCurveTo(-8, -46, -16, -39);
    ctx.closePath();
    ctx.fillStyle = hair; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
    if (style.accessory === 'cap' || style.accessory === 'cena_cap') {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-15, -52, 31, 8);
      ctx.strokeRect(-15, -52, 31, 8);
      ctx.fillRect(4, -47, 16, 4);
      ctx.strokeRect(4, -47, 16, 4);
    }
  }

  // Expressive eyes & grin
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(6, -39, 2.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(12, -39, 2.1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.arc(8, -33, 4, 0.1, Math.PI * 0.85);
  ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();

  if (isFactionHuman && archetype === 'oma') {
    // Round spectacles
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.fillStyle = 'rgba(224,242,254,0.45)';
    ctx.beginPath(); ctx.arc(6, -39, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(12.5, -39, 3.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (
    style.accessory === 'shades' ||
    style.accessory === 'terminator_eye' ||
    (isFactionHuman && (archetype === 'bloods' || archetype === 'guard'))
  ) {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(2, -43, 14, 6);
    if (style.accessory === 'terminator_eye') {
      ctx.beginPath(); ctx.arc(11, -40, 2, 0, Math.PI * 2);
      ctx.fillStyle = '#ef4444'; ctx.fill();
    }
  }

  // Pulsing golden crown above head for Jackpot enemies
  if (isJackpot) {
    const crownBob = Math.sin(sec * 7) * 2.2;
    ctx.save();
    ctx.translate(0, -61 + crownBob);
    ctx.beginPath();
    ctx.moveTo(-11, 4); ctx.lineTo(-13, -7); ctx.lineTo(-5, -1);
    ctx.lineTo(0, -11); ctx.lineTo(5, -1); ctx.lineTo(13, -7); ctx.lineTo(11, 4);
    ctx.closePath();
    ctx.fillStyle = '#facc15'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.restore();
  }

  // Front arm + thematic prop
  ctx.save();
  ctx.translate(13, -17);
  ctx.rotate(-0.45 - armSwing);
  drawRoundRect(ctx, -5, 0, 10, 22, 5);
  ctx.fillStyle = shirt; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 22, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = skin; ctx.fill(); ctx.stroke();

  if (isTobi) {
    // Compact iron dumbbell prop
    ctx.save();
    ctx.translate(2, 21);
    ctx.rotate(0.4);
    ctx.fillStyle = '#334155';
    ctx.fillRect(-10, -2, 20, 4);
    ctx.fillRect(-13, -7, 6, 14);
    ctx.fillRect(7, -7, 6, 14);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.strokeRect(-13, -7, 6, 14);
    ctx.strokeRect(7, -7, 6, 14);
    ctx.restore();
  } else if (isFactionHuman) {
    ctx.save();
    ctx.translate(2, 19);
    if (archetype === 'oma' && isJackpot) {
      // Multi-barrel minigun prop for Jackpot Oma
      ctx.rotate(0.35);
      drawRoundRect(ctx, -4, -6, 16, 12, 3);
      ctx.fillStyle = '#334155'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
      for (const by of [-4, 0, 4]) {
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(11, by - 1.5, 18, 3);
        ctx.strokeRect(11, by - 1.5, 18, 3);
      }
      ctx.fillStyle = '#facc15';
      ctx.fillRect(21, -5, 4, 10);
    } else if (archetype === 'oma') {
      // Heavy leather handbag
      ctx.rotate(0.2);
      ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 2, 5, Math.PI, 0); ctx.stroke();
      drawRoundRect(ctx, -9, 2, 18, 15, 4);
      ctx.fillStyle = '#7c2d12'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#facc15'; ctx.fillRect(-2, 7, 4, 3);
    } else if (archetype === 'police') {
      // Tactical taser / shield badge
      ctx.rotate(0.35);
      drawRoundRect(ctx, -3, -5, 16, 9, 2);
      ctx.fillStyle = '#facc15'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
      ctx.fillStyle = '#0f172a'; ctx.fillRect(10, -4, 5, 7);
    } else if (archetype === 'trump') {
      // Golden blaster / golf club
      ctx.rotate(0.3);
      drawRoundRect(ctx, -3, -4, 22, 8, 2);
      ctx.fillStyle = '#facc15'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
      ctx.fillStyle = '#fef08a'; ctx.fillRect(15, -3, 5, 6);
    } else if (archetype === 'afd') {
      // White megaphone prop
      ctx.rotate(0.28);
      ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-2, -3); ctx.lineTo(17, -10); ctx.lineTo(17, 10); ctx.lineTo(-2, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#0284c7'; ctx.fillRect(-2, -3, 5, 6);
    } else if (archetype === 'skinhead') {
      // Wooden club
      ctx.rotate(-0.45);
      drawRoundRect(ctx, -3, -24, 6, 30, 3);
      ctx.fillStyle = '#78350f'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    } else if (archetype === 'bloods' || archetype === 'guard') {
      // Compact blaster / bat prop
      ctx.rotate(0.32);
      drawRoundRect(ctx, -3, -4, 18, 8, 2);
      ctx.fillStyle = archetype === 'bloods' ? '#991b1b' : '#334155';
      ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
  }

  ctx.restore();
}

// =========================================================================
// AUTHENTIC GBA STATUS HUD PANELS
// =========================================================================

function drawEnemyHudPanel(ctx, enemy, mode, catchPctPoke, teamRemain, teamTotal) {
  const x = 20;
  const y = 16;
  const w = 304;
  const h = mode === 'wild' ? 92 : 84;

  ctx.save();
  // Hard Pop-Art shadow
  drawRoundRect(ctx, x + 4, y + 4, w, h, 11);
  ctx.fillStyle = INK;
  ctx.fill();

  // Cream GBA plate
  drawRoundRect(ctx, x, y, w, h, 11);
  ctx.fillStyle = enemy.isJackpot ? '#fef9c3' : '#fefce8';
  ctx.fill();
  ctx.lineWidth = enemy.isJackpot ? 3.5 : 3;
  ctx.strokeStyle = enemy.isJackpot ? '#d97706' : INK;
  ctx.stroke();

  // Corner slash accent
  drawRoundRect(ctx, x + 6, y + 6, 8, h - 12, 4);
  ctx.fillStyle = enemy.isJackpot ? '#facc15' : getTypeColor(enemy.type);
  ctx.fill();

  // Name & Lv
  ctx.fillStyle = INK;
  ctx.font = '900 16px "Space Grotesk", system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText(enemy.shortName || enemy.name, x + 22, y + 10);

  ctx.font = '900 13px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`Lv.${enemy.level}`, x + w - 12, y + 12);

  // Type badge + Status chip
  let chipX = x + 22;
  const chipY = y + 32;
  const tColor = getTypeColor(enemy.type);
  const tText = String(enemy.type || 'Normal');
  ctx.font = '900 10px "JetBrains Mono", monospace';
  const tw = ctx.measureText(tText).width + 12;
  drawRoundRect(ctx, chipX, chipY, tw, 17, 5);
  ctx.fillStyle = tColor;
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(tText, chipX + 6, chipY + 8.5);
  chipX += tw + 6;

  if (enemy.isJackpot) {
    const jpText = 'JACKPOT';
    const jw = ctx.measureText(jpText).width + 10;
    drawRoundRect(ctx, chipX, chipY, jw, 17, 5);
    ctx.fillStyle = '#facc15';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.fillText(jpText, chipX + 5, chipY + 8.5);
    chipX += jw + 6;
  }

  const st = getStatusInfo(enemy.status);
  if (st) {
    const sw = ctx.measureText(st.label).width + 12;
    drawRoundRect(ctx, chipX, chipY, sw, 17, 5);
    ctx.fillStyle = st.color;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = st.textColor || '#fff';
    ctx.fillText(st.label, chipX + 6, chipY + 8.5);
    chipX += sw + 6;
  }

  // Remaining team orbs in trainer mode
  if (mode !== 'wild' && teamTotal > 1) {
    for (let i = 0; i < teamTotal; i++) {
      const ox = x + w - 16 - (teamTotal - 1 - i) * 14;
      const oy = chipY + 8;
      ctx.beginPath();
      ctx.arc(ox, oy, 5, 0, Math.PI * 2);
      ctx.fillStyle = i < teamRemain ? '#ef4444' : '#cbd5e1';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
  }

  // KP bar
  const barX = x + 48;
  const barY = y + 54;
  const barW = w - 62;
  const barH = 12;
  ctx.fillStyle = INK;
  ctx.font = '900 11px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('KP', x + 22, barY + barH / 2);

  drawRoundRect(ctx, barX, barY, barW, barH, 6);
  ctx.fillStyle = '#1e293b';
  ctx.fill();
  const ratio = clamp(enemy.displayHp / Math.max(1, enemy.maxHp), 0, 1);
  if (ratio > 0) {
    drawRoundRect(ctx, barX + 1.5, barY + 1.5, Math.max(4, (barW - 3) * ratio), barH - 3, 5);
    ctx.fillStyle = kpColor(ratio);
    ctx.fill();
  }
  drawRoundRect(ctx, barX, barY, barW, barH, 6);
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();

  if (mode === 'wild') {
    // Bold catch chance pill
    const pillText = `🎯 Fangchance: ${catchPctPoke} %`;
    ctx.font = '900 11px "JetBrains Mono", monospace';
    const pw = ctx.measureText(pillText).width + 16;
    const py = y + 70;
    drawRoundRect(ctx, x + 22, py, pw, 17, 9);
    ctx.fillStyle = catchPctPoke >= 60 ? '#bbf7d0' : catchPctPoke >= 35 ? '#fef08a' : '#fecaca';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(pillText, x + 30, py + 8.5);
  }

  ctx.restore();
}

function drawPlayerHudPanel(ctx, fighter) {
  const x = 458;
  const y = 186;
  const w = 302;
  const h = 98;

  ctx.save();
  drawRoundRect(ctx, x + 4, y + 4, w, h, 11);
  ctx.fillStyle = INK;
  ctx.fill();

  drawRoundRect(ctx, x, y, w, h, 11);
  ctx.fillStyle = '#fefce8';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Accent bar
  drawRoundRect(ctx, x + 6, y + 6, 8, h - 12, 4);
  ctx.fillStyle = fighter.kind === 'player' ? '#ec4899' : fighter.kind === 'gang' ? '#f97316' : getTypeColor(fighter.type);
  ctx.fill();

  // Name & Lv
  ctx.fillStyle = INK;
  ctx.font = '900 16px "Space Grotesk", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(fighter.shortName || fighter.name, x + 22, y + 9);

  ctx.font = '900 13px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`Lv.${fighter.level}`, x + w - 12, y + 11);

  // Role chip + Status chip
  let cx = x + 22;
  const cy = y + 31;
  ctx.font = '900 9.5px "JetBrains Mono", monospace';
  const rText = fighter.roleLabel || 'POKÉ';
  const rw = ctx.measureText(rText).width + 10;
  drawRoundRect(ctx, cx, cy, rw, 16, 4);
  ctx.fillStyle = fighter.kind === 'player' ? '#fde047' : fighter.kind === 'gang' ? '#fca5a5' : '#7dd3fc';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(rText, cx + 5, cy + 8);
  cx += rw + 6;

  const st = getStatusInfo(fighter.status);
  if (st) {
    const sw = ctx.measureText(st.label).width + 10;
    drawRoundRect(ctx, cx, cy, sw, 16, 4);
    ctx.fillStyle = st.color;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = st.textColor || '#fff';
    ctx.fillText(st.label, cx + 5, cy + 8);
    cx += sw + 6;
  }

  if (fighter.shield > 0) {
    const shText = 'SCHILD';
    const shw = ctx.measureText(shText).width + 10;
    drawRoundRect(ctx, cx, cy, shw, 16, 4);
    ctx.fillStyle = '#bae6fd';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.fillText(shText, cx + 5, cy + 8);
  }

  // KP bar
  const barX = x + 48;
  const barY = y + 52;
  const barW = w - 62;
  const barH = 12;
  ctx.fillStyle = INK;
  ctx.font = '900 11px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('KP', x + 22, barY + barH / 2);

  drawRoundRect(ctx, barX, barY, barW, barH, 6);
  ctx.fillStyle = '#1e293b';
  ctx.fill();
  const ratio = clamp(fighter.displayHp / Math.max(1, fighter.maxHp), 0, 1);
  if (ratio > 0) {
    drawRoundRect(ctx, barX + 1.5, barY + 1.5, Math.max(4, (barW - 3) * ratio), barH - 3, 5);
    ctx.fillStyle = kpColor(ratio);
    ctx.fill();
  }
  drawRoundRect(ctx, barX, barY, barW, barH, 6);
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Numeric KP readout
  ctx.fillStyle = INK;
  ctx.font = '900 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillText(`KP: ${Math.max(0, Math.round(fighter.hp))} / ${fighter.maxHp}`, x + w - 14, y + 67);

  // XP bar
  const xpRatio = fighter.nextXp > 0 ? clamp(fighter.xp / fighter.nextXp, 0, 1) : 0;
  ctx.textAlign = 'left';
  ctx.font = '900 9.5px "JetBrains Mono", monospace';
  ctx.fillStyle = '#1d4ed8';
  ctx.fillText('EP', x + 22, y + 83);
  drawRoundRect(ctx, x + 44, y + 84, w - 58, 7, 3.5);
  ctx.fillStyle = '#cbd5e1';
  ctx.fill();
  if (xpRatio > 0) {
    drawRoundRect(ctx, x + 45, y + 85, Math.max(4, (w - 60) * xpRatio), 5, 3);
    ctx.fillStyle = '#3b82f6';
    ctx.fill();
  }
  drawRoundRect(ctx, x + 44, y + 84, w - 58, 7, 3.5);
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = INK;
  ctx.stroke();

  ctx.restore();
}

// =========================================================================
// POKÉBALL DRAWING HELPER
// =========================================================================

function drawPokeballGlyph(ctx, x, y, r, isSuper, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI, 0);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = isSuper ? '#2563eb' : '#ef4444';
  ctx.fillRect(-r, -r, r * 2, r);
  if (isSuper) {
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(-r * 0.72, -r * 0.2); ctx.lineTo(-r * 0.28, -r * 0.9);
    ctx.lineTo(-r * 0.12, -r * 0.76); ctx.lineTo(-r * 0.54, -r * 0.12);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(r * 0.72, -r * 0.2); ctx.lineTo(r * 0.28, -r * 0.9);
    ctx.lineTo(r * 0.12, -r * 0.76); ctx.lineTo(r * 0.54, -r * 0.12);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  ctx.beginPath();
  ctx.ellipse(-r * 0.28, -r * 0.42, r * 0.26, r * 0.13, -0.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-r, 0); ctx.lineTo(r, 0);
  ctx.lineWidth = Math.max(2, r * 0.2);
  ctx.strokeStyle = INK; ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(2, r * 0.15);
  ctx.strokeStyle = INK; ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.lineWidth = Math.max(1.5, r * 0.12);
  ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
}

// =========================================================================
// 20 DEDICATED MULTI-FRAME CANVAS2D ANIMATIONS (ZERO COMIC WORDS!)
// =========================================================================

function drawStarBurst(ctx, x, y, count, radius, color, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const ox = Math.cos(a) * radius;
    const oy = Math.sin(a) * radius;
    ctx.beginPath();
    ctx.arc(ox, oy, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  ctx.restore();
}

function drawActiveAnimation(ctx, anim, p, src, dst, sec) {
  const key = anim.key || 'default';
  const dir = dst.x >= src.x ? 1 : -1;
  ctx.save();

  switch (key) {
    case 'pole_spear': {
      // Chrome pole sweep + speed streaks + thrust shockwave ring
      const t = easeOutCubic(Math.min(1, p * 1.4));
      const sx = lerp(src.x + dir * 20, dst.x - dir * 18, t);
      const sy = lerp(src.y - 10, dst.y - 6, t);
      const ang = Math.atan2(dst.y - src.y, dst.x - src.x);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(ang);
      for (let i = -2; i <= 2; i++) {
        ctx.strokeStyle = `rgba(255,255,255,${(1 - p) * 0.7})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-75, i * 10);
        ctx.lineTo(-10, i * 10);
        ctx.stroke();
      }
      drawRoundRect(ctx, -60, -5, 110, 10, 4);
      ctx.fillStyle = '#e2e8f0'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(-50, -3, 90, 3);
      ctx.restore();
      if (p > 0.45) {
        const rp = (p - 0.45) / 0.55;
        ctx.beginPath();
        ctx.arc(dst.x, dst.y - 10, 14 + rp * 54, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(56,189,248,${1 - rp})`;
        ctx.lineWidth = 6 * (1 - rp) + 1;
        ctx.stroke();
        drawStarBurst(ctx, dst.x, dst.y - 10, 6, 12 + rp * 44, '#e0f2fe', rp * 2);
      }
      break;
    }

    case 'hyperfocus': {
      // Expanding indigo-gold iris rings + rising star motes around attacker
      for (let i = 0; i < 3; i++) {
        const lp = clamp((p - i * 0.16) / 0.7, 0, 1);
        if (lp <= 0) continue;
        ctx.beginPath();
        ctx.ellipse(src.x, src.y - 12, 20 + lp * 78, 12 + lp * 44, 0, 0, Math.PI * 2);
        ctx.strokeStyle = i % 2 === 0 ? `rgba(99,102,241,${1 - lp})` : `rgba(250,204,21,${1 - lp})`;
        ctx.lineWidth = 4.5 * (1 - lp) + 1;
        ctx.stroke();
      }
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + sec * 3;
        const mx = src.x + Math.cos(a) * 42;
        const my = src.y + 20 - p * 92 - (i % 3) * 14;
        ctx.beginPath();
        ctx.arc(mx, my, 4 * (1 - p * 0.6), 0, Math.PI * 2);
        ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#818cf8';
        ctx.fill();
        ctx.lineWidth = 1.4; ctx.strokeStyle = INK; ctx.stroke();
      }
      if (p > 0.35) {
        const tp = (p - 0.35) / 0.65;
        ctx.beginPath();
        ctx.arc(dst.x, dst.y - 12, 46 * (1 - tp) + 8, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(250,204,21,${1 - tp * 0.8})`;
        ctx.lineWidth = 3.5;
        ctx.stroke();
      }
      break;
    }

    case 'roundhouse_kick': {
      // 270-degree neon-pink/gold crescent kick slash + hit sparks
      const cx = dst.x - dir * 10;
      const cy = dst.y - 10;
      const sp = easeOutCubic(p);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-Math.PI * 0.8 + sp * Math.PI * 1.4);
      ctx.beginPath();
      ctx.arc(0, 0, 56, -Math.PI * 0.75, Math.PI * 0.75);
      ctx.strokeStyle = `rgba(236,72,153,${1 - p * 0.85})`;
      ctx.lineWidth = 14 * (1 - p * 0.5);
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 44, -Math.PI * 0.6, Math.PI * 0.6);
      ctx.strokeStyle = `rgba(250,204,21,${1 - p * 0.8})`;
      ctx.lineWidth = 7 * (1 - p * 0.5);
      ctx.stroke();
      ctx.restore();
      drawStarBurst(ctx, dst.x, dst.y - 10, 8, 8 + p * 54, '#f472b6', p * 3);
      break;
    }

    case 'frisbee_throw': {
      // Spinning neon disc flying along curved Bezier arc + hit burst
      const t = easeInOutQuad(Math.min(1, p * 1.2));
      const mx = (src.x + dst.x) * 0.5;
      const my = Math.min(src.y, dst.y) - 95;
      const fx = (1 - t) * (1 - t) * src.x + 2 * (1 - t) * t * mx + t * t * dst.x;
      const fy = (1 - t) * (1 - t) * (src.y - 12) + 2 * (1 - t) * t * my + t * t * (dst.y - 12);
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(sec * 22);
      ctx.beginPath();
      ctx.ellipse(0, 0, 22, 9, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#22d3ee'; ctx.fill(); ctx.lineWidth = 2.8; ctx.strokeStyle = INK; ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 4.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#facc15'; ctx.fill();
      ctx.restore();
      if (p > 0.68) {
        const rp = (p - 0.68) / 0.32;
        ctx.beginPath();
        ctx.arc(dst.x, dst.y - 12, 12 + rp * 48, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(34,211,238,${1 - rp})`;
        ctx.lineWidth = 6 * (1 - rp) + 1;
        ctx.stroke();
      }
      break;
    }

    case 'dumbbell_hurl': {
      // Rotating dark-iron "20" dumbbell parabolic throw + dust impact ring
      const t = Math.min(1, p * 1.22);
      const dx = lerp(src.x, dst.x, t);
      const dy = lerp(src.y - 18, dst.y - 8, t) - Math.sin(t * Math.PI) * 115;
      if (t < 1) {
        ctx.save();
        ctx.translate(dx, dy);
        ctx.rotate(t * Math.PI * 4.5);
        ctx.fillStyle = '#475569';
        ctx.fillRect(-16, -4, 32, 8);
        drawRoundRect(ctx, -22, -14, 12, 28, 3);
        ctx.fillStyle = '#1e293b'; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
        drawRoundRect(ctx, 10, -14, 12, 28, 3);
        ctx.fillStyle = '#1e293b'; ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.font = '900 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('20', -16, 0);
        ctx.fillText('20', 16, 0);
        ctx.restore();
      }
      if (p > 0.65) {
        const rp = (p - 0.65) / 0.35;
        ctx.beginPath();
        ctx.ellipse(dst.x, dst.y + 12, 18 + rp * 64, 8 + rp * 20, 0, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(217,119,6,${1 - rp})`;
        ctx.lineWidth = 7 * (1 - rp) + 1;
        ctx.stroke();
        drawStarBurst(ctx, dst.x, dst.y - 6, 7, 10 + rp * 44, '#fde68a', rp);
      }
      break;
    }

    case 'headlock': {
      // Twin grapple clamp rings + sweat droplets
      const cl = easeInOutQuad(Math.min(1, p * 1.6));
      const gap = lerp(64, 18, cl);
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(dst.x - gap * 0.6, dst.y - 10, 26, Math.PI * 0.55, Math.PI * 1.45);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(dst.x + gap * 0.6, dst.y - 10, 26, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI * 0.8 + i * 0.55;
        const dr = 14 + p * 44;
        ctx.beginPath();
        ctx.ellipse(dst.x + Math.cos(a) * dr, dst.y - 18 + Math.sin(a) * dr * 0.7, 3.5, 5.5, a, 0, Math.PI * 2);
        ctx.fillStyle = '#38bdf8';
        ctx.fill();
        ctx.lineWidth = 1.4; ctx.strokeStyle = INK; ctx.stroke();
      }
      break;
    }

    case 'intimidate': {
      // Expanding amber-crimson menacing aura arcs
      for (let i = 0; i < 4; i++) {
        const lp = clamp((p - i * 0.12) / 0.68, 0, 1);
        if (lp <= 0) continue;
        ctx.beginPath();
        ctx.arc(src.x + dir * (20 + lp * 180), lerp(src.y, dst.y, lp * 0.6) - 10, 22 + lp * 44, -Math.PI * 0.45, Math.PI * 0.45, dir < 0);
        ctx.strokeStyle = i % 2 === 0 ? `rgba(220,38,38,${1 - lp})` : `rgba(245,158,11,${1 - lp})`;
        ctx.lineWidth = 6 * (1 - lp) + 1.5;
        ctx.stroke();
      }
      drawStarBurst(ctx, dst.x, dst.y - 18, 6, 14 + p * 28, '#ef4444', -p * 2);
      break;
    }

    case 'freekick': {
      // Spinning black-white soccer ball with fiery curved trail + net ripple burst
      const t = easeInOutQuad(Math.min(1, p * 1.18));
      const mx = (src.x + dst.x) * 0.5;
      const my = Math.min(src.y, dst.y) - 82;
      for (let i = 1; i <= 5; i++) {
        const tt = Math.max(0, t - i * 0.06);
        const tx = (1 - tt) * (1 - tt) * src.x + 2 * (1 - tt) * tt * mx + tt * tt * dst.x;
        const ty = (1 - tt) * (1 - tt) * (src.y - 10) + 2 * (1 - tt) * tt * my + tt * tt * (dst.y - 10);
        ctx.beginPath();
        ctx.arc(tx, ty, 12 - i * 1.6, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(249,115,22,${0.55 - i * 0.09})`;
        ctx.fill();
      }
      const bx = (1 - t) * (1 - t) * src.x + 2 * (1 - t) * t * mx + t * t * dst.x;
      const by = (1 - t) * (1 - t) * (src.y - 10) + 2 * (1 - t) * t * my + t * t * (dst.y - 10);
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(sec * 18);
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = INK; ctx.fill();
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 5.5, Math.sin(a) * 5.5);
        ctx.lineTo(Math.cos(a) * 13, Math.sin(a) * 13);
        ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
      }
      ctx.restore();
      if (p > 0.7) {
        const rp = (p - 0.7) / 0.3;
        ctx.strokeStyle = `rgba(255,255,255,${1 - rp})`;
        ctx.lineWidth = 2.4;
        for (let g = -2; g <= 2; g++) {
          ctx.beginPath();
          ctx.moveTo(dst.x - 36, dst.y - 12 + g * 12);
          ctx.quadraticCurveTo(dst.x, dst.y - 12 + g * 12 + rp * 12, dst.x + 36, dst.y - 12 + g * 12);
          ctx.stroke();
        }
      }
      break;
    }

    case 'electric': {
      // Branching jagged yellow lightning bolts + shock rings
      ctx.strokeStyle = INK;
      ctx.lineWidth = 10;
      for (let b = 0; b < 2; b++) {
        ctx.beginPath();
        ctx.moveTo(dst.x + (b - 0.5) * 32, 0);
        let lx = dst.x + (b - 0.5) * 32;
        for (let seg = 1; seg <= 6; seg++) {
          lx += Math.sin(sec * 60 + seg * 7 + b) * 18;
          ctx.lineTo(lx, (dst.y / 6) * seg);
        }
        ctx.stroke();
        ctx.strokeStyle = b === 0 ? '#facc15' : '#fef9c3';
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 10;
      }
      const er = 14 + p * 56;
      ctx.beginPath();
      ctx.arc(dst.x, dst.y - 8, er, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(250,204,21,${1 - p})`;
      ctx.lineWidth = 5;
      ctx.stroke();
      break;
    }

    case 'water': {
      // Pressurized cyan stream + splash droplets
      const reach = easeOutCubic(Math.min(1, p * 1.5));
      const ex = lerp(src.x, dst.x, reach);
      const ey = lerp(src.y - 12, dst.y - 10, reach);
      ctx.beginPath();
      ctx.moveTo(src.x, src.y - 12);
      ctx.lineTo(ex, ey);
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 18 * (1 - p * 0.4);
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(src.x, src.y - 12);
      ctx.lineTo(ex, ey);
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 8 * (1 - p * 0.4);
      ctx.stroke();
      if (p > 0.35) {
        drawStarBurst(ctx, dst.x, dst.y - 10, 9, 10 + (p - 0.35) * 72, '#38bdf8', p * 2.5);
      }
      break;
    }

    case 'fire': {
      // Flaming cone wave + rising embers
      for (let i = 0; i < 14; i++) {
        const ip = clamp((p * 1.35) - i * 0.04, 0, 1);
        const fx = lerp(src.x, dst.x, ip) + Math.sin(i * 2.4 + sec * 10) * 14 * ip;
        const fy = lerp(src.y - 10, dst.y - 10, ip) + Math.cos(i * 3.1) * 12 * ip - ip * 8;
        const r = (10 + (i % 4) * 5) * (1 - ip * 0.35);
        ctx.beginPath();
        ctx.arc(fx, fy, r, 0, Math.PI * 2);
        ctx.fillStyle = i % 3 === 0 ? '#fde047' : i % 2 === 0 ? '#f97316' : '#ef4444';
        ctx.fill();
      }
      break;
    }

    case 'grass': {
      // Whipping emerald vine curves + spinning leaf particles
      const vp = easeOutCubic(Math.min(1, p * 1.4));
      for (let v = -1; v <= 1; v++) {
        ctx.beginPath();
        ctx.moveTo(src.x, src.y);
        const cx = lerp(src.x, dst.x, 0.5);
        const cy = lerp(src.y, dst.y, 0.5) + v * 58 * Math.sin(p * Math.PI);
        ctx.quadraticCurveTo(cx, cy, lerp(src.x, dst.x, vp), lerp(src.y, dst.y - 10, vp));
        ctx.strokeStyle = INK; ctx.lineWidth = 10; ctx.stroke();
        ctx.strokeStyle = v === 0 ? '#4ade80' : '#16a34a'; ctx.lineWidth = 6; ctx.stroke();
      }
      drawStarBurst(ctx, dst.x, dst.y - 8, 7, 10 + p * 46, '#22c55e', p * 4);
      break;
    }

    case 'shadow_psy': {
      // Swirling violet phantom orbs & hypnotic expanding rings
      for (let i = 0; i < 3; i++) {
        const rp = clamp((p - i * 0.14) / 0.72, 0, 1);
        if (rp <= 0) continue;
        ctx.beginPath();
        ctx.arc(dst.x, dst.y - 10, 12 + rp * 54, 0, Math.PI * 2);
        ctx.strokeStyle = i % 2 === 0 ? `rgba(147,51,234,${1 - rp})` : `rgba(232,121,249,${1 - rp})`;
        ctx.lineWidth = 5 * (1 - rp) + 1;
        ctx.stroke();
      }
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + p * 8;
        const r = 46 * (1 - p * 0.45);
        ctx.beginPath();
        ctx.arc(dst.x + Math.cos(a) * r, dst.y - 10 + Math.sin(a) * r * 0.65, 8, 0, Math.PI * 2);
        ctx.fillStyle = '#7e22ce'; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
      }
      break;
    }

    case 'sleep_song': {
      // Floating geometric musical notes & soft lavender sparkles
      for (let i = 0; i < 6; i++) {
        const t = clamp((p * 1.2) - i * 0.08, 0, 1);
        const nx = lerp(src.x, dst.x, t);
        const ny = lerp(src.y - 20, dst.y - 20, t) - Math.sin(t * Math.PI * 3 + i) * 26;
        ctx.save();
        ctx.translate(nx, ny);
        ctx.fillStyle = i % 2 === 0 ? '#f472b6' : '#c084fc';
        ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.ellipse(0, 0, 6, 4.5, -0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(5, 0); ctx.lineTo(5, -16); ctx.lineTo(12, -13); ctx.stroke();
        ctx.restore();
      }
      break;
    }

    case 'brawl_slap': {
      // Rapid twin impact rings + angled kinetic lines
      for (let h = 0; h < 2; h++) {
        const hp = clamp((p - h * 0.25) / 0.55, 0, 1);
        if (hp <= 0) continue;
        const ox = dst.x + (h === 0 ? -16 : 16);
        const oy = dst.y - 12 + (h === 0 ? -8 : 8);
        ctx.beginPath();
        ctx.arc(ox, oy, 10 + hp * 46, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(250,204,21,${1 - hp})`;
        ctx.lineWidth = 6 * (1 - hp) + 1;
        ctx.stroke();
        drawStarBurst(ctx, ox, oy, 6, 8 + hp * 36, '#ef4444', hp * 2 + h);
      }
      break;
    }

    case 'gun_precision': {
      // Animated reticle lock-on + golden tracer streaks
      const rp = easeOutCubic(Math.min(1, p * 1.4));
      const rad = lerp(52, 20, rp);
      ctx.save();
      ctx.translate(dst.x, dst.y - 12);
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-rad - 8, 0); ctx.lineTo(rad + 8, 0);
      ctx.moveTo(0, -rad - 8); ctx.lineTo(0, rad + 8);
      ctx.stroke();
      ctx.restore();
      if (p > 0.35) {
        const tp = (p - 0.35) / 0.65;
        ctx.strokeStyle = `rgba(250,204,21,${1 - tp})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(src.x, src.y - 16);
        ctx.lineTo(dst.x, dst.y - 12);
        ctx.stroke();
      }
      break;
    }

    case 'coin_rain': {
      // Cascading spinning gold coin discs
      for (let i = 0; i < 12; i++) {
        const t = clamp(p * 1.3 - (i % 4) * 0.08, 0, 1);
        const cx = dst.x + ((i - 5.5) * 14);
        const cy = lerp(18, dst.y + 18, easeInOutQuad(t));
        const rx = 3 + Math.abs(Math.cos(sec * 14 + i)) * 6;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, 9, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#facc15'; ctx.fill();
        ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
      }
      break;
    }

    case 'heal_buff': {
      // Rising emerald-gold sparkles + translucent shield dome
      ctx.beginPath();
      ctx.arc(src.x, src.y - 8, 42 + Math.sin(p * Math.PI) * 8, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(52,211,153,${0.28 * Math.sin(p * Math.PI)})`;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = `rgba(16,185,129,${Math.sin(p * Math.PI)})`;
      ctx.stroke();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + p * 3;
        const my = src.y + 24 - p * 82 - (i % 3) * 10;
        const mx = src.x + Math.cos(a) * 38;
        ctx.beginPath();
        ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = i % 2 === 0 ? '#4ade80' : '#fef08a';
        ctx.fill();
        ctx.lineWidth = 1.4; ctx.strokeStyle = INK; ctx.stroke();
      }
      break;
    }

    case 'pokeball_capture': {
      const isSuper = anim.ballKey === 'superball';
      const wobbles = anim.wobbles ?? 3;
      const caught = Boolean(anim.caught);
      let bx = ENEMY_POS.x;
      let by = ENEMY_POS.y + 8;
      let angle = 0;

      if (p < 0.28) {
        // Flying arc
        const t = p / 0.28;
        bx = lerp(PLAYER_POS.x + 28, ENEMY_POS.x, t);
        by = lerp(PLAYER_POS.y - 26, ENEMY_POS.y - 22, t) - Math.sin(t * Math.PI) * 115;
        angle = t * Math.PI * 4.5;
        drawPokeballGlyph(ctx, bx, by, 14, isSuper, angle);
      } else if (p < 0.42) {
        // Flash beam absorbs enemy sprite
        const t = (p - 0.28) / 0.14;
        ctx.beginPath();
        ctx.arc(ENEMY_POS.x, ENEMY_POS.y - 6, 48 * (1 - t * 0.5), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${1 - t * 0.3})`;
        ctx.fill();
        drawPokeballGlyph(ctx, ENEMY_POS.x, ENEMY_POS.y - 22, 15, isSuper, 0);
      } else if (p < 0.54) {
        // Drop & bounce
        const t = (p - 0.42) / 0.12;
        const bounce = Math.abs(Math.sin(t * Math.PI * 2)) * (1 - t) * 28;
        by = lerp(ENEMY_POS.y - 22, ENEMY_POS.y + 12, Math.min(1, t * 1.4)) - bounce;
        drawPokeballGlyph(ctx, bx, by, 15, isSuper, 0);
      } else if (p < 0.86) {
        // 1-3 wobbles
        const t = (p - 0.54) / 0.32;
        const wobbleIdx = t * wobbles;
        angle = Math.sin(wobbleIdx * Math.PI * 2) * 0.45 * (1 - Math.abs((wobbleIdx % 1) - 0.5));
        drawPokeballGlyph(ctx, bx, ENEMY_POS.y + 12, 15, isSuper, angle);
      } else {
        // Lock-in star burst OR bright breakout burst
        const t = (p - 0.86) / 0.14;
        if (caught) {
          drawPokeballGlyph(ctx, bx, ENEMY_POS.y + 12, 15, isSuper, 0);
          drawStarBurst(ctx, bx, ENEMY_POS.y + 4, 8, 12 + t * 44, '#fde047', t * 2);
        } else {
          ctx.beginPath();
          ctx.arc(bx, ENEMY_POS.y, 16 + t * 58, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255,255,255,${1 - t})`;
          ctx.fill();
          drawStarBurst(ctx, bx, ENEMY_POS.y, 8, 14 + t * 50, '#ef4444', -t * 3);
        }
      }
      break;
    }

    case 'pokeball_bounce': {
      const isSuper = anim.ballKey === 'superball';
      let bx = ENEMY_POS.x;
      let by = ENEMY_POS.y - 16;
      let angle = 0;

      if (p < 0.48) {
        // Straight flying arc to enemy
        const t = p / 0.48;
        bx = lerp(PLAYER_POS.x + 28, ENEMY_POS.x - 10, t);
        by = lerp(PLAYER_POS.y - 26, ENEMY_POS.y - 24, t) - Math.sin(t * Math.PI) * 58;
        angle = t * Math.PI * 5;
        drawPokeballGlyph(ctx, bx, by, 14, isSuper, angle);
      } else {
        // Bonk impact + rebound sideways/up with tiny stars
        const t = (p - 0.48) / 0.52;
        const impactX = ENEMY_POS.x - 10;
        const impactY = ENEMY_POS.y - 24;
        if (t < 0.45) {
          const st = t / 0.45;
          drawStarBurst(ctx, impactX, impactY, 5, 8 + st * 28, '#fde047', st * 2.5);
        }
        bx = impactX - easeOutCubic(t) * 115;
        by = impactY - Math.sin(t * Math.PI) * 58 + t * t * 38;
        angle = -t * Math.PI * 6;
        drawPokeballGlyph(ctx, bx, by, 14, isSuper, angle);
      }
      break;
    }

    case 'switch_swap': {
      // Cyan/gold recall beam + bounce spawn-in
      const cx = anim.targetSide === 'enemy' ? ENEMY_POS.x : PLAYER_POS.x;
      const cy = anim.targetSide === 'enemy' ? ENEMY_POS.y : PLAYER_POS.y;
      const bw = Math.sin(p * Math.PI) * 58;
      ctx.fillStyle = `rgba(56,189,248,${0.65 * Math.sin(p * Math.PI)})`;
      ctx.fillRect(cx - bw * 0.5, 0, bw, cy + 32);
      ctx.beginPath();
      ctx.ellipse(cx, cy + 16, 18 + p * 44, 8 + p * 14, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(250,204,21,${1 - p})`;
      ctx.lineWidth = 5;
      ctx.stroke();
      break;
    }

    default: {
      // Energetic color-coded projectile + impact ring
      const t = easeInOutQuad(Math.min(1, p * 1.3));
      const color = anim.color || '#facc15';
      const px = lerp(src.x, dst.x, t);
      const py = lerp(src.y - 12, dst.y - 10, t) - Math.sin(t * Math.PI) * 32;
      if (t < 1) {
        ctx.beginPath();
        ctx.arc(px, py, 14, 0, Math.PI * 2);
        ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
      }
      if (p > 0.55) {
        const rp = (p - 0.55) / 0.45;
        ctx.beginPath();
        ctx.arc(dst.x, dst.y - 10, 12 + rp * 48, 0, Math.PI * 2);
        ctx.strokeStyle = color;
        ctx.lineWidth = 6 * (1 - rp) + 1;
        ctx.stroke();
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
  const portraits = deps.portraits || null;
  const weaponsCatalog = deps.weaponsCatalog || null;
  const onHudSync = typeof deps.onHudSync === 'function' ? deps.onHudSync : null;
  const hasHostAbort = Boolean(deps.hasHostAbort);
  const gangCatalogRef = deps.gangCatalog || GANG_CATALOG;

  // Build player party
  let rawParty = [];
  try {
    const built = buildPlayerBattleParty(player, gangCatalogRef, hotelBuff);
    if (Array.isArray(built) && built.length > 0) rawParty = built;
  } catch {
    rawParty = [];
  }
  if (rawParty.length === 0) {
    const fallbackId = player?.id === 'prollo' ? 'prollo' : 'mausi';
    const isTobi = fallbackId === 'prollo';
    rawParty = [
      {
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
        type: 'Normal',
        moves: isTobi
          ? [
              { id: 'hantel', name: 'Hantel-Schleuder', type: 'Kampf', power: 48, ap: 15, maxAp: 15, anim: 'dumbbell_hurl' },
              { id: 'schwitz', name: 'Schwitzkasten', type: 'Normal', power: 36, ap: 20, maxAp: 20, anim: 'headlock', mercy: true },
              { id: 'einschuech', name: 'Einschüchtern', type: 'Normal', power: 0, ap: 15, maxAp: 15, anim: 'intimidate', status: 'par' },
              { id: 'freistoss', name: 'Freistoß', type: 'Feuer', power: 55, ap: 10, maxAp: 10, anim: 'freekick' },
            ]
          : [
              { id: 'pole', name: 'Pole-Speerstoß', type: 'Kampf', power: 50, ap: 15, maxAp: 15, anim: 'pole_spear' },
              { id: 'hyper', name: 'Hyperfokus', type: 'Psycho', power: 34, ap: 20, maxAp: 20, anim: 'hyperfocus', mercy: true },
              { id: 'roundhouse', name: 'Roundhouse Kick', type: 'Kampf', power: 56, ap: 10, maxAp: 10, anim: 'roundhouse_kick' },
              { id: 'frisbee', name: 'Frisbee-Wurf', type: 'Normal', power: 40, ap: 18, maxAp: 18, anim: 'frisbee_throw' },
            ],
      },
    ];
  }

  const team = rawParty.map((f) => {
    const norm = makeFighterDefaults(f, 'player', gangCatalogRef);
    norm.resolvedPortrait = resolvePortraitUrl(norm, portraits, gangCatalogRef);
    if (norm.kind === 'player' && (norm.id === 'prollo' || norm.id === 'mausi')) {
      const heroRef = norm.id === player?.id ? player : { id: norm.id, outfitId: f.outfitId || 'streetwear', autoOutfit: false };
      norm.resolvedPortrait = resolveHeroOutfitPortrait(heroRef, norm.resolvedPortrait);
    }
    if (norm.kind === 'pokemon') {
      const displayName = getPokemonDisplayName(player, norm.id);
      norm.name = displayName;
      norm.shortName = displayName;
      const eff = getEffectivePokemonStats(player, norm.id);
      norm.level = norm.level || eff.level;
      norm.xp = eff.xp;
      norm.nextXp = eff.nextXp;
    }
    return norm;
  });

  // Restore persisted battle HP if present (ensure at least one conscious fighter starts!)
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
    enemyList = [
      {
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
      },
    ];
  }

  const enemyTeam = enemyList.map((f) => {
    const norm = makeFighterDefaults(f, 'enemy', gangCatalogRef);
    norm.resolvedPortrait = resolvePortraitUrl(norm, portraits, gangCatalogRef);
    return norm;
  });
  const jackpotEnemies = enemyTeam.filter((f) => f.isJackpot || rawJpUids.has(f.uid));
  let enemyIdx = 0;

  // Image cache for portrait badge overlays
  const imgCache = new Map();
  function preloadPortrait(url) {
    if (!url || imgCache.has(url) || typeof Image === 'undefined') return;
    const img = new Image();
    img.src = url;
    imgCache.set(url, img);
  }
  for (const url of Object.values(STREET_GANG_PORTRAITS)) preloadPortrait(url);
  for (const url of Object.values(GANG_PORTRAITS)) preloadPortrait(url);
  if (portraits && typeof portraits === 'object') {
    for (const url of Object.values(portraits)) {
      if (typeof url === 'string') preloadPortrait(url);
    }
  }
  for (const f of [...team, ...enemyTeam]) preloadPortrait(f.resolvedPortrait);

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

  function schedule(fn, ms) {
    const id = setTimeout(() => {
      timers.delete(id);
      if (!destroyed) fn();
    }, ms);
    timers.add(id);
    return id;
  }

  function getActive() {
    return team[activeIdx] || team[0];
  }
  function getEnemy() {
    return enemyTeam[enemyIdx] || enemyTeam[0];
  }
  function getPlayerHpSnapshot() {
    const playerFighter = team.find((f) => f.kind === 'player') || team[0];
    const playerHpRatio = clamp(playerFighter.hp / Math.max(1, playerFighter.maxHp), 0, 1);
    const playerHpAfter = Math.max(0, Math.round((player?.maxHp || 100) * playerHpRatio));
    return { playerHpRatio, playerHpAfter };
  }
  function getCatchChance(ballKey) {
    if (mode !== 'wild') return 0;
    const e = getEnemy();
    try {
      return normalizeCatchPct(
        computeGbaCatchChance({
          pokeId: e.id,
          hp: e.hp,
          maxHp: e.maxHp,
          ballKey,
          status: e.status,
        })
      );
    } catch {
      const hpRatio = e.hp / Math.max(1, e.maxHp);
      const base = ballKey === 'superball' ? 68 : 44;
      return clamp(Math.round(base + (1 - hpRatio) * 35), 5, 99);
    }
  }
  function getMedikitCount() {
    return Math.max(0, Math.floor(Number(player.medikits ?? 0)));
  }
  function getBallCount(ballKey) {
    return Math.max(0, Math.floor(Number(player.pokeballs?.[ballKey] ?? 0)));
  }
  function persistTeamHp() {
    if (!player || typeof player !== 'object') return;
    if (!player.pokemonBattleHp || typeof player.pokemonBattleHp !== 'object') {
      player.pokemonBattleHp = {};
    }
    for (const f of team) {
      player.pokemonBattleHp[f.uid] = Math.max(0, Math.round(f.hp));
    }
  }
  function awardXpToTeam(xpGain) {
    const pokeIds = team
      .filter((f) => f.kind === 'pokemon' && f.participated && player.pokemonBox?.includes(f.id))
      .map((f) => f.id);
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
    return awards
      .map((a) => `${a.name}: ${a.leveledUp ? `Level-Up auf Lv.${a.newLevel}!` : `Lv.${a.newLevel} (${a.xp}/${a.nextXp} EP)`}`)
      .join(' · ');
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
      won: false,
      caught: false,
      fled: true,
      aborted: true,
      pokeId: getEnemy().id,
      paydayCash,
      xpAwards,
      summary: 'Kampf abgebrochen.',
    };
    if (mode === 'gang_battle') {
      const hpSnap = getPlayerHpSnapshot();
      callFinishOnce({
        ...basePayload,
        wonFight: false,
        battleStyle: 'gba_pokemon',
        surrendered: false,
        surrenderChoice: null,
        playerHpRatio: hpSnap.playerHpRatio,
        playerHpAfter: hpSnap.playerHpAfter,
        faction,
        jackpotKills: 0,
        bonusCash: 0,
        lootedWeapons: [],
      });
      return;
    }
    callFinishOnce(basePayload);
  }

  // Mount shell
  container.innerHTML = '';
  const initialEnemy = getEnemy();
  const shellTitle =
    mode === 'wild'
      ? `⚔️ Wildes ${initialEnemy.name} erscheint!`
      : mode === 'gang_battle'
        ? `⚔️ ${encounterTitle || 'Bandenkampf'}`
        : `⚔️ ${encounterTitle || 'GBA-Trainer-Duell'}`;

  const shell = mountComicStageShell(container, {
    title: shellTitle,
    subtitle:
      mode === 'wild'
        ? 'Schwäche das Ziel für eine höhere Fangchance oder nutze direkt Bälle.'
        : mode === 'gang_battle'
          ? 'Besiege alle gegnerischen Kämpfer im GBA-Bandenkampf oder verhandle den Rückzug [R].'
          : 'Besiege alle gegnerischen Kämpfer im Team-Duell!',
    badges: getShellBadges(),
    controlsHint:
      mode === 'gang_battle'
        ? 'Steuerung: Pfeile/WASD · Enter/Leertaste · 1–4 Attacken · R Aufgeben/Verhandeln · Backspace/ESC Zurück'
        : 'Steuerung: Pfeile/WASD · Enter/Leertaste · 1–4 Attacken · Backspace/ESC Zurück',
    accent: mode === 'wild' ? '#22c55e' : mode === 'gang_battle' ? '#ef4444' : '#f59e0b',
    onAbort: abortBattle,
    hasHostAbort,
  });

  // Inject surrender button into header for gang_battle mode
  let elSurrenderBtn = null;
  if (mode === 'gang_battle') {
    const headerRight = shell.headerEl.querySelector('.comic-shell-header-right');
    if (headerRight) {
      elSurrenderBtn = document.createElement('button');
      elSurrenderBtn.type = 'button';
      elSurrenderBtn.className = 'btn btn-amber';
      elSurrenderBtn.id = 'gc-surrender-btn';
      elSurrenderBtn.style.cssText = 'padding:5px 11px; font-size:12.5px; font-weight:800;';
      elSurrenderBtn.textContent = '🏳️ Aufgeben / Verhandeln [R]';
      const abortEl = headerRight.querySelector('[data-plf-abort]');
      if (abortEl) headerRight.insertBefore(elSurrenderBtn, abortEl);
      else headerRight.appendChild(elSurrenderBtn);
    }
  }

  // Banners for gang_battle mode
  const jackpotBannerHtml =
    mode === 'gang_battle' && jackpotEnemies.length > 0
      ? `<div class="plf-jackpot-banner">⚠️ AUSNAHME-GEGNER ENTDECKT: ${jackpotEnemies
          .map(
            (j) =>
              `${escapeHtml(j.jackpotTitle || j.shortName || j.name)} (🧠${j.hirn ?? 50} · Extra-Beute +${j.bonusCash || 0} €)`
          )
          .join(' · ')}</div>`
      : '';
  const hotelBuffBannerHtml =
    mode === 'gang_battle' && hotelBuff?.active
      ? `<div class="gba-hotel-buff-pill">🚑 ${escapeHtml(hotelBuff.label)} aktiv: +${Math.round((hotelBuff.hpMult - 1) * 100)} % HP · +${hotelBuff.accBonus} % Treffer · +${Math.round((hotelBuff.dmgMult - 1) * 100)} % Schaden</div>`
      : '';

  // Surrender / negotiation overlay HTML for gang_battle mode
  const isPoliceFight = faction === 'police';
  const hasAbraParty = Boolean(player?.activePokemon?.includes('abra'));
  const hasInventoryLoot = Array.isArray(player?.inventory) && player.inventory.length > 0;
  const hasWeaponToDrop = Boolean(player?.equippedWeapon && player.equippedWeapon !== 'faust');
  const negotiateOverlayHtml =
    mode === 'gang_battle'
      ? `
      <div class="plf-negotiate-overlay" id="gc-negotiate-overlay" style="display:none; position:absolute; inset:0; z-index:40; background:rgba(9,13,22,0.94); border:3px solid #fbbf24; border-radius:14px; padding:18px; flex-direction:column; justify-content:center; align-items:center; gap:12px; text-align:center;">
        <h3 style="margin:0; font-size:22px; color:#fde047;">🏳️ Aufgeben / Verhandeln</h3>
        <p style="margin:0; max-width:480px; font-size:13.5px; color:#e2e8f0;">
          ${isPoliceFight
            ? 'Die Polizei bietet eine geordnete Festnahme an — deine HP bleiben gerettet!'
            : 'Verhandle einen sauberen Rückzug, um weitere Verletzungen zu vermeiden:'}
        </p>
        <div style="display:flex; flex-direction:column; gap:8px; width:100%; max-width:390px;">
          ${isPoliceFight
            ? `<button type="button" class="btn btn-amber" data-surrender="police_jail" style="padding:9px 14px; font-size:14px; font-weight:800;">🚔 Ergeben (1 Rd. Revier, HP gerettet!)</button>`
            : `
              <button type="button" class="btn btn-amber" data-surrender="cash25" style="padding:9px 14px; font-size:14px; font-weight:800;">💶 Tribut: 25 % Bargeld</button>
              ${hasInventoryLoot ? `<button type="button" class="btn" data-surrender="loot_item" style="padding:9px 14px; font-size:14px; font-weight:800;">🎁 1 Beute-Item abgeben</button>` : ''}
              ${hasWeaponToDrop ? `<button type="button" class="btn" data-surrender="weapon" style="padding:9px 14px; font-size:14px; font-weight:800;">🔫 Waffe überlassen</button>` : ''}
            `}
          ${hasAbraParty ? `<button type="button" class="btn" data-surrender="abra_teleport" style="padding:9px 14px; font-size:14px; font-weight:900; background:linear-gradient(90deg,#f59e0b,#eab308); color:#090d16; border:2px solid #fef08a;">🔮 Abras Teleport (Gratis-Flucht!)</button>` : ''}
          <button type="button" class="btn btn-emerald" id="gc-negotiate-cancel" style="padding:8px 14px; font-size:13.5px; font-weight:800;">✕ Weiterkämpfen [ESC]</button>
        </div>
        <div style="font-size:11.5px; color:#94a3b8; font-weight:700;">⌨️ ↑/↓ / W/S: Wählen · [1–5]: Direkt · [ENTER / SPACE]: Bestätigen · [ESC]: Zurück</div>
      </div>`
      : '';

  // Build stage DOM
  const wrap = document.createElement('div');
  wrap.className = 'gba-battle-wrap';
  wrap.innerHTML = `
    ${jackpotBannerHtml}
    ${hotelBuffBannerHtml}
    <div class="gba-canvas-frame">
      <canvas id="${mode === 'gang_battle' ? 'gc-canvas' : 'gba-battle-canvas'}" class="gba-battle-canvas minigame-canvas"></canvas>
    </div>
    <div class="gba-deck">
      <div id="gba-msg-box">
        <div class="gba-msg-main"></div>
        <div class="gba-msg-sub"></div>
      </div>
      <div id="gba-menu-box"></div>
    </div>
    ${negotiateOverlayHtml}
  `;
  shell.stageEl.appendChild(wrap);

  const canvas = wrap.querySelector('.gba-battle-canvas');
  const ctx = canvas.getContext('2d');
  const msgMainEl = wrap.querySelector('.gba-msg-main');
  const msgSubEl = wrap.querySelector('.gba-msg-sub');
  const menuBoxEl = wrap.querySelector('#gba-menu-box');
  const elNegotiate = wrap.querySelector('#gc-negotiate-overlay');

  function getNegotiateButtons() {
    if (!elNegotiate) return [];
    return Array.from(elNegotiate.querySelectorAll('[data-surrender], #gc-negotiate-cancel')).filter(
      (btn) => !btn.disabled
    );
  }
  function syncNegotiateFocus() {
    const btns = getNegotiateButtons();
    if (btns.length === 0) return;
    negotiateIdx = ((negotiateIdx % btns.length) + btns.length) % btns.length;
    btns.forEach((btn, i) => {
      btn.classList.toggle('kb-focus', i === negotiateIdx);
    });
  }
  function closeSurrender() {
    surrenderOpen = false;
    if (elNegotiate) elNegotiate.style.display = 'none';
    getNegotiateButtons().forEach((btn) => btn.classList.remove('kb-focus'));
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

  // Setup DPR canvas scaling
  function resizeCanvas() {
    const dpr = Math.max(1, Math.min(2.5, (typeof window !== 'undefined' && window.devicePixelRatio) || 1));
    canvas.width = Math.round(CW * dpr);
    canvas.height = Math.round(CH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeCanvas();

  function setMessage(main, sub = '') {
    msgMain = main || '';
    msgSub = sub || '';
    if (msgMainEl) msgMainEl.textContent = msgMain;
    if (msgSubEl) {
      msgSubEl.textContent = msgSub;
      msgSubEl.style.display = msgSub ? 'block' : 'none';
    }
  }

  function updateShellBadges() {
    shell.setBadges(getShellBadges());
  }

  // Initial message
  setMessage(
    mode === 'wild'
      ? `Ein wildes ${initialEnemy.name} (Lv.${initialEnemy.level}) erscheint!`
      : mode === 'gang_battle'
        ? `${initialEnemy.name} stellt sich deiner Crew in den Weg!`
        : `${encounterTitle || 'Gegnerischer Trainer'} schickt ${initialEnemy.name} in den Ring!`,
    `Los, ${getActive().shortName}! Was möchtest du tun?`
  );

  // =========================================================================
  // MENU RENDERING & KEYBOARD CURSOR
  // =========================================================================

  function getMenuButtons() {
    if (!menuBoxEl) return [];
    return Array.from(menuBoxEl.querySelectorAll('button.gba-btn:not(:disabled)'));
  }

  function syncCursorHighlight() {
    const btns = Array.from(menuBoxEl.querySelectorAll('button.gba-btn'));
    if (btns.length === 0) return;
    if (cursorIdx < 0) cursorIdx = 0;
    if (cursorIdx >= btns.length) cursorIdx = btns.length - 1;
    btns.forEach((b, i) => {
      b.classList.toggle('is-cursor', i === cursorIdx);
    });
  }

  function renderMenu() {
    if (destroyed) return;
    if (busy || finished) {
      menuBoxEl.innerHTML = `<div style="text-align:center; font-weight:800; color:#475569; font-size:13px;">${finished ? 'Kampf beendet.' : 'Aktion läuft…'}</div>`;
      return;
    }

    const active = getActive();
    const enemy = getEnemy();

    if (menuView === 'root') {
      const runLabel = mode === 'gang_battle' ? '🏳️ AUFGEBEN' : '🏃 FLUCHT';
      menuBoxEl.innerHTML = `
        <div class="gba-grid-2x2">
          <button type="button" id="gba-btn-fight" class="gba-btn gba-btn-root gba-btn-fight" data-idx="0">⚔️ KAMPF</button>
          <button type="button" id="gba-btn-bag" class="gba-btn gba-btn-root gba-btn-bag" data-idx="1">🎒 BEUTEL</button>
          <button type="button" id="gba-btn-team" class="gba-btn gba-btn-root gba-btn-team" data-idx="2">👥 TEAM</button>
          <button type="button" id="gba-btn-run" class="gba-btn gba-btn-root gba-btn-run" data-idx="3">${runLabel}</button>
        </div>
      `;
      menuBoxEl.querySelector('#gba-btn-fight')?.addEventListener('click', () => openSubMenu('moves'));
      menuBoxEl.querySelector('#gba-btn-bag')?.addEventListener('click', () => openSubMenu('bag'));
      menuBoxEl.querySelector('#gba-btn-team')?.addEventListener('click', () => openSubMenu('team'));
      menuBoxEl.querySelector('#gba-btn-run')?.addEventListener('click', () => attemptRun());
    } else if (menuView === 'moves') {
      const moveCards = active.moves.slice(0, 4).map((m, idx) => {
        const { curAp, maxAp } = getMoveAp(m);
        const tCol = getTypeColor(m.type);
        const pwr = Number(m.power || 0);
        const isMercy = Boolean(m.mercy1Hp || m.mercy || m.nonLethal || m.falseSwipe || m.selfBuff?.nextMercy1Hp);
        let effChip = '';
        if (pwr > 0) {
          try {
            const eff = getTypeEffectiveness(m.type, enemy.type);
            if (eff >= 1.25) effChip = `<span class="gba-chip gba-chip-eff">Stark</span>`;
            else if (eff > 0 && eff <= 0.8) effChip = `<span class="gba-chip">Schwach</span>`;
          } catch {
            // ignore
          }
        }
        const stKey = m.statusEffect || m.status;
        const stMeta = stKey ? getStatusInfo(stKey) : null;
        return `
          <button type="button" class="gba-btn gba-btn-move" data-gba-move="${idx}" ${curAp <= 0 ? 'disabled' : ''}>
            <div class="gba-move-top">
              <span>${idx + 1}. ${escapeHtml(m.name)}</span>
              <span class="gba-type-pill" style="background:${tCol}">${escapeHtml(m.type || 'Normal')}</span>
            </div>
            <div class="gba-move-meta">
              <span>${pwr > 0 ? `Stärke ${pwr}` : 'Status'}</span>
              ${isMercy ? `<span class="gba-chip gba-chip-mercy">Schonend 1 KP</span>` : ''}
              ${stMeta ? `<span class="gba-chip gba-chip-status">${escapeHtml(stMeta.label)}</span>` : ''}
              ${effChip}
              <span style="margin-left:auto;">AP ${curAp}/${maxAp}</span>
            </div>
          </button>
        `;
      }).join('');

      menuBoxEl.innerHTML = `
        <div class="gba-grid-2x2">${moveCards}</div>
        <div class="gba-back-row">
          <button type="button" class="gba-btn gba-btn-back" data-gba-back="1">← Zurück</button>
          <span class="gba-menu-hint">Tasten 1–4 direkt wählen</span>
        </div>
      `;
      menuBoxEl.querySelectorAll('[data-gba-move]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.getAttribute('data-gba-move'));
          executePlayerMove(idx);
        });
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
      const pokeLabel = isWild
        ? `🔴 Pokéball (${pCount}) · ${pPct}%`
        : isGang
          ? `🔴 Pokéball (${pCount}) · Gag-Versuch`
          : `🔴 Pokéball (${pCount}) · Nur Wild`;
      const superLabel = isWild
        ? `🔵 Superball (${sCount}) · ${sPct}%`
        : isGang
          ? `🔵 Superball (${sCount}) · Gag-Versuch`
          : `🔵 Superball (${sCount}) · Nur Wild`;
      const pokeBadge = isWild
        ? `<span class="gba-bag-pct">${pPct}%</span>`
        : isGang
          ? `<span class="gba-bag-pct" style="background:#f59e0b; color:#090d16;">GAG</span>`
          : '';
      const superBadge = isWild
        ? `<span class="gba-bag-pct">${sPct}%</span>`
        : isGang
          ? `<span class="gba-bag-pct" style="background:#f59e0b; color:#090d16;">GAG</span>`
          : '';
      const bagHint = isGang
        ? 'Gag-Wurf verbraucht keinen Ball & keinen Zug!'
        : pCount === 0 && sCount === 0 && isWild
          ? 'Keine Bälle dabei – kämpfen oder fliehen!'
          : 'Ball wird sofort geworfen';

      menuBoxEl.innerHTML = `
        <div class="gba-bag-list">
          <button type="button" id="gba-bag-pokeball" class="gba-btn gba-btn-bag-row" ${(!ballEnabled || pCount <= 0) ? 'disabled' : ''}>
            <span>${pokeLabel}</span>
            ${pokeBadge}
          </button>
          <button type="button" id="gba-bag-superball" class="gba-btn gba-btn-bag-row" ${(!ballEnabled || sCount <= 0) ? 'disabled' : ''}>
            <span>${superLabel}</span>
            ${superBadge}
          </button>
          <button type="button" id="gba-bag-medikit" class="gba-btn gba-btn-bag-row" ${mCount <= 0 ? 'disabled' : ''}>
            <span>🩹 Medikit (${mCount}) · +55 KP</span>
            <span class="gba-bag-pct" style="background:#16a34a; color:#fff;">HEIL</span>
          </button>
        </div>
        <div class="gba-back-row">
          <button type="button" class="gba-btn gba-btn-back" data-gba-back="1">← Zurück</button>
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
              <span>${escapeHtml(f.shortName)} <span style="font-size:10.5px; color:#475569;">Lv.${f.level}</span></span>
              <span class="gba-role-chip ${roleCls}">${escapeHtml(f.roleLabel)}</span>
            </div>
            <div class="gba-mini-kp-track">
              <div class="gba-mini-kp-fill" style="width:${Math.round(ratio * 100)}%; background:${kpColor(ratio)};"></div>
            </div>
            <div style="font-size:10px; font-weight:800; color:#334155; font-family:'JetBrains Mono', monospace;">
              ${ko ? 'K.O.' : `${f.hp}/${f.maxHp} KP`}${isCurrent ? ' · AKTIV' : ''}
            </div>
          </button>
        `;
      }).join('');

      menuBoxEl.innerHTML = `
        <div class="gba-team-list">${rows}</div>
        <div class="gba-back-row">
          ${forced ? `<span class="gba-menu-hint" style="color:#b91c1c;">Wähle den nächsten Kämpfer!</span>` : `<button type="button" class="gba-btn gba-btn-back" data-gba-back="1">← Zurück</button>`}
          <span class="gba-menu-hint">${forced ? 'Freier Wechsel' : 'Wechsel kostet 1 Runde'}</span>
        </div>
      `;
      menuBoxEl.querySelectorAll('[data-gba-switch]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.getAttribute('data-gba-switch'));
          executeSwitch(idx, forced);
        });
      });
      if (!forced) {
        menuBoxEl.querySelector('[data-gba-back]')?.addEventListener('click', () => openSubMenu('root'));
      }
    }

    syncCursorHighlight();
  }

  function openSubMenu(view) {
    if (busy || finished) return;
    menuView = view;
    cursorIdx = 0;
    renderMenu();
    // Auto-advance cursor to first enabled button in submenus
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

    const missed = Boolean(rawRes?.missed ?? rawRes?.miss);
    if (missed) {
      return { missed: true, dmg: 0, eff: 1, crit: false, notes: [`${attacker.shortName} verfehlt knapp!`] };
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
      defender.hitFlash = 1;
      if (defender.shield) defender.shield = false;
      playSfx(sound, 'playHit');
      if (mercy && attacker.nextMercy1Hp) attacker.nextMercy1Hp = false;
      if (rawRes?.mercyCapped || (mercy && defender.hp === 1)) {
        notes.push('Auf 1 KP geschwächt – ideal zum Fangen!');
      } else if (rawRes?.effLabel) {
        notes.push(`${rawRes.effLabel}!`);
      } else if (eff >= 1.25) {
        notes.push('Sehr effektiv!');
      } else if (eff > 0 && eff <= 0.8) {
        notes.push('Nicht sehr effektiv.');
      }
      if (crit) notes.push('Volltreffer!');
    }

    // Heal ratio on move (e.g. Bisasam/Relaxo/Wade)
    const healRatio = Number(move?.healRatio || 0);
    if (healRatio > 0) {
      const hAmt = Math.max(6, Math.round(attacker.maxHp * healRatio));
      attacker.hp = clamp(attacker.hp + hAmt, 0, attacker.maxHp);
      notes.push(`${attacker.shortName} heilt +${hAmt} KP.`);
    }

    // Self buffs (e.g. Hyperfokus, Moral-Boost, Panzerschutz)
    if (move?.selfBuff && typeof move.selfBuff === 'object') {
      const sb = move.selfBuff;
      if (sb.atkStage) {
        attacker.atkStage = clamp((attacker.atkStage || 0) + sb.atkStage, -4, 4);
        notes.push(`${attacker.shortName}: Angriff ${sb.atkStage > 0 ? 'stark erhöht' : 'gesenkt'}.`);
      }
      if (sb.defStage) {
        attacker.defStage = clamp((attacker.defStage || 0) + sb.defStage, -4, 4);
        notes.push(`${attacker.shortName}: Abwehr ${sb.defStage > 0 ? 'erhöht' : 'gesenkt'}.`);
      }
      if (sb.accBoost) {
        attacker.accBoost = true;
        notes.push('Treffsicherheit 100 %.');
      }
      if (sb.nextMercy1Hp) {
        attacker.nextMercy1Hp = true;
        notes.push('Nächster Treffer lässt mind. 1 KP!');
      }
      if (sb.shield) {
        attacker.shield = true;
        notes.push('Schutzschild aktiv.');
      }
      if (sb.healRatio) {
        const hAmt = Math.max(6, Math.round(attacker.maxHp * sb.healRatio));
        attacker.hp = clamp(attacker.hp + hAmt, 0, attacker.maxHp);
        notes.push(`+${hAmt} KP geheilt.`);
      }
    }

    // Target debuffs (e.g. Einschüchtern, Frisbee-Wurf, Schwitzkasten, Hantel-Schleuder)
    if (move?.targetDebuff && typeof move.targetDebuff === 'object' && defender.hp > 0) {
      const td = move.targetDebuff;
      const tdChance = Number.isFinite(td.chance) ? td.chance : 1.0;
      if (Math.random() <= tdChance) {
        if (td.atkStage) {
          defender.atkStage = clamp((defender.atkStage || 0) + td.atkStage, -4, 4);
          notes.push(`${defender.shortName}: Angriff sinkt.`);
        }
        if (td.defStage) {
          defender.defStage = clamp((defender.defStage || 0) + td.defStage, -4, 4);
          notes.push(`${defender.shortName}: Abwehr sinkt.`);
        }
      }
    }

    // Status effect application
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

    // Payday cash bonus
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
    if (st === 'burn' || st === 'brn') {
      const bDmg = Math.max(2, Math.round(fighter.maxHp * 0.08));
      fighter.hp = Math.max(0, fighter.hp - bDmg);
      fighter.hitFlash = 0.65;
      fighter.statusTurns = Math.max(0, fighter.statusTurns - 1);
      if (fighter.statusTurns === 0) fighter.status = null;
      return { skip: false, msg: `${fighter.shortName} erleidet ${bDmg} KP Brandschaden.` };
    }
    if (st === 'sleep' || st === 'slp') {
      fighter.statusTurns = Math.max(0, fighter.statusTurns - 1);
      if (fighter.statusTurns === 0) {
        fighter.status = null;
        return { skip: false, msg: `${fighter.shortName} wacht auf!` };
      }
      return { skip: true, msg: `${fighter.shortName} schläft tief und setzt aus.` };
    }
    if (st === 'par' || st === 'paralysis' || st === 'stun') {
      fighter.statusTurns = Math.max(0, fighter.statusTurns - 1);
      if (fighter.statusTurns === 0) fighter.status = null;
      if (Math.random() < 0.3) {
        return { skip: true, msg: `${fighter.shortName} ist gelähmt und setzt aus.` };
      }
    }
    if (st === 'confuse' || st === 'confused') {
      fighter.statusTurns = Math.max(0, fighter.statusTurns - 1);
      if (fighter.statusTurns === 0) fighter.status = null;
      if (Math.random() < 0.33) {
        const selfDmg = Math.max(3, Math.round(fighter.maxHp * 0.07));
        fighter.hp = Math.max(0, fighter.hp - selfDmg);
        fighter.hitFlash = 0.65;
        return { skip: true, msg: `${fighter.shortName} ist verwirrt (${selfDmg} Selbstschaden).` };
      }
    }
    if (st === 'fear') {
      fighter.statusTurns = Math.max(0, fighter.statusTurns - 1);
      if (fighter.statusTurns === 0) fighter.status = null;
      if (Math.random() < 0.25) {
        return { skip: true, msg: `${fighter.shortName} zögert vor Respekt und setzt aus.` };
      }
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
      setMessage('Keine AP mehr für diese Attacke!', 'Wähle eine andere Attacke.');
      return;
    }

    const pre = handlePreTurnStatus(active);
    if (active.hp <= 0) {
      afterPlayerFainted();
      return;
    }
    if (pre.skip) {
      setMessage(pre.msg);
      schedule(() => runEnemyTurn(), 650);
      return;
    }

    if (curAp > 0) consumeMoveAp(move);
    const animKey = inferAnimKey(move, active);
    active.lunge = 1;
    setMessage(`${active.shortName} setzt ${move.name} ein!`, pre.msg);

    startAnimation(
      animKey,
      620,
      { src: PLAYER_POS, dst: ENEMY_POS, color: getTypeColor(move.type) },
      () => {
        const out = applyMoveEffects(active, enemy, move);
        persistTeamHp();
        if (out.missed) {
          setMessage(`${active.shortName} setzt ${move.name} ein.`, out.notes[0]);
        } else {
          const summary = out.dmg > 0
            ? `${move.name} trifft für ${out.dmg} Schaden!`
            : `${active.shortName} nutzt ${move.name}!`;
          setMessage(summary, out.notes.join(' · '));
        }

        if (enemy.hp <= 0) {
          handleEnemyDefeated();
        } else {
          schedule(() => runEnemyTurn(), 520);
        }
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
      try {
        eff = getTypeEffectiveness(m.type, target.type) || 1;
      } catch {
        eff = 1;
      }
      const score = pwr * eff * (0.85 + Math.random() * 0.45);
      if (score > bestScore) {
        bestScore = score;
        best = m;
      }
    }
    return best;
  }

  function runEnemyTurn() {
    if (finished || destroyed) return;
    const enemy = getEnemy();
    const active = getActive();

    const pre = handlePreTurnStatus(enemy);
    if (enemy.hp <= 0) {
      handleEnemyDefeated();
      return;
    }
    if (pre.skip) {
      busy = false;
      menuView = 'root';
      setMessage(pre.msg, `Du bist am Zug, ${active.shortName}.`);
      renderMenu();
      return;
    }

    const move = pickEnemyMove(enemy, active);
    const animKey = inferAnimKey(move, enemy);
    enemy.lunge = 1;
    setMessage(`${enemy.shortName} setzt ${move.name} ein!`, pre.msg);

    startAnimation(
      animKey,
      620,
      { src: ENEMY_POS, dst: PLAYER_POS, color: getTypeColor(move.type) },
      () => {
        const out = applyMoveEffects(enemy, active, move);
        persistTeamHp();
        if (out.missed) {
          setMessage(`${enemy.shortName} setzt ${move.name} ein.`, out.notes[0]);
        } else {
          setMessage(
            out.dmg > 0 ? `${enemy.shortName} trifft mit ${move.name} (${out.dmg} Schaden).` : `${enemy.shortName} nutzt ${move.name}.`,
            out.notes.join(' · ')
          );
        }

        if (active.hp <= 0) {
          afterPlayerFainted();
        } else {
          busy = false;
          menuView = 'root';
          renderMenu();
        }
      }
    );
  }

  function afterPlayerFainted() {
    const active = getActive();
    persistTeamHp();
    const nextAlive = team.findIndex((f) => f.hp > 0);
    if (nextAlive < 0) {
      finishBattle({
        won: false,
        caught: false,
        defeatedWild: false,
        stampText: 'NIEDERLAGE',
        summary: 'Alle deine Kämpfer sind erschöpft!',
        details: 'Erhole dich im Krankenhaus oder kaufe Medikits.',
      });
      return;
    }
    busy = false;
    menuView = 'forced_switch';
    cursorIdx = nextAlive;
    setMessage(`${active.shortName} geht K.O.!`, 'Wähle sofort einen neuen Kämpfer aus deinem Team.');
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
      won: true,
      caught: false,
      defeatedWild: false,
      paydayCash,
      paydayBonus: paydayCash,
      jackpotKills: defeatedJackpots.length,
      bonusCash: resolvedBonusCash,
      lootedWeapons: resolvedWeapons,
      xpAwards,
      stampText: 'SIEG!',
      summary,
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
        setMessage(`${enemy.shortName} ist besiegt!`, `${incoming.shortName} (Lv.${incoming.level}) betritt die Arena.`);
        startAnimation('switch_swap', 560, { targetSide: 'enemy' }, () => {
          busy = false;
          menuView = 'root';
          renderMenu();
        });
        return;
      }
      if (mode === 'gang_battle') {
        resolveGangVictory();
        return;
      }
      const rewardCash = 120 + enemyTeam.length * 45 + paydayCash;
      xpAwards = awardXpToTeam(55);
      finishBattle({
        won: true,
        caught: false,
        defeatedWild: false,
        paydayCash: rewardCash,
        paydayBonus: rewardCash,
        xpAwards,
        stampText: 'SIEG!',
        summary: `Trainer-Duell gewonnen! +${rewardCash} € Preisgeld.`,
        details: formatXpDetails(xpAwards) || 'Alle gegnerischen Kämpfer wurden besiegt.',
      });
      return;
    }

    // Wild Pokémon KO
    const koCash = 45 + paydayCash;
    xpAwards = awardXpToTeam(35);
    finishBattle({
      won: true,
      caught: false,
      defeatedWild: true,
      paydayCash: koCash,
      paydayBonus: koCash,
      xpAwards,
      stampText: 'BESIEGT!',
      summary: `${enemy.name} wurde besiegt (+${koCash} €). Tipp: Mit Schwitzkasten / Hyperfokus auf 1 KP schwächen zum Fangen!`,
      details: formatXpDetails(xpAwards),
    });
  }

  function executeSwitch(idx, isForced = false) {
    if (finished || idx < 0 || idx >= team.length || idx === activeIdx) return;
    const next = team[idx];
    if (!next || next.hp <= 0) return;

    activeIdx = idx;
    next.participated = true;
    setMessage(`${next.shortName}, du bist dran!`, isForced ? 'Freier Wechsel.' : 'Taktischer Team-Wechsel.');

    startAnimation('switch_swap', 560, { targetSide: 'player' }, () => {
      if (isForced) {
        busy = false;
        menuView = 'root';
        renderMenu();
      } else {
        schedule(() => runEnemyTurn(), 400);
      }
    });
  }

  function executeThrowBall(ballKey, skipBusyCheck = false) {
    if (finished || (!skipBusyCheck && busy)) return;
    if (mode !== 'wild' && mode !== 'gang_battle') return;
    const count = getBallCount(ballKey);
    if (count <= 0) {
      setMessage('Kein Ball dieser Sorte mehr übrig!', 'Kaufe neue Bälle im Poké-Shop.');
      return;
    }

    const enemy = getEnemy();
    const ballLabel = ballKey === 'superball' ? 'Superball' : 'Pokéball';

    if (mode === 'gang_battle') {
      // Gag throw: DOES NOT consume ball and DOES NOT waste player's turn!
      const gagLine = enemy.pokeballGagLine || 'Der Pokéball prallt einfach ab!';
      setMessage(`Du wirfst einen ${ballLabel} auf ${enemy.shortName}!`, gagLine);
      playSfx(sound, 'playJump');
      startAnimation(
        'pokeball_bounce',
        450,
        { ballKey, src: PLAYER_POS, dst: ENEMY_POS },
        () => {
          playSfx(sound, 'playError');
          setMessage(gagLine, 'Kein Ball verbraucht – du bist weiter am Zug!');
          busy = false;
          renderMenu();
        }
      );
      return;
    }

    // Consume ball immediately & sync top HUD + shell badges LIVE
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

    startAnimation(
      'pokeball_capture',
      1550,
      { ballKey, caught, wobbles },
      () => {
        if (caught) {
          playSfx(sound, 'playSuccess');
          xpAwards = awardXpToTeam(40);
          finishBattle({
            won: true,
            caught: true,
            defeatedWild: false,
            paydayCash,
            paydayBonus: paydayCash,
            xpAwards,
            stampText: 'GEFANGEN!',
            summary: `${enemy.name} wurde gefangen!`,
            details: formatXpDetails(xpAwards) || `${enemy.name} wurde deiner Box hinzugefügt.`,
          });
        } else {
          playSfx(sound, 'playError');
          setMessage(`${enemy.name} ist ausgebrochen!`, 'Schwäche es weiter für eine höhere Fangchance.');
          schedule(() => runEnemyTurn(), 540);
        }
      }
    );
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
    setMessage(`Medikit auf ${active.shortName} angewendet!`, `+${healAmt} KP wiederhergestellt.`);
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
      cash25: 'Du zahlst 25 % Bargeld als Tribut und ziehst dich geordnet zurück.',
      loot_item: 'Du überlässt 1 Beute-Item als Tribut und entkommst.',
      weapon: 'Du gibst deine ausgerüstete Waffe ab und kommst davon.',
      abra_teleport: '🔮 Abra teleportiert die gesamte Crew gratis in Sicherheit!',
    };
    const msg = labelMap[choice] || 'Verhandlung beendet — Rückzug.';
    if (choice === 'abra_teleport') {
      if (sound?.shinySparkle) sound.shinySparkle();
      else playSfx(sound, 'playSuccess');
    } else if (sound?.tone) {
      sound.tone(240, 0.14, 'triangle', 0.08);
    }
    finishBattle({
      won: false,
      caught: false,
      defeatedWild: false,
      fled: true,
      surrendered: true,
      surrenderChoice: choice,
      stampText: choice === 'abra_teleport' ? 'TELEPORT!' : 'RÜCKZUG',
      summary: msg,
      details: '',
    });
  }

  function attemptRun() {
    if (finished || busy) return;
    if (mode === 'gang_battle') {
      openSurrender();
      return;
    }
    if (mode === 'trainer') {
      finishBattle({
        won: false,
        caught: false,
        fled: true,
        stampText: 'AUFGEGEBEN',
        summary: 'Du hast das Trainer-Duell abgebrochen.',
        details: 'Versuche es später mit einem stärkeren Team erneut.',
      });
      return;
    }

    const hasAbra = team.some((f) => f.kind === 'pokemon' && f.id === 'abra' && f.hp > 0);
    const escapePct = hasAbra ? 100 : 85;
    if (Math.random() * 100 < escapePct) {
      finishBattle({
        won: false,
        caught: false,
        fled: true,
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
    won = false,
    caught = false,
    defeatedWild = false,
    fled = false,
    surrendered: didSurrender = surrendered,
    surrenderChoice: sChoice = surrenderChoice,
    jackpotKills: jpKills = jackpotKills,
    bonusCash: bCash = bonusCash,
    lootedWeapons: lWeapons = lootedWeapons,
    stampText = '',
    summary = '',
    details = '',
    paydayCash: pCash = paydayCash,
    paydayBonus = pCash,
    xpAwards: xps = xpAwards,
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
        wonFight: Boolean(won),
        won: Boolean(won),
        battleStyle: 'gba_pokemon',
        surrendered,
        surrenderChoice,
        playerHpRatio: hpSnap.playerHpRatio,
        playerHpAfter: hpSnap.playerHpAfter,
        paydayCash: Number(pCash || 0),
        faction,
        jackpotKills,
        bonusCash,
        lootedWeapons,
        xpAwards: Array.isArray(xps) ? xps : [],
        summary,
      };
    } else {
      finalPayload = {
        caught: Boolean(caught),
        won: Boolean(won),
        defeatedWild: Boolean(defeatedWild),
        fled: Boolean(fled),
        pokeId: caughtId,
        alreadyAddedToBox: Boolean(catchAddRes),
        addRes: catchAddRes,
        paydayCash: Number(pCash || 0),
        paydayBonus: Number(paydayBonus || pCash || 0),
        xpAwards: Array.isArray(xps) ? xps : [],
        summary,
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
      summary,
      details,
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
      nickRow.style.cssText = `margin-top:8px; display:flex; align-items:center; gap:7px; flex-wrap:wrap; background:#fefce8; color:${INK}; border:2.5px solid ${INK}; border-radius:10px; padding:7px 10px; box-shadow:2px 2px 0 ${INK};`;
      nickRow.innerHTML = `
        <label for="plf-catch-nickname-input" style="font-size:12px; font-weight:900; white-space:nowrap;">✏️ Spitzname vergeben:</label>
        <input id="plf-catch-nickname-input" type="text" maxlength="18" placeholder="${escapeHtml(speciesName)}" style="flex:1; min-width:130px; padding:5px 9px; font-size:13px; font-weight:800; border:2px solid ${INK}; border-radius:8px; background:#fff; color:${INK}; outline:none;" />
        <button type="button" id="plf-catch-nickname-save" style="padding:5px 10px; font-size:12px; font-weight:900; border:2px solid ${INK}; border-radius:8px; background:#22c55e; color:${INK}; cursor:pointer;">💾 Speichern</button>
        <button type="button" id="plf-catch-nickname-random" style="padding:5px 10px; font-size:12px; font-weight:900; border:2px solid ${INK}; border-radius:8px; background:#fde047; color:${INK}; cursor:pointer;">🎲 Zufallsname</button>
        ${prof?.trait ? `<span style="font-size:11px; font-weight:900; padding:2px 7px; border-radius:999px; background:#bbf7d0; border:1.5px solid ${INK}; color:#14532d;">${escapeHtml(prof.trait.emoji || '')} ${escapeHtml(prof.trait.name)}${bonusLbl ? ` (${escapeHtml(bonusLbl)})` : ''}</span>` : ''}
      `;
      const _resultInfo = shell.endBarEl.querySelector('.comic-shell-result-info');
      const _exitBtn = shell.endBarEl.querySelector('[data-plf-finish-exit="1"]');
      if (_resultInfo && _exitBtn && _exitBtn.parentElement === _resultInfo) {
        _resultInfo.insertBefore(nickRow, _exitBtn);
      } else if (_resultInfo) {
        _resultInfo.appendChild(nickRow);
      } else {
        shell.endBarEl.style.flexDirection = 'column';
        shell.endBarEl.appendChild(nickRow);
      }
      catchNickInput = nickRow.querySelector('#plf-catch-nickname-input');
      if (catchNickInput) {
        catchNickInput.value = prof?.nickname || '';
        catchNickInput.addEventListener('input', () => persistCatchNickname());
        catchNickInput.addEventListener('change', () => persistCatchNickname());
        catchNickInput.addEventListener('keydown', (e) => {
          e.stopPropagation();
          if (e.key === 'Enter') {
            e.preventDefault();
            persistCatchNickname();
            catchNickInput.blur();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            catchNickInput.blur();
          }
        });
      }
      const saveNickBtn = nickRow.querySelector('#plf-catch-nickname-save');
      if (saveNickBtn) {
        saveNickBtn.addEventListener('click', () => {
          persistCatchNickname();
          saveNickBtn.textContent = '✅ Gespeichert';
        });
      }
      const randNickBtn = nickRow.querySelector('#plf-catch-nickname-random');
      if (randNickBtn) {
        randNickBtn.addEventListener('click', () => {
          const rolled = rollRandomPokemonNickname(caughtId);
          if (catchNickInput) catchNickInput.value = rolled;
          persistCatchNickname(rolled);
        });
      }
    }

    if (mode === 'gang_battle') {
      const exitBtn = shell.endBarEl?.querySelector('[data-plf-finish-exit="1"]');
      if (exitBtn) exitBtn.id = 'gc-exit-btn';
    }
  }

  // =========================================================================
  // 60FPS RENDER LOOP
  // =========================================================================

  function renderFrame(dt) {
    // Smoothly lerp displayed HP bars & decay fighter motion
    for (const f of [...team, ...enemyTeam]) {
      f.displayHp = lerp(f.displayHp, f.hp, clamp(dt * 8, 0, 1));
      if (Math.abs(f.displayHp - f.hp) < 0.25) f.displayHp = f.hp;
      f.lunge = Math.max(0, f.lunge - dt * 4.2);
      f.recoil = Math.max(0, f.recoil - dt * 4.4);
      f.hitFlash = Math.max(0, f.hitFlash - dt * 3.0);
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

    ctx.clearRect(0, 0, CW, CH);
    drawGbaBackdrop(ctx, biome, sec);

    const active = getActive();
    const enemy = getEnemy();

    // Hide enemy sprite while inside Pokéball during capture
    const enemyHidden = anim && anim.key === 'pokeball_capture' && animProgress >= 0.34 && (animProgress < 0.88 || anim.caught);

    // Draw enemy fighter
    if (!enemyHidden && enemy.hp > 0) {
      const ex = ENEMY_POS.x - enemy.lunge * 26 + Math.sin(enemy.recoil * 28) * 7;
      const ey = ENEMY_POS.y;
      ctx.save();
      if (enemy.hitFlash > 0.25 && Math.floor(sec * 24) % 2 === 0) ctx.globalAlpha = 0.45;
      if (enemy.kind === 'pokemon') {
        drawPokemonSprite(ctx, enemy.id, ex, ey - 16, 108, sec);
      } else {
        drawArticulatedFighter(ctx, enemy, ex, ey, 90, sec, imgCache);
      }
      ctx.restore();
    }

    // Draw player fighter
    if (active.hp > 0) {
      const px = PLAYER_POS.x + active.lunge * 28 - Math.sin(active.recoil * 28) * 7;
      const py = PLAYER_POS.y;
      ctx.save();
      if (active.hitFlash > 0.25 && Math.floor(sec * 24) % 2 === 0) ctx.globalAlpha = 0.45;
      if (active.kind === 'pokemon') {
        drawPokemonSprite(ctx, active.id, px, py - 20, 118, sec);
      } else {
        drawArticulatedFighter(ctx, active, px, py, 98, sec, imgCache);
      }
      ctx.restore();
    }

    // Active attack/catch/switch animation layer
    if (anim) {
      const src = anim.src || PLAYER_POS;
      const dst = anim.dst || ENEMY_POS;
      drawActiveAnimation(ctx, anim, animProgress, src, dst, sec);
    }

    // Status HUD panels
    drawEnemyHudPanel(
      ctx,
      enemy,
      mode,
      getCatchChance('pokeball'),
      enemyTeam.filter((f) => f.hp > 0).length,
      enemyTeam.length
    );
    drawPlayerHudPanel(ctx, active);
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
  // KEYBOARD NAVIGATION
  // =========================================================================

  function onKeyDown(e) {
    if (destroyed || finished) return;
    const tgt = e.target;
    if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA' || tgt.isContentEditable)) {
      return;
    }
    const k = e.key;
    const kl = k.toLowerCase();

    // Surrender / negotiation overlay keyboard navigation (gang_battle)
    if (surrenderOpen) {
      const nBtns = getNegotiateButtons();
      if (k === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeSurrender();
      } else if (k === 'ArrowDown' || kl === 's' || k === 'ArrowRight' || (k === 'Tab' && !e.shiftKey)) {
        e.preventDefault();
        if (nBtns.length > 0) {
          negotiateIdx = (negotiateIdx + 1) % nBtns.length;
          syncNegotiateFocus();
        }
      } else if (k === 'ArrowUp' || kl === 'w' || k === 'ArrowLeft' || (k === 'Tab' && e.shiftKey)) {
        e.preventDefault();
        if (nBtns.length > 0) {
          negotiateIdx = (negotiateIdx - 1 + nBtns.length) % nBtns.length;
          syncNegotiateFocus();
        }
      } else if (kl >= '1' && kl <= '5') {
        const directIdx = Number(kl) - 1;
        if (nBtns[directIdx]) {
          e.preventDefault();
          nBtns[directIdx].click();
        }
      } else if (k === 'Enter' || k === ' ' || e.code === 'Space') {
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

    // 1-4 quick-select in moves menu
    if (menuView === 'moves' && ['1', '2', '3', '4'].includes(k)) {
      e.preventDefault();
      const idx = Number(k) - 1;
      executePlayerMove(idx);
      return;
    }

    if (k === 'Backspace' || (k === 'Escape' && menuView !== 'root' && menuView !== 'forced_switch')) {
      e.preventDefault();
      e.stopPropagation();
      if (menuView !== 'root' && menuView !== 'forced_switch') {
        openSubMenu('root');
      }
      return;
    }
    if (k === 'Escape' && menuView === 'root' && !hasHostAbort) {
      e.preventDefault();
      if (mode === 'gang_battle') {
        e.stopPropagation();
        openSurrender();
      } else {
        attemptRun();
      }
      return;
    }

    if (count === 0) return;

    const isGrid2x2 = menuView === 'root' || menuView === 'moves';
    if (k === 'ArrowRight' || kl === 'd') {
      e.preventDefault();
      cursorIdx = (cursorIdx + 1) % count;
      syncCursorHighlight();
    } else if (k === 'ArrowLeft' || kl === 'a') {
      e.preventDefault();
      cursorIdx = (cursorIdx - 1 + count) % count;
      syncCursorHighlight();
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
    } else if (k === 'Enter' || k === ' ' || e.code === 'Space') {
      e.preventDefault();
      const target = btns[cursorIdx];
      if (target && !target.disabled) target.click();
    }
  }

  // =========================================================================
  // TEST / VERIFICATION HOOKS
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
          won: true,
          caught: true,
          defeatedWild: false,
          paydayCash,
          xpAwards,
          stampText: 'GEFANGEN!',
          summary: `${e.name} wurde gefangen!`,
          details: formatXpDetails(xpAwards) || `${e.name} wurde deiner Box hinzugefügt.`,
        });
      } else {
        finishBattle({
          won: false,
          caught: false,
          defeatedWild: false,
          stampText: 'ENTKOMMEN',
          summary: `${e.name} ist entkommen!`,
          details: 'Versuche es beim nächsten Treffen erneut.',
        });
      }
    },
    forceFinish: (didWin = true) => {
      if (mode === 'gang_battle') {
        if (didWin) {
          for (const e of enemyTeam) {
            e.hp = 0;
            e.displayHp = 0;
          }
          for (const j of jackpotEnemies) {
            j.hp = 0;
            j.displayHp = 0;
          }
          resolveGangVictory();
        } else {
          finishBattle({
            won: false,
            caught: false,
            defeatedWild: false,
            stampText: 'NIEDERLAGE',
            summary: 'Dein Trupp wurde im Kampf überrannt!',
          });
        }
        return;
      }
      finishBattle({
        won: Boolean(didWin),
        caught: false,
        defeatedWild: mode === 'wild' && Boolean(didWin),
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
