// Project Love Fighter v1.4 – Love Worms 2.5
// Bigger destructible maps (1280x600 with smooth camera & overview toggle),
// jumping & backflip physics, close-range melee ONLY for fists/melee weapons (NO shooting fists!),
// golden sky weapon crate drops, and fully customizable P1/P2 controls.

import { getGameBindings, normalizeKey, formatKeyLabel, openKeybindingsModal, isRebindingOpen } from './keybindings.js';
import { POKEMON_CATALOG, drawPokemonSprite } from '../core/pokemonSystem.js';
import { mountReadyOverlay } from '../ui/readyOverlay.js';

const WORLD_W = 1280;
const WORLD_H = 600;
const WATER_Y = 562;
const VIEW_W = 920;
const VIEW_H = 500;
const GRAVITY = 560;
const STEP_BUDGET = 120;

const MELEE_WEAPONS = new Set(['faust', 'schlagring', 'handtasche', 'holzhammer', 'katana']);

const RANGED_DROP_POOL = [
  'paintball',
  'pistole',
  'verbogene_schrotflinte',
  'pump_schrotflinte',
  'uzi',
  'tommy_gun',
  'sturmgewehr',
  'gewehr',
  'flammenwerfer',
  'rpg',
];

const ARENAS = [
  {
    id: 'isar_bruecke',
    badge: '🌉 Isar-Doppelbrücke & Wehranlage',
    waterLabel: ' in die reißende Isar-Wehranlage',
    waterDeep: '#0284c7',
    waterCrest: '#38bdf8',
    leftSpawnXs: [110, 195, 310, 410],
    rightSpawnXs: [1170, 1085, 970, 870],
  },
  {
    id: 'stammstrecke',
    badge: '🏗️ Großbaustelle Stammstrecke',
    waterLabel: ' in die geflutete Baugrube',
    waterDeep: '#0e7490',
    waterCrest: '#22d3ee',
    leftSpawnXs: [110, 220, 360, 460],
    rightSpawnXs: [1170, 1060, 920, 820],
  },
  {
    id: 'olympiapark',
    badge: '⛺ Olympiapark-Terrassen & Zeltdach',
    waterLabel: ' in den Olympiasee',
    waterDeep: '#0369a1',
    waterCrest: '#38bdf8',
    leftSpawnXs: [130, 250, 390, 500],
    rightSpawnXs: [1150, 1030, 890, 780],
  },
  {
    id: 'alpen_schlucht',
    badge: '⛰️ Alpen-Felsenschlucht & Adlerhorst',
    waterLabel: ' in den eisigen Gebirgsbach',
    waterDeep: '#075985',
    waterCrest: '#7dd3fc',
    leftSpawnXs: [120, 240, 360, 460],
    rightSpawnXs: [1160, 1040, 920, 820],
  },
  {
    id: 'hafen_container',
    badge: '🚢 Hafen-Container-Labyrinth',
    waterLabel: ' ins tiefe Hafenbecken',
    waterDeep: '#1e3a8a',
    waterCrest: '#60a5fa',
    leftSpawnXs: [150, 280, 400, 490],
    rightSpawnXs: [1130, 1000, 880, 790],
  },
  {
    id: 'heidelberg_ruine',
    badge: '🏰 Heidelberger Schloss-Ruine',
    waterLabel: ' in den Neckar-Schlossgraben',
    waterDeep: '#0f766e',
    waterCrest: '#2dd4bf',
    leftSpawnXs: [125, 225, 340, 460],
    rightSpawnXs: [1155, 1055, 940, 820],
  },
];

const CRATE_DEFS = [
  { kind: 'weapon', emoji: '🔫', shortLabel: 'Waffen-Kiste', bannerTitle: '📦 WAFFEN-KISTE EINGESAMMELT!', bannerSub: '3 Schuss Fernwaffe geladen!', boxColor: '#f59e0b', accentColor: '#fef08a' },
  { kind: 'heal', emoji: '❤️', shortLabel: 'Heilpaket (+35 HP)', bannerTitle: '🎁 HEILPAKET!', bannerSub: '+35 HP Sofort-Heilung!', boxColor: '#dc2626', accentColor: '#fecaca' },
  { kind: 'double_dmg', emoji: '💥', shortLabel: 'Doppel-Wumms (2×)', bannerTitle: '🎁 DOPPEL-WUMMS!', bannerSub: '2× Schaden im nächsten Zug!', boxColor: '#ea580c', accentColor: '#fde047' },
  { kind: 'airstrike', emoji: '🧨', shortLabel: 'Luftschlag (3×)', bannerTitle: '🎁 LUFTSCHLAG!', bannerSub: '3 Mini-Granaten auf die Gegnerseite!', boxColor: '#7c2d12', accentColor: '#fb923c' },
  { kind: 'shield', emoji: '🛡️', shortLabel: 'Schutzschild', bannerTitle: '🎁 SCHUTZSCHILD!', bannerSub: 'Halbiert den nächsten Treffer!', boxColor: '#0284c7', accentColor: '#bae6fd' },
  { kind: 'cash', emoji: '💶', shortLabel: 'Geldkoffer (+450 €)', bannerTitle: '🎁 GELDKOFFER!', bannerSub: '+450 € Siegprämie!', boxColor: '#15803d', accentColor: '#bbf7d0' },
];

const MAX_ROUNDS = 24;

const NPC_FACTIONS = [
  { id: 'bloods', name: 'Bloods-Trupp', color: '#dc2626', accent: '#fca5a5', tag: 'BLD', hat: 'bandana', suit: '#7f1d1d', skin: '#c68642' },
  { id: 'sek', name: 'SEK-Polizei', color: '#2563eb', accent: '#93c5fd', tag: 'SEK', hat: 'helmet', suit: '#1e3a8a', skin: '#e0ac69' },
  { id: 'omas', name: 'Wütende Omas', color: '#ec4899', accent: '#fbcfe8', tag: 'OMA', hat: 'hairnet', suit: '#831843', skin: '#f5d0c5' },
  { id: 'trump', name: 'Trump-Entourage', color: '#f59e0b', accent: '#fef08a', tag: 'TRM', hat: 'quiff', suit: '#1e293b', skin: '#f1c27d' },
  { id: 'wiesn', name: 'Wiesn-Pumper', color: '#10b981', accent: '#a7f3d0', tag: 'WSN', hat: 'tracht', suit: '#065f46', skin: '#eab676' },
];

function pickNpcFactions(count = 2) {
  const pool = [...NPC_FACTIONS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

let lastArenaId = null;
function pickArena() {
  const pool = ARENAS.filter((a) => a.id !== lastArenaId);
  const arena = pool[Math.floor(Math.random() * pool.length)] || ARENAS[0];
  lastArenaId = arena.id;
  return arena;
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function isMeleeWeapon(wpnId) {
  return !wpnId || MELEE_WEAPONS.has(wpnId);
}

function hasRangedWeapon(fighter, weaponsCatalog) {
  for (const wid of fighter.usableWeapons) {
    if (!isMeleeWeapon(wid) && weaponsCatalog[wid]) {
      const crateCnt = fighter.crateAmmo[wid];
      if (crateCnt === undefined || crateCnt > 0) return true;
    }
  }
  return false;
}

export function launchLoveWorms(container, starterId, prolloPlayer, mausiPlayer, twoPlayerInit, deps, onFinish) {
  const { weaponsCatalog, weaponOrder, weaponImages, showBriefing, sound, drawCloud } = deps;
  let cleanupGame = null;
  let destroyed = false;

  const bInit = getGameBindings('love_worms');
  const closeBrief = showBriefing(
    container,
    {
      title: '💥 KAIMAUER-KRACH: VERTEIDIGE DEIN REVIER MIT DER BAZOOKA!',
      subtitle: `1280×600 Zerstörbare Welten · 4-Fraktionen-Artillerie-Chaos · Fallschirm-Waffen-Kisten!`,
      icon: '🎯',
      goal: 'Besiege dein Gegenüber und <strong>2 zufällige NPC-Gangs</strong> in einer <strong>riesigen zerstörbaren Arena</strong>! <strong>Wichtig:</strong> <em>Fäuste &amp; Nahkampfwaffen können NICHT schießen</em> – spring oder lauf nah ran für einen harten Schwinger ODER schnapp dir eine <strong>🔫 Waffen-Kiste vom Himmel</strong>!',
      controls: [
        `<strong>P1:</strong> <strong>${formatKeyLabel(bInit.p1.left)}/${formatKeyLabel(bInit.p1.right)}</strong> Laufen · <strong>${formatKeyLabel(bInit.p1.aimUp)}/${formatKeyLabel(bInit.p1.aimDown)}</strong> Winkel · <strong>${formatKeyLabel(bInit.p1.jump)}</strong> Sprung · <strong>${formatKeyLabel(bInit.p1.backflip)}</strong> Salto · <strong>${formatKeyLabel(bInit.p1.fire)}</strong> Feuer / Schlag`,
        `<strong>P2 (2P):</strong> <strong>${formatKeyLabel(bInit.p2.left)}/${formatKeyLabel(bInit.p2.right)}</strong> Laufen · <strong>${formatKeyLabel(bInit.p2.aimUp)}/${formatKeyLabel(bInit.p2.aimDown)}</strong> Winkel · <strong>${formatKeyLabel(bInit.p2.jump)}</strong> Sprung · <strong>${formatKeyLabel(bInit.p2.backflip)}</strong> Salto · <strong>${formatKeyLabel(bInit.p2.fire)}</strong> Feuer / Schlag`,
        '<strong>🔭 Karte-Button:</strong> Komplett-Übersicht der großen Arena · <strong>⌨️ Steuerung:</strong> Alle Tasten frei anpassbar!',
      ],
      risk: 'Falle nicht ins Wasser! Kisten lassen sich sowohl durch Einsammeln (Laufen/Springen) als auch durch Beschuss öffnen.',
      accentColor: '#ec4899',
    },
    () => {
      if (!destroyed) cleanupGame = startWormsMatch();
    }
  );

  function startWormsMatch() {
    const arena = pickArena();
    let twoPlayer = Boolean(twoPlayerInit);
    let activeIdx = starterId === 'prollo' ? 0 : 1;
    let turnNum = 0;
    let roundNum = 1;
    let stepsLeft = STEP_BUDGET;
    let selectedWpn = 'faust';
    let wind = Math.round((Math.random() - 0.5) * 90);
    let charging = false;
    let chargePower = 58;
    let phase = 'aim'; // aim | flight | ai_think | done
    let statusMsg = 'Geh/spring nah ran für Nahkampf ODER hol dir eine 🔫 Waffen-Kiste vom Himmel!';
    let overviewZoom = false;
    let finished = false;
    let aiTimeout = null;
    let aiSafetyTimeout = null;
    let endTimeout = null;
    let flightTimer = 0;
    let rafId = 0;
    let lastTime = performance.now();

    let projectiles = [];
    let crates = [];
    let smokeTrail = [];
    let blasts = [];
    let particles = [];
    let banner = null;
    let cashBonus = { prollo: 0, mausi: 0, npc_gang_1: 0, npc_gang_2: 0 };
    const held = new Set();
    const starterObj = starterId === 'mausi' ? mausiPlayer : prolloPlayer;
    const otherObj = starterId === 'mausi' ? prolloPlayer : mausiPlayer;
    const rawPokeList =
      (Array.isArray(starterObj?.activePokemon) && starterObj.activePokemon.length > 0 ? starterObj.activePokemon : null) ??
      (Array.isArray(otherObj?.activePokemon) && otherObj.activePokemon.length > 0 ? otherObj.activePokemon : null) ??
      deps?.activePokemon ??
      (typeof window !== 'undefined' ? window.__PLF_ACTIVE_POKEMON__ : null) ??
      [];
    const activePokeIds = (Array.isArray(rawPokeList) ? rawPokeList : []).filter((id) => Boolean(POKEMON_CATALOG[id]));
    let pokeUses = 2;
    let pokeCooldownTurns = 0;
    let pokeUseIdx = 0;
    let pokeFlash = null;
    let readyOverlay = null;

    // Camera state
    let camX = (WORLD_W - VIEW_W) / 2;
    let camY = WORLD_H - VIEW_H;

    // Terrain bitmap + canvas
    const mask = new Uint8Array(WORLD_W * WATER_Y);
    const terCanvas = document.createElement('canvas');
    terCanvas.width = WORLD_W;
    terCanvas.height = WORLD_H;
    const tCtx = terCanvas.getContext('2d');

    function setRectMask(x, y, w, h, val) {
      const x0 = Math.max(0, Math.floor(x));
      const x1 = Math.min(WORLD_W, Math.ceil(x + w));
      const y0 = Math.max(0, Math.floor(y));
      const y1 = Math.min(WATER_Y, Math.ceil(y + h));
      for (let yy = y0; yy < y1; yy++) {
        const row = yy * WORLD_W;
        for (let xx = x0; xx < x1; xx++) mask[row + xx] = val;
      }
    }

    function carveEllipse(cx, cy, rx, ry) {
      const x0 = Math.max(0, Math.floor(cx - rx));
      const x1 = Math.min(WORLD_W - 1, Math.ceil(cx + rx));
      const y0 = Math.max(0, Math.floor(cy - ry));
      const y1 = Math.min(WATER_Y - 1, Math.ceil(cy + ry));
      for (let yy = y0; yy <= y1; yy++) {
        const dy = (yy - cy) / ry;
        const row = yy * WORLD_W;
        for (let xx = x0; xx <= x1; xx++) {
          const dx = (xx - cx) / rx;
          if (dx * dx + dy * dy <= 1) mask[row + xx] = 0;
        }
      }
      tCtx.save();
      tCtx.globalCompositeOperation = 'destination-out';
      tCtx.beginPath();
      tCtx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      tCtx.fill();
      tCtx.globalCompositeOperation = 'source-atop';
      tCtx.strokeStyle = '#141c27';
      tCtx.lineWidth = 3.5;
      tCtx.beginPath();
      tCtx.ellipse(cx, cy, rx + 1, ry + 1, 0, 0, Math.PI * 2);
      tCtx.stroke();
      tCtx.restore();
    }

    function drawHill(xStart, xEnd, fn, theme) {
      const x0 = Math.max(0, Math.floor(xStart));
      const x1 = Math.min(WORLD_W - 1, Math.ceil(xEnd));
      for (let xx = x0; xx <= x1; xx++) {
        const top = Math.max(95, Math.min(WATER_Y, Math.round(fn(xx))));
        if (top >= WATER_Y) continue;
        for (let yy = top; yy < WATER_Y; yy++) mask[yy * WORLD_W + xx] = 1;
        const h = WATER_Y - top;
        const waveA = Math.round(Math.sin(xx * 0.055) * 4);
        const waveB = Math.round(Math.cos(xx * 0.09 + 1.1) * 3);
        const strataShift = Math.round(Math.sin(xx * 0.032) * 8);
        if (theme === 'grass') {
          // Deep Bavarian limestone rock base
          tCtx.fillStyle = '#5c6672'; tCtx.fillRect(xx, top, 1.5, h);
          if (h > 44) {
            // Angled limestone strata bands
            for (let sy = top + 38 + strataShift; sy < WATER_Y; sy += 22) {
              tCtx.fillStyle = ((sy + xx) % 44 < 20) ? '#7c8794' : '#4a5461';
              tCtx.fillRect(xx, sy, 1.5, Math.min(9, WATER_Y - sy));
              if (xx % 9 === 0 && sy + 11 < WATER_Y) {
                tCtx.fillStyle = '#cbd5e1';
                tCtx.fillRect(xx, sy + 1, 2.5, 2);
              }
            }
            tCtx.fillStyle = '#9aa5b1';
            tCtx.fillRect(xx, top + 38 + waveB, 1.5, Math.min(6, Math.max(0, h - 38)));
          }
          // Subsoil / ochre clay band
          if (h > 18) {
            tCtx.fillStyle = '#7c4d2b';
            tCtx.fillRect(xx, top + 16, 1.5, Math.min(24 + waveB, h - 16));
          }
          // Rich dark topsoil layer
          tCtx.fillStyle = '#4a2b14';
          tCtx.fillRect(xx, top + 10, 1.5, Math.min(10 + Math.abs(waveA % 4), Math.max(0, h - 10)));
          // Lush grass turf top strip + bright rim highlight
          tCtx.fillStyle = '#15803d';
          tCtx.fillRect(xx, top + 3, 1.5, Math.min(10 + Math.max(0, waveA % 3), Math.max(0, h - 3)));
          tCtx.fillStyle = '#22c55e';
          tCtx.fillRect(xx, top + 3, 1.5, Math.min(6, Math.max(0, h - 3)));
          tCtx.fillStyle = '#86efac';
          tCtx.fillRect(xx, top + 3, 1.5, Math.min(2.5, Math.max(0, h - 3)));
          if (xx % 13 === 0 && h > 10) {
            tCtx.fillStyle = '#4ade80';
            tCtx.fillRect(xx, top + 8, 2, 4);
          }
        } else if (theme === 'concrete') {
          tCtx.fillStyle = '#334155'; tCtx.fillRect(xx, top, 1.5, h);
          if (h > 22) {
            for (let sy = top + 18; sy < WATER_Y; sy += 28) {
              tCtx.fillStyle = (sy % 56 < 28) ? '#475569' : '#263345';
              tCtx.fillRect(xx, sy, 1.5, Math.min(12, WATER_Y - sy));
            }
            tCtx.fillStyle = '#64748b'; tCtx.fillRect(xx, top + 9, 1.5, Math.min(14, h - 9));
          }
          tCtx.fillStyle = Math.floor((xx + Math.sin(xx * 0.01) * 4) / 14) % 2 === 0 ? '#facc15' : '#1e293b';
          tCtx.fillRect(xx, top + 3, 1.5, Math.min(7, Math.max(0, h - 3)));
        } else if (theme === 'granite') {
          tCtx.fillStyle = '#334155'; tCtx.fillRect(xx, top, 1.5, h);
          for (let sy = top + 16 + strataShift; sy < WATER_Y; sy += 24) {
            tCtx.fillStyle = (sy + xx) % 30 < 14 ? '#475569' : '#64748b';
            tCtx.fillRect(xx, sy, 1.5, Math.min(11, WATER_Y - sy));
          }
          tCtx.fillStyle = '#cbd5e1'; tCtx.fillRect(xx, top + 3, 1.5, Math.min(8, Math.max(0, h - 3)));
          tCtx.fillStyle = '#f8fafc'; tCtx.fillRect(xx, top + 3, 1.5, Math.min(3, Math.max(0, h - 3)));
        } else {
          // Sandstone / warm terracotta limestone strata
          tCtx.fillStyle = '#6d2e1b'; tCtx.fillRect(xx, top, 1.5, h);
          if (h > 20) {
            for (let sy = top + 18 + strataShift; sy < WATER_Y; sy += 20) {
              tCtx.fillStyle = (sy % 40 < 20) ? '#9a3412' : '#7c2d12';
              tCtx.fillRect(xx, sy, 1.5, Math.min(10, WATER_Y - sy));
            }
            tCtx.fillStyle = '#b45309'; tCtx.fillRect(xx, top + 10, 1.5, Math.min(10, h - 10));
          }
          tCtx.fillStyle = '#4d7c0f'; tCtx.fillRect(xx, top + 3, 1.5, Math.min(8, Math.max(0, h - 3)));
          tCtx.fillStyle = '#a3e635'; tCtx.fillRect(xx, top + 3, 1.5, Math.min(3, Math.max(0, h - 3)));
        }
        // Crisp #090d16 comic ink top outline
        tCtx.fillStyle = '#090d16'; tCtx.fillRect(xx, top, 1.5, Math.min(3.5, h));
      }
    }

    function drawPlatform(x, y, w, h, kind) {
      setRectMask(x, y, w, h, 1);
      tCtx.save();
      if (kind === 'stone_bridge' || kind === 'sandstone_wall') {
        const isSand = kind === 'sandstone_wall';
        tCtx.fillStyle = isSand ? '#9f3a28' : '#7f8c9b';
        tCtx.fillRect(x, y, w, h);
        tCtx.fillStyle = isSand ? '#c85a3a' : '#cbd5e1';
        tCtx.fillRect(x, y, w, Math.min(8, h));
        tCtx.fillStyle = isSand ? '#fde68a' : '#f1f5f9';
        tCtx.fillRect(x, y + 1, w, Math.min(2.5, h));
        tCtx.strokeStyle = 'rgba(9,13,22,0.42)';
        tCtx.lineWidth = 1.6;
        for (let yy = y + 9; yy < y + h; yy += 11) { tCtx.beginPath(); tCtx.moveTo(x, yy); tCtx.lineTo(x + w, yy); tCtx.stroke(); }
        for (let xx = x + 16; xx < x + w; xx += 24) { tCtx.beginPath(); tCtx.moveTo(xx, y); tCtx.lineTo(xx, y + h); tCtx.stroke(); }
      } else if (kind === 'iron_bridge') {
        tCtx.fillStyle = '#1e5b4f'; tCtx.fillRect(x, y, w, h);
        tCtx.fillStyle = '#2dd4bf'; tCtx.fillRect(x, y, w, 4);
        tCtx.strokeStyle = '#090d16'; tCtx.lineWidth = 1.8;
        for (let xx = x + 6; xx < x + w - 6; xx += 20) {
          tCtx.beginPath(); tCtx.moveTo(xx, y + 2); tCtx.lineTo(xx + 15, y + h - 2);
          tCtx.moveTo(xx + 15, y + 2); tCtx.lineTo(xx, y + h - 2); tCtx.stroke();
        }
      } else if (kind === 'girder_yellow' || kind === 'girder_red') {
        const main = kind === 'girder_yellow' ? '#eab308' : '#dc2626';
        const hi = kind === 'girder_yellow' ? '#fef08a' : '#fca5a5';
        tCtx.fillStyle = main; tCtx.fillRect(x, y, w, h);
        tCtx.fillStyle = hi; tCtx.fillRect(x, y + 1, w, 4);
        tCtx.strokeStyle = '#090d16'; tCtx.lineWidth = 2;
        for (let xx = x + 8; xx < x + w - 10; xx += 18) {
          tCtx.beginPath(); tCtx.moveTo(xx, y + 3); tCtx.lineTo(xx + 13, y + h - 3); tCtx.lineTo(xx + 18, y + 3); tCtx.stroke();
        }
      } else if (kind === 'acrylic_canopy') {
        tCtx.fillStyle = '#0284c7'; tCtx.fillRect(x, y, w, h);
        tCtx.fillStyle = '#bae6fd'; tCtx.fillRect(x, y, w, 5);
        tCtx.fillStyle = '#f8fafc';
        for (let xx = x + 14; xx < x + w - 14; xx += 32) tCtx.fillRect(xx, y + 2, 12, h - 4);
      } else if (kind === 'rock_ledge') {
        tCtx.fillStyle = '#475569'; tCtx.fillRect(x, y, w, h);
        tCtx.fillStyle = '#94a3b8'; tCtx.fillRect(x, y, w, 6);
        tCtx.fillStyle = '#e2e8f0'; tCtx.fillRect(x, y, w, 3);
      } else {
        const colors = {
          container_red: ['#dc2626', '#991b1b'],
          container_blue: ['#2563eb', '#1e40af'],
          container_amber: ['#d97706', '#92400e'],
          container_teal: ['#0d9488', '#115e59'],
        }[kind] || ['#2563eb', '#1e40af'];
        tCtx.fillStyle = colors[0]; tCtx.fillRect(x, y, w, h);
        tCtx.fillStyle = colors[1];
        for (let xx = x + 7; xx < x + w - 7; xx += 12) tCtx.fillRect(xx, y + 5, 5, h - 10);
        tCtx.fillStyle = 'rgba(255,255,255,0.28)'; tCtx.fillRect(x + 2, y + 2, w - 4, 4);
      }
      tCtx.strokeStyle = '#090d16'; tCtx.lineWidth = 3;
      tCtx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      tCtx.restore();
    }

    // Build larger 1280x600 arenas
    if (arena.id === 'isar_bruecke') {
      drawHill(0, 420, (x) => 388 - Math.sin(x * 0.012) * 28, 'grass');
      drawHill(860, 1279, (x) => 388 - Math.cos((x - 860) * 0.012) * 28, 'grass');
      drawPlatform(360, 410, 560, 42, 'stone_bridge');
      carveEllipse(470, 452, 54, 28);
      carveEllipse(640, 452, 64, 32);
      carveEllipse(810, 452, 54, 28);
      drawPlatform(270, 268, 740, 20, 'iron_bridge');
      drawPlatform(470, 175, 340, 18, 'stone_bridge');
    } else if (arena.id === 'stammstrecke') {
      drawHill(0, 390, (x) => 395 - (x < 190 ? 28 : 0), 'concrete');
      drawHill(560, 720, () => 440, 'concrete');
      drawHill(890, 1279, (x) => 395 - (x > 1090 ? 28 : 0), 'concrete');
      drawPlatform(260, 300, 270, 18, 'girder_red');
      drawPlatform(750, 300, 270, 18, 'girder_red');
      drawPlatform(430, 198, 420, 20, 'girder_yellow');
    } else if (arena.id === 'olympiapark') {
      drawHill(0, 560, (x) => 425 - Math.sin((x / 560) * Math.PI) * 105, 'grass');
      drawHill(720, 1279, (x) => 425 - Math.sin(((x - 720) / 560) * Math.PI) * 105, 'grass');
      drawPlatform(300, 265, 220, 18, 'acrylic_canopy');
      drawPlatform(520, 185, 240, 18, 'acrylic_canopy');
      drawPlatform(760, 270, 220, 18, 'acrylic_canopy');
    } else if (arena.id === 'alpen_schlucht') {
      drawHill(0, 510, (x) => 360 + Math.sin(x * 0.025) * 20 + (x > 400 ? (x - 400) * 0.42 : 0), 'granite');
      drawHill(770, 1279, (x) => 360 + Math.cos(x * 0.025) * 20 + (x < 880 ? (880 - x) * 0.42 : 0), 'granite');
      drawPlatform(270, 260, 260, 22, 'rock_ledge');
      drawPlatform(750, 260, 260, 22, 'rock_ledge');
      drawPlatform(490, 178, 300, 26, 'stone_bridge');
      carveEllipse(640, 204, 65, 14);
    } else if (arena.id === 'hafen_container') {
      drawHill(0, 540, () => 475, 'concrete');
      drawHill(740, 1279, () => 475, 'concrete');
      drawPlatform(510, 458, 260, 18, 'iron_bridge');
      drawPlatform(100, 415, 200, 60, 'container_red');
      drawPlatform(320, 415, 195, 60, 'container_amber');
      drawPlatform(190, 322, 240, 48, 'container_blue');
      drawPlatform(390, 228, 220, 40, 'container_teal');
      drawPlatform(765, 415, 195, 60, 'container_teal');
      drawPlatform(980, 415, 200, 60, 'container_blue');
      drawPlatform(850, 322, 240, 48, 'container_red');
      drawPlatform(670, 228, 220, 40, 'container_amber');
    } else {
      drawHill(0, 435, (x) => (x < 225 ? 395 : 440), 'sandstone');
      drawHill(565, 715, () => 485, 'sandstone');
      drawHill(845, 1279, (x) => (x > 1055 ? 395 : 440), 'sandstone');
      drawPlatform(395, 345, 490, 42, 'sandstone_wall');
      carveEllipse(505, 387, 48, 26);
      carveEllipse(640, 387, 54, 28);
      carveEllipse(775, 387, 48, 26);
      for (let xx = 410; xx < 870; xx += 52) drawPlatform(xx, 336, 24, 9, 'sandstone_wall');
      drawPlatform(135, 258, 225, 22, 'sandstone_wall');
      drawPlatform(920, 258, 225, 22, 'sandstone_wall');
      drawPlatform(530, 195, 220, 22, 'sandstone_wall');
    }

    function isSolid(x, y) {
      const ix = Math.round(x);
      const iy = Math.round(y);
      if (ix < 0 || ix >= WORLD_W || iy < 0 || iy >= WATER_Y) return false;
      return mask[iy * WORLD_W + ix] === 1;
    }

    function hasHeadroom(x, footY) {
      for (let d = 2; d <= 22; d++) {
        const yy = footY - d;
        if (yy >= 0 && yy < WATER_Y && mask[yy * WORLD_W + x] === 1) return false;
      }
      return true;
    }

    function findGroundY(x, fromY) {
      const ix = Math.max(18, Math.min(WORLD_W - 18, Math.round(x)));
      const sy = Math.max(24, Math.round(fromY));
      for (let yy = sy; yy < WATER_Y; yy++) {
        if (mask[yy * WORLD_W + ix] === 1 && hasHeadroom(ix, yy)) return yy;
      }
      return WATER_Y + 18;
    }

    function getSurfaceYs(x) {
      const ix = Math.max(24, Math.min(WORLD_W - 24, Math.round(x)));
      const ys = [];
      for (let yy = 50; yy < WATER_Y - 10; yy++) {
        if (mask[yy * WORLD_W + ix] === 1 && mask[(yy - 1) * WORLD_W + ix] === 0 && hasHeadroom(ix, yy)) {
          ys.push(yy);
          yy += 22;
        }
      }
      return ys;
    }

    function pickSpawn(xs) {
      const shuffled = [...xs].sort(() => Math.random() - 0.5);
      for (const xBase of shuffled) {
        const x = xBase + Math.floor((Math.random() - 0.5) * 28);
        const ys = getSurfaceYs(x);
        if (ys.length > 0) return { x, y: ys[Math.floor(Math.random() * ys.length)] - 14 };
      }
      const fx = xs[0] ?? 180;
      return { x: fx, y: findGroundY(fx, 40) - 14 };
    }

    function hasSolidFooting(x, footY, halfW = 14) {
      for (let ox = -halfW; ox <= halfW; ox += 4) {
        if (!isSolid(x + ox, footY) && !isSolid(x + ox, footY + 1)) return false;
      }
      return true;
    }

    function pickNpcSpawn(xMin, xMax, existing) {
      const candidates = [];
      for (let xx = Math.round(xMin); xx <= Math.round(xMax); xx += 16) {
        const ys = getSurfaceYs(xx);
        for (const sy of ys) {
          // Elevated solid platform well above water
          if (sy < 110 || sy > WATER_Y - 72) continue;
          if (!hasSolidFooting(xx, sy, 14)) continue;
          candidates.push({ x: xx, y: sy - 14 });
        }
      }
      for (const minDist of [92, 56]) {
        const filtered = candidates.filter((c) => existing.every((e) => Math.hypot(c.x - e.x, c.y - e.y) >= minDist));
        if (filtered.length > 0) {
          // Slight preference for elevated upper-mid platforms
          filtered.sort((a, b) => (a.y + Math.random() * 140) - (b.y + Math.random() * 140));
          return filtered[0];
        }
      }
      // Guaranteed elevated platform safety net inside mid-arena bounds
      const platW = 96;
      const platX = Math.max(360, Math.min(WORLD_W - 360 - platW, Math.round((xMin + xMax) / 2 - platW / 2)));
      const platY = existing.some((e) => Math.abs(e.x - (platX + platW / 2)) < 90 && e.y < 320) ? 236 : 290;
      drawPlatform(platX, platY, platW, 18, 'stone_bridge');
      return { x: platX + platW / 2, y: platY - 14 };
    }

    function buildUsable(pl) {
      const set = new Set(['faust']);
      for (const wid of pl.weapons || []) {
        const def = weaponsCatalog[wid];
        if (def && (pl.stats?.hirn ?? 0) >= (def.minHirn ?? 0)) set.add(wid);
      }
      return set;
    }

    function pickBestWeapon(f) {
      const rev = [...weaponOrder].reverse();
      // Prefer ranged weapon with ammo
      for (const wid of rev) {
        if (f.usableWeapons.has(wid) && !isMeleeWeapon(wid)) {
          if (f.crateAmmo[wid] === undefined || f.crateAmmo[wid] > 0) return wid;
        }
      }
      for (const wid of rev) {
        if (f.usableWeapons.has(wid)) return wid;
      }
      return 'faust';
    }

    const pHp = 100 + Math.round((prolloPlayer.stats?.kraft ?? 30) * 0.35);
    const mHp = 100 + Math.round((mausiPlayer.stats?.kraft ?? 30) * 0.35);
    const pSp = pickSpawn(arena.leftSpawnXs);
    const mSp = pickSpawn(arena.rightSpawnXs);

    // Preserve unarmed-only melee rule faithfully when launchWormsUnarmedTest launches with only fists
    const isUnarmedOnlyMatch =
      (!Array.isArray(prolloPlayer.weapons) || prolloPlayer.weapons.every((w) => isMeleeWeapon(w))) &&
      (!Array.isArray(mausiPlayer.weapons) || mausiPlayer.weapons.every((w) => isMeleeWeapon(w)));

    const chosenNpcFactions = pickNpcFactions(2);
    const validRangedPool = RANGED_DROP_POOL.filter((id) => weaponsCatalog[id]);
    const npc1Sp = pickNpcSpawn(380, 610, [pSp, mSp]);
    const npc2Sp = pickNpcSpawn(670, 900, [pSp, mSp, npc1Sp]);

    function makeNpcFighter(id, faction, sp, facing) {
      const usableWeapons = new Set(['faust']);
      const crateAmmo = {};
      if (!isUnarmedOnlyMatch && validRangedPool.length > 0) {
        const rolled = validRangedPool[Math.floor(Math.random() * validRangedPool.length)];
        usableWeapons.add(rolled);
        crateAmmo[rolled] = 6;
      }
      const maxHp = 85;
      return {
        id,
        label: faction.name,
        factionTag: faction.tag,
        factionHat: faction.hat,
        factionSuit: faction.suit,
        factionSkin: faction.skin,
        factionAccent: faction.accent,
        isNpc: true,
        x: sp.x,
        y: sp.y,
        vx: 0,
        vy: 0,
        onGround: true,
        hp: maxHp,
        maxHp,
        aimDeg: facing === 1 ? 46 : 134,
        facing,
        color: faction.color,
        usableWeapons,
        crateAmmo,
        walkPhase: 0,
        hasShield: false,
        doubleDmgQueued: false,
        doubleDmgActive: false,
      };
    }

    const fighters = [
      {
        id: 'prollo', label: prolloPlayer.shortName || 'Prollo', factionTag: 'P1', isNpc: false, x: pSp.x, y: pSp.y, vx: 0, vy: 0, onGround: true,
        hp: pHp, maxHp: pHp, aimDeg: 42, facing: 1, color: '#f59e0b',
        usableWeapons: buildUsable(prolloPlayer), crateAmmo: {},
        walkPhase: 0, hasShield: false, doubleDmgQueued: false, doubleDmgActive: false,
      },
      {
        id: 'mausi', label: mausiPlayer.shortName || 'Mausi', factionTag: 'P2', isNpc: false, x: mSp.x, y: mSp.y, vx: 0, vy: 0, onGround: true,
        hp: mHp, maxHp: mHp, aimDeg: 138, facing: -1, color: '#ec4899',
        usableWeapons: buildUsable(mausiPlayer), crateAmmo: {},
        walkPhase: 0, hasShield: false, doubleDmgQueued: false, doubleDmgActive: false,
      },
      makeNpcFighter('npc_gang_1', chosenNpcFactions[0], npc1Sp, 1),
      makeNpcFighter('npc_gang_2', chosenNpcFactions[1], npc2Sp, -1),
    ];

    const clouds = [
      { x: 140, y: 78, scale: 1.0, speed: 0.2 },
      { x: 480, y: 62, scale: 1.18, speed: 0.28 },
      { x: 840, y: 84, scale: 0.92, speed: 0.24 },
      { x: 1120, y: 68, scale: 1.04, speed: 0.18 },
    ];

    function spawnCrate(forceWeapon = false) {
      const aliveCrates = crates.filter((c) => !c.collected);
      if (!forceWeapon && aliveCrates.length >= 4) return;
      const eitherUnarmed = fighters.some((f) => !hasRangedWeapon(f, weaponsCatalog));
      let def;
      if (forceWeapon || (eitherUnarmed && Math.random() < 0.7)) {
        def = CRATE_DEFS[0]; // weapon crate!
      } else {
        def = CRATE_DEFS[Math.floor(Math.random() * CRATE_DEFS.length)];
      }
      let sx = 160 + Math.random() * (WORLD_W - 320);
      for (let i = 0; i < 24; i++) {
        const cx = 130 + Math.random() * (WORLD_W - 260);
        if (aliveCrates.every((c) => Math.abs(c.x - cx) > 120) && getSurfaceYs(cx).length > 0) {
          sx = cx;
          break;
        }
      }
      let wpnPayload = null;
      if (def.kind === 'weapon') {
        const valid = RANGED_DROP_POOL.filter((id) => weaponsCatalog[id]);
        wpnPayload = valid[Math.floor(Math.random() * valid.length)] || 'pistole';
      }
      crates.push({
        x: sx, y: -26, def, wpnPayload, landed: false, collected: false, swaySeed: Math.random() * Math.PI * 2,
      });
    }

    // Always guarantee weapon crates from the sky at start if either player only has fists/melee!
    if (!hasRangedWeapon(fighters[0], weaponsCatalog) || !hasRangedWeapon(fighters[1], weaponsCatalog)) {
      spawnCrate(true);
      spawnCrate(true);
    } else {
      spawnCrate(false);
    }

    selectedWpn = pickBestWeapon(fighters[activeIdx]);

    function renderHtml() {
      const b = getGameBindings('love_worms');
      const hasHostAbort = Boolean(container.closest('.modal-card')?.querySelector('.minigame-abort-bar'));
      container.innerHTML = `
        <div class="modal-header" style="padding:8px 14px; gap:10px; flex-wrap:wrap;">
          <div>
            <h2 style="font-size:17px; color:#fbbf24; margin:0;">💥 KAIMAUER-KRACH: VERTEIDIGE DEIN REVIER MIT DER BAZOOKA!</h2>
            <span id="wm-sub-hint" style="font-size:12px; color:var(--text-secondary);">
              1280×600 Arena · 4-Fraktionen-Artillerie · ${chosenNpcFactions[0].name} &amp; ${chosenNpcFactions[1].name}
            </span>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
            <button id="wm-overview-btn" class="btn" style="padding:4px 9px; font-size:12px;">🔭 Karte</button>
            <button id="wm-keys-btn" class="btn" style="padding:4px 9px; font-size:12px;">⌨️ Steuerung</button>
            <button id="wm-mode-btn" class="btn" style="padding:4px 9px; font-size:12px;">👥 Modus [M]: ${twoPlayer ? '2P Duell' : '1P vs KI'}</button>
            ${hasHostAbort ? '' : `<button type="button" id="wm-abort-btn" class="btn" style="padding:4px 9px; font-size:12px;">✕ EXIT [ESC]</button>`}
          </div>
        </div>
        <div class="modal-body" style="gap:7px; padding:9px 12px;">
          <div class="minigame-hud-bar" style="flex-direction:column; align-items:stretch; gap:6px; font-size:13.5px; font-weight:700;">
            <div id="wm-faction-strip" style="display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:6px;"></div>
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
              <span id="wm-turn">🎯 Am Zug</span>
              <div style="display:inline-flex; align-items:center; gap:7px;">
                <span id="wm-steps-label">👟 Schritte: 100%</span>
                <div style="width:86px; height:10px; background:#0f172a; border:1.5px solid #090d16; border-radius:999px; overflow:hidden;">
                  <div id="wm-steps-bar" style="width:100%; height:100%; background:#10b981;"></div>
                </div>
              </div>
              <span id="wm-wind" style="display:inline-flex; align-items:center; gap:6px; padding:3px 10px; border-radius:999px; background:#0f172a; border:2.5px solid #38bdf8; box-shadow:2px 2px 0 #090d16; color:#fef08a; font-size:12.5px; font-weight:900; letter-spacing:0.3px;">💨 Wind: 0</span>
            </div>
            <div id="wm-weapon-bar" style="display:flex; gap:4px; flex-wrap:wrap;"></div>
          </div>
          <div id="wm-stage" style="position:relative; width:100%; display:flex; justify-content:center;">
            <canvas id="wm-canvas" class="minigame-canvas" width="${VIEW_W}" height="${VIEW_H}" style="width:100%; max-width:${VIEW_W}px; aspect-ratio:${VIEW_W} / ${VIEW_H};"></canvas>
          </div>
          <div id="wm-end-bar" style="display:none; width:100%; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; padding:8px 14px; border-radius:10px; background:rgba(15,23,42,0.95); border:2.5px solid #fbbf24;"></div>
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
            <div style="display:flex; gap:5px; align-items:center; flex-wrap:wrap;">
              <button class="dpad-btn" id="wm-left" style="padding:5px 10px; font-size:14px;">◀</button>
              <button class="dpad-btn" id="wm-right" style="padding:5px 10px; font-size:14px;">▶</button>
              <button class="dpad-btn" id="wm-up" style="padding:5px 10px; font-size:14px;">▲</button>
              <button class="dpad-btn" id="wm-down" style="padding:5px 10px; font-size:14px;">▼</button>
              <button class="btn" id="wm-jump-btn" style="padding:5px 10px; font-size:12.5px;">🦘 Sprung [${formatKeyLabel(b.p1.jump)}]</button>
              <button class="btn" id="wm-backflip-btn" style="padding:5px 10px; font-size:12.5px;">🤸 Salto [${formatKeyLabel(b.p1.backflip)}]</button>
            </div>
            <div style="display:flex; gap:7px; align-items:center; flex-wrap:wrap;">
              ${activePokeIds.length > 0 ? `<button id="wm-poke-btn" class="btn btn-emerald" style="padding:6px 11px; font-size:12.5px; font-weight:800;">⚡ Pokémon-Assist [E] (${pokeUses}/2)</button>` : ''}
              <span style="font-size:13px; font-weight:700;">Kraft:</span>
              <input id="wm-power-range" type="range" min="20" max="100" value="${chargePower}" style="width:105px;" />
              <button id="wm-fire-btn" class="btn btn-coral" style="padding:6px 14px; font-size:14px; font-weight:800;">👊 / 🔥 [${formatKeyLabel(b.p1.fire)}]</button>
            </div>
          </div>
        </div>
      `;
    }
    renderHtml();

    const stageEl = container.querySelector('#wm-stage');
    const canvas = container.querySelector('#wm-canvas');
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(VIEW_W * dpr);
    canvas.height = Math.round(VIEW_H * dpr);
    readyOverlay = mountReadyOverlay(stageEl, {
      title: 'Kaimauer-Krach',
      badge: twoPlayer ? '2P + 2 NPC GANGS' : '4-FRAKTIONEN-CHAOS',
      playerColor: '#facc15',
      playerLabel: 'DEIN TEAM: GOLDENE HELME',
      accentColor: '#facc15',
      controls: [
        `${formatKeyLabel(bInit.p1.left)}/${formatKeyLabel(bInit.p1.right)} Laufen · ${formatKeyLabel(bInit.p1.aimUp)}/${formatKeyLabel(bInit.p1.aimDown)} Winkel`,
        `${formatKeyLabel(bInit.p1.jump)} Sprung · ${formatKeyLabel(bInit.p1.backflip)} Salto · ${formatKeyLabel(bInit.p1.fire)} Feuer / Schlag`,
        `Gangs: ${chosenNpcFactions[0].name} & ${chosenNpcFactions[1].name}`,
      ],
      onStart: () => {
        lastTime = performance.now();
      },
    });
    const elFactionStrip = container.querySelector('#wm-faction-strip');
    const elTurn = container.querySelector('#wm-turn');
    const elStepsLbl = container.querySelector('#wm-steps-label');
    const elStepsBar = container.querySelector('#wm-steps-bar');
    const elWind = container.querySelector('#wm-wind');
    const elMode = container.querySelector('#wm-mode-btn');
    const elOverview = container.querySelector('#wm-overview-btn');
    const elKeys = container.querySelector('#wm-keys-btn');
    const elPower = container.querySelector('#wm-power-range');
    const elFire = container.querySelector('#wm-fire-btn');
    const elPokeBtn = container.querySelector('#wm-poke-btn');
    const elWpnBar = container.querySelector('#wm-weapon-bar');
    const elJumpBtn = container.querySelector('#wm-jump-btn');
    const elBackBtn = container.querySelector('#wm-backflip-btn');

    function activeBindings() {
      const all = getGameBindings('love_worms');
      if (twoPlayer && activeIdx === 1) return all.p2;
      return all.p1;
    }

    function updateHud() {
      const f = fighters[activeIdx];
      if (!f.usableWeapons.has(selectedWpn) || (f.crateAmmo[selectedWpn] !== undefined && f.crateAmmo[selectedWpn] <= 0)) {
        selectedWpn = pickBestWeapon(f);
      }
      if (elFactionStrip) {
        elFactionStrip.innerHTML = fighters
          .map((ft, idx) => {
            const dead = ft.hp <= 0;
            const act = idx === activeIdx && !dead;
            const pctHp = Math.max(0, Math.min(100, Math.round((ft.hp / Math.max(1, ft.maxHp)) * 100)));
            const barColor = pctHp > 45 ? '#22c55e' : pctHp > 20 ? '#f59e0b' : '#ef4444';
            return `<div style="display:flex; flex-direction:column; gap:2px; padding:4px 7px; border-radius:7px; background:${dead ? 'rgba(15,23,42,0.5)' : 'rgba(15,23,42,0.92)'}; border:2px solid ${act ? '#fde047' : ft.color}; box-shadow:${act ? '0 0 0 1px #090d16, 2px 2px 0 #090d16' : '1px 1px 0 #090d16'}; opacity:${dead ? '0.45' : '1'};">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; font-size:11px; line-height:1.1;">
                <span style="display:inline-flex; align-items:center; gap:4px; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                  <span style="background:${ft.color}; color:#fff; border:1.5px solid #090d16; border-radius:4px; padding:0 4px; font-size:9.5px; font-weight:900; flex-shrink:0;">${ft.factionTag || '??'}</span>
                  <strong style="color:${act ? '#fef08a' : '#f8fafc'}; overflow:hidden; text-overflow:ellipsis;">${ft.label}</strong>
                </span>
                <span style="font-family:monospace; font-size:11px; font-weight:800; color:${dead ? '#94a3b8' : '#e2e8f0'}; flex-shrink:0;">${dead ? 'KO' : ft.hp}</span>
              </div>
              <div style="height:6px; background:#090d16; border-radius:999px; overflow:hidden; border:1px solid #334155;">
                <div style="width:${pctHp}%; height:100%; background:${dead ? '#475569' : barColor};"></div>
              </div>
            </div>`;
          })
          .join('');
      }

      const wDef = weaponsCatalog[selectedWpn] || weaponsCatalog.faust;
      const meleeTag = isMeleeWeapon(selectedWpn) ? ' (NAHKAMPF!)' : '';
      const ammoTxt = f.crateAmmo[selectedWpn] !== undefined ? ` [${f.crateAmmo[selectedWpn]}×]` : '';
      const flags = [];
      if (f.doubleDmgActive) flags.push('💥2×');
      if (f.hasShield) flags.push('🛡️');
      elTurn.textContent = `🎯 Rd.${roundNum}/${MAX_ROUNDS} · ${f.label}${flags.length ? ' ' + flags.join(' ') : ''} (${Math.round(f.aimDeg)}°) · ${wDef.emoji} ${wDef.shortName}${ammoTxt}${meleeTag}`;

      const pct = Math.max(0, Math.min(100, Math.round((stepsLeft / STEP_BUDGET) * 100)));
      elStepsLbl.textContent = `👟 Schritte: ${pct}%`;
      elStepsBar.style.width = `${pct}%`;
      elStepsBar.style.background = pct > 45 ? '#10b981' : pct > 15 ? '#f59e0b' : '#ef4444';
      const wDir = wind > 4 ? '▶▶' : wind < -4 ? '◀◀' : '●';
      const wCol = Math.abs(wind) >= 28 ? '#f97316' : Math.abs(wind) >= 12 ? '#facc15' : '#38bdf8';
      elWind.style.borderColor = wCol;
      elWind.textContent = `WIND ${wDir} ${Math.abs(wind)}`;

      const b = activeBindings();
      elJumpBtn.textContent = `🦘 Sprung [${formatKeyLabel(b.jump)}]`;
      elBackBtn.textContent = `🤸 Salto [${formatKeyLabel(b.backflip)}]`;
      elFire.textContent = isMeleeWeapon(selectedWpn)
        ? `👊 SCHLAG! [${formatKeyLabel(b.fire)}]`
        : `🔥 FEUER! [${formatKeyLabel(b.fire)}]`;
      if (elPokeBtn) {
        if (pokeUses <= 0) {
          elPokeBtn.disabled = true;
          elPokeBtn.textContent = '⚡ Assist leer (0/2)';
          elPokeBtn.className = 'btn';
        } else if (pokeCooldownTurns > 0) {
          elPokeBtn.disabled = true;
          elPokeBtn.textContent = `⏳ Assist (${pokeCooldownTurns} Rd. · ${pokeUses}/2)`;
          elPokeBtn.className = 'btn';
        } else {
          const nextId = activePokeIds[pokeUseIdx % activePokeIds.length];
          const pDef = POKEMON_CATALOG[nextId];
          elPokeBtn.disabled = false;
          elPokeBtn.textContent = `${pDef?.emoji || '⚡'} ${pDef?.name || 'Pokémon'}-Assist [E] (${pokeUses}/2)`;
          elPokeBtn.className = 'btn btn-emerald';
        }
      }

      // Weapon chip bar (compact: owned / dropped weapons only)
      const chips = [...f.usableWeapons].filter((wid) => {
        if (!weaponsCatalog[wid]) return false;
        if (f.crateAmmo[wid] !== undefined && f.crateAmmo[wid] <= 0) return false;
        return true;
      });
      elWpnBar.innerHTML = chips
        .map((wid, i) => {
          const d = weaponsCatalog[wid];
          const a = f.crateAmmo[wid] !== undefined ? ` (${f.crateAmmo[wid]}×)` : '';
          const act = wid === selectedWpn;
          const imgSrc = weaponImages?.[wid] || '';
          return `<button class="btn worms-wpn-chip ${act ? 'btn-amber' : ''}" data-wpn="${wid}" style="padding:3px 7px; font-size:12px; font-weight:700; display:inline-flex; align-items:center; gap:4px;">
            ${imgSrc ? `<img src="${imgSrc}" alt="" style="width:20px; height:14px; object-fit:cover; border-radius:2px;" />` : d.emoji}
            <span>${i < 9 ? `[${i + 1}] ` : ''}${d.shortName}${a}${isMeleeWeapon(wid) ? ' 👊' : ''}</span>
          </button>`;
        })
        .join('');
      elWpnBar.querySelectorAll('[data-wpn]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (phase !== 'aim') return;
          selectedWpn = btn.dataset.wpn;
          updateHud();
        });
      });
    }

    function getLivingFighters() {
      return fighters.filter((f) => f.hp > 0);
    }

    function pickNearestRival(att) {
      const rivals = fighters.filter((f) => f.hp > 0 && f.id !== att.id);
      if (rivals.length === 0) return null;
      rivals.sort((a, b) => Math.hypot(a.x - att.x, a.y - att.y) - Math.hypot(b.x - att.x, b.y - att.y));
      return rivals[0];
    }

    function shouldFinishMatch() {
      const living = getLivingFighters();
      if (living.length <= 1) return true;
      // If both human/rival main factions are eliminated, remaining NPC gang wins
      if (fighters[0].hp <= 0 && fighters[1].hp <= 0) return true;
      // In 1P mode, end promptly if active starter is eliminated
      const starterF = fighters.find((f) => f.id === starterId);
      if (!twoPlayer && starterF && starterF.hp <= 0) return true;
      if (roundNum > MAX_ROUNDS) return true;
      return false;
    }

    function clearAiTimers() {
      if (aiTimeout) { clearTimeout(aiTimeout); aiTimeout = null; }
      if (aiSafetyTimeout) { clearTimeout(aiSafetyTimeout); aiSafetyTimeout = null; }
    }

    function solveBallisticShot(att, target, wpnId) {
      const wDef = weaponsCatalog[wpnId] || weaponsCatalog.pistole;
      const fs = wDef.fireStyle;
      const isSniper = fs === 'sniper';
      const grav = isSniper ? 175 : 410;
      const windAx = isSniper ? wind * 0.35 : wind * 1.55;
      const speedMult = fs === 'rpg' ? 1.05 : fs === 'railgun' ? 1.75 : isSniper ? 1.48 : 1.0;
      const dir = target.x >= att.x ? 1 : -1;

      const angles = dir === 1 ? [24, 34, 44, 54, 64, 72] : [156, 146, 136, 126, 116, 108];
      const powers = [36, 48, 60, 72, 84, 96];

      let best = { aimDeg: dir === 1 ? 46 : 134, power: 64, err: Infinity };
      const simDt = 0.055;
      for (const ang of angles) {
        const rad = (ang * Math.PI) / 180;
        const cosA = Math.cos(rad);
        const sinA = Math.sin(rad);
        for (const pwr of powers) {
          const sp = (290 + pwr * 5.6) * speedMult;
          let sx = att.x + cosA * 24;
          let sy = att.y - sinA * 24;
          let vx = cosA * sp;
          let vy = -sinA * sp;
          let minErr = Infinity;
          for (let step = 0; step < 52; step++) {
            vx += windAx * simDt;
            vy += grav * simDt;
            sx += vx * simDt;
            sy += vy * simDt;
            const d = Math.hypot(sx - target.x, sy - target.y);
            if (d < minErr) minErr = d;
            if (d < 22) break;
            if (sx < -40 || sx > WORLD_W + 40 || sy >= WATER_Y) break;
            if (step >= 2 && sy >= 0 && isSolid(sx, sy)) break;
          }
          if (minErr < best.err) best = { aimDeg: ang, power: pwr, err: minErr };
        }
      }
      // Apply slight fair jitter so AI shots feel lively & beatable
      const jitterDeg = (Math.random() - 0.5) * 7.5;
      const jitterPwr = (Math.random() - 0.5) * 9;
      return {
        aimDeg: Math.max(8, Math.min(172, best.aimDeg + jitterDeg)),
        power: Math.max(26, Math.min(98, best.power + jitterPwr)),
      };
    }

    function collectCrate(crate, collector) {
      if (crate.collected) return;
      crate.collected = true;
      const target = collector || fighters[activeIdx];
      const other = pickNearestRival(target) || fighters[target === fighters[0] ? 1 : 0];
      const def = crate.def;

      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        particles.push({ x: crate.x, y: crate.y, vx: Math.cos(ang) * 110, vy: Math.sin(ang) * 110 - 30, color: i % 2 === 0 ? '#fde047' : def.accentColor, life: 0.6 });
      }

      if (def.kind === 'weapon' && crate.wpnPayload) {
        sound?.cashRegister?.();
        const wid = crate.wpnPayload;
        const wDef = weaponsCatalog[wid];
        target.usableWeapons.add(wid);
        target.crateAmmo[wid] = (target.crateAmmo[wid] || 0) + 3;
        if (target === fighters[activeIdx]) selectedWpn = wid;
        banner = { title: `🔫 ${wDef.shortName.toUpperCase()} ABGEGRIFFEN!`, sub: `${target.label}: +3 Schuss vom Himmel erhalten!`, color: '#fde047', timer: 3.1 };
        statusMsg = `📦 ${target.label} hat ${wDef.emoji} ${wDef.shortName} (3×) ergattert!`;
      } else if (def.kind === 'heal') {
        sound?.shinySparkle?.();
        target.maxHp = Math.max(target.maxHp, target.hp + 35);
        target.hp += 35;
        banner = { title: def.bannerTitle, sub: `${target.label}: ${def.bannerSub}`, color: def.accentColor, timer: 2.6 };
      } else if (def.kind === 'double_dmg') {
        sound?.shinySparkle?.();
        target.doubleDmgQueued = true;
        banner = { title: def.bannerTitle, sub: `${target.label}: ${def.bannerSub}`, color: def.accentColor, timer: 2.6 };
      } else if (def.kind === 'shield') {
        sound?.shinySparkle?.();
        target.hasShield = true;
        banner = { title: def.bannerTitle, sub: `${target.label}: ${def.bannerSub}`, color: def.accentColor, timer: 2.6 };
      } else if (def.kind === 'cash') {
        sound?.cashRegister?.();
        cashBonus[target.id] = (cashBonus[target.id] || 0) + 450;
        banner = { title: def.bannerTitle, sub: `${target.label}: ${def.bannerSub}`, color: def.accentColor, timer: 2.6 };
      } else if (def.kind === 'airstrike') {
        sound?.siren?.();
        [-40, 0, 40].forEach((off, i) => {
          projectiles.push({
            x: Math.max(40, Math.min(WORLD_W - 40, other.x + off)),
            y: -24 - i * 32,
            vx: (Math.random() - 0.5) * 18,
            vy: 170 + i * 18,
            weaponId: 'pistole',
            radius: 30,
            dmg: 24,
            isAirstrike: true,
          });
        });
        flightTimer = 0;
        banner = { title: def.bannerTitle, sub: `${target.label}: ${def.bannerSub}`, color: def.accentColor, timer: 2.6 };
      }
      updateHud();
    }

    function applyGravitySnap(f) {
      if (!f.onGround) return;
      const foot = Math.round(f.y + 14);
      if (!isSolid(f.x, foot) && !isSolid(f.x, foot + 1)) {
        f.onGround = false;
      }
    }

    function explode(ex, ey, radius, dmg) {
      sound?.bump?.();
      blasts.push({ x: ex, y: ey, r: 6, maxR: radius * 1.25, life: 0.42 });
      for (const cr of crates) {
        if (!cr.collected && Math.hypot(cr.x - ex, cr.y - ey) <= radius + 24) {
          collectCrate(cr, fighters[activeIdx]);
        }
      }
      carveEllipse(ex, ey, radius, radius);
      for (const cr of crates) {
        if (!cr.collected && cr.landed && !isSolid(cr.x, cr.y + 13)) cr.landed = false;
      }
      for (const f of fighters) {
        const dist = Math.hypot(f.x - ex, f.y - ey);
        if (dmg > 0 && f.hp > 0 && dist < radius + 26) {
          let hit = Math.max(6, Math.round(dmg * (1 - dist / (radius + 32))));
          if (f.hasShield) {
            hit = Math.max(3, Math.round(hit * 0.5));
            f.hasShield = false;
            sound?.lockPinSet?.();
            statusMsg = `🛡️ Schutzschild von ${f.label} halbiert Schaden auf -${hit} HP!`;
          } else {
            statusMsg = `💥 Treffer auf ${f.label} (-${hit} HP)!`;
          }
          f.hp = Math.max(0, f.hp - hit);
          const dir = f.x >= ex ? 1 : -1;
          f.vx = dir * 135;
          f.vy = -175;
          f.onGround = false;
        }
        applyGravitySnap(f);
      }
      updateHud();
    }

    function doJump(kind = 'forward') {
      if (phase !== 'aim') return;
      const f = fighters[activeIdx];
      if (!f.onGround) return;
      f.onGround = false;
      if (kind === 'backflip') {
        f.vx = -f.facing * 78;
        f.vy = -360;
        statusMsg = `🤸 ${f.label} macht einen Rückwärtssalto!`;
      } else {
        f.vx = f.facing * 165;
        f.vy = -300;
        statusMsg = `🦘 ${f.label} springt!`;
      }
      sound?.tone?.(280, 0.08, 'triangle', 0.08, 490);
    }

    function performMeleeStrike(att, wpnId, dmgMult) {
      const def = weaponsCatalog[wpnId] || weaponsCatalog.faust;
      const other = pickNearestRival(att);
      const range = wpnId === 'faust' ? 62 : 74;
      const dist = other ? Math.hypot(other.x - att.x, other.y - att.y) : Infinity;

      phase = 'flight';
      flightTimer = 0;
      blasts.push({ x: att.x + att.facing * 26, y: att.y - 4, r: 8, maxR: wpnId === 'faust' ? 30 : 38, life: 0.25, melee: true });

      if (other && dist <= range && other.hp > 0) {
        let baseDmg = wpnId === 'faust' ? 28 : Math.min(48, Math.max(26, Math.round((def.combatPower || 24) * 1.15)));
        let hit = baseDmg * dmgMult;
        if (other.hasShield) {
          hit = Math.round(hit * 0.5);
          other.hasShield = false;
          statusMsg = `🛡️ ${other.label} blockt den ${def.shortName}-Treffer auf -${hit} HP!`;
        } else {
          statusMsg = `👊 ${att.label} trifft ${other.label} mit ${def.shortName} (-${hit} HP)!`;
        }
        other.hp = Math.max(0, other.hp - hit);
        other.vx = (other.x >= att.x ? 1 : -1) * 265;
        other.vy = -215;
        other.onGround = false;
        sound?.bump?.();
        for (let i = 0; i < 14; i++) {
          const ang = Math.random() * Math.PI * 2;
          particles.push({ x: other.x, y: other.y - 4, vx: Math.cos(ang) * 140, vy: Math.sin(ang) * 140 - 40, color: '#fde047', life: 0.45 });
        }
      } else {
        statusMsg = `💨 Zu weit weg für ${def.shortName} – geh/spring nah ran oder schnapp dir eine 🔫 Waffen-Kiste!`;
        banner = { title: '💨 DANEBEN! (NUR NAHKAMPF)', sub: `Fäuste schießen nicht – max. ${range}px Reichweite!`, color: '#94a3b8', timer: 1.9 };
        sound?.tone?.(180, 0.12, 'sawtooth', 0.05);
      }
      updateHud();
      clearAiTimers();
      aiTimeout = setTimeout(() => {
        aiTimeout = null;
        if (!finished && !destroyed) nextTurn();
      }, 650);
    }

    function fireWeapon(power) {
      if (phase !== 'aim' && phase !== 'ai_think') return;
      const att = fighters[activeIdx];
      const dmgMult = att.doubleDmgActive ? 2 : 1;
      att.doubleDmgActive = false;
      clearAiTimers();

      // IMPORTANT: Fists & pure melee weapons NEVER shoot projectiles!
      if (isMeleeWeapon(selectedWpn)) {
        performMeleeStrike(att, selectedWpn, dmgMult);
        return;
      }

      // Consume crate ammo if it came from a sky drop
      if (att.crateAmmo[selectedWpn] !== undefined) {
        att.crateAmmo[selectedWpn] = Math.max(0, att.crateAmmo[selectedWpn] - 1);
      }

      const rad = (att.aimDeg * Math.PI) / 180;
      const wDef = weaponsCatalog[selectedWpn] || weaponsCatalog.pistole;
      const speed = 290 + power * 5.6;
      sound?.shot?.();

      const fs = wDef.fireStyle;
      if (fs === 'rpg') {
        projectiles.push({ x: att.x + Math.cos(rad) * 24, y: att.y - Math.sin(rad) * 24, vx: Math.cos(rad) * speed * 1.05, vy: -Math.sin(rad) * speed * 1.05, weaponId: selectedWpn, radius: 66, dmg: 64 * dmgMult });
      } else if (fs === 'railgun') {
        projectiles.push({ x: att.x + Math.cos(rad) * 24, y: att.y - Math.sin(rad) * 24, vx: Math.cos(rad) * speed * 1.75, vy: -Math.sin(rad) * speed * 1.75, weaponId: selectedWpn, radius: 46, dmg: 58 * dmgMult });
      } else if (fs === 'minigun' || fs === 'tommy' || fs === 'uzi') {
        const cnt = fs === 'minigun' ? 6 : 4;
        for (let i = 0; i < cnt; i++) {
          const sp = speed * (0.9 + i * 0.04);
          const a = rad + (Math.random() - 0.5) * 0.08;
          projectiles.push({ x: att.x + Math.cos(a) * 22, y: att.y - Math.sin(a) * 22, vx: Math.cos(a) * sp, vy: -Math.sin(a) * sp, weaponId: selectedWpn, radius: 22, dmg: 14 * dmgMult });
        }
      } else if (fs === 'pump_shotgun' || fs === 'double_shotgun') {
        const offs = fs === 'double_shotgun' ? [-0.14, -0.05, 0.05, 0.14] : [-0.1, 0, 0.1];
        for (const o of offs) {
          const a = rad + o;
          projectiles.push({ x: att.x + Math.cos(a) * 22, y: att.y - Math.sin(a) * 22, vx: Math.cos(a) * speed, vy: -Math.sin(a) * speed, weaponId: selectedWpn, radius: 24, dmg: 18 * dmgMult });
        }
      } else if (fs === 'assault') {
        for (let i = 0; i < 3; i++) {
          const sp = speed * (0.93 + i * 0.06);
          projectiles.push({ x: att.x + Math.cos(rad) * 22, y: att.y - Math.sin(rad) * 22, vx: Math.cos(rad) * sp, vy: -Math.sin(rad) * sp, weaponId: selectedWpn, radius: 26, dmg: 20 * dmgMult });
        }
      } else if (fs === 'sniper') {
        projectiles.push({ x: att.x + Math.cos(rad) * 24, y: att.y - Math.sin(rad) * 24, vx: Math.cos(rad) * speed * 1.48, vy: -Math.sin(rad) * speed * 1.48, weaponId: selectedWpn, radius: 38, dmg: 52 * dmgMult });
      } else if (fs === 'bent') {
        projectiles.push({ x: att.x + Math.cos(rad) * 22, y: att.y - Math.sin(rad) * 22, vx: Math.cos(rad) * speed, vy: -Math.sin(rad) * speed, weaponId: selectedWpn, radius: 34, dmg: 32 * dmgMult, curveFactor: att.facing * -210 });
      } else if (fs === 'flamethrower') {
        for (let i = 0; i < 5; i++) {
          const sp = speed * (0.62 + i * 0.08);
          projectiles.push({ x: att.x + Math.cos(rad) * 20, y: att.y - Math.sin(rad) * 20, vx: Math.cos(rad) * sp, vy: -Math.sin(rad) * sp, weaponId: selectedWpn, radius: 28, dmg: 12 * dmgMult });
        }
      } else {
        projectiles.push({ x: att.x + Math.cos(rad) * 22, y: att.y - Math.sin(rad) * 22, vx: Math.cos(rad) * speed, vy: -Math.sin(rad) * speed, weaponId: selectedWpn, radius: 32, dmg: Math.max(24, Math.min(44, wDef.combatPower || 30)) * dmgMult });
      }
      phase = 'flight';
      flightTimer = 0;
      updateHud();
    }

    function walk(dx, allowDrop = true) {
      const f = fighters[activeIdx];
      if (!f.onGround || stepsLeft <= 0) return;
      if (dx > 0 && f.facing === -1) { f.facing = 1; f.aimDeg = 180 - f.aimDeg; }
      else if (dx < 0 && f.facing === 1) { f.facing = -1; f.aimDeg = 180 - f.aimDeg; }

      const dir = dx > 0 ? 1 : -1;
      const dist = Math.min(Math.abs(Math.round(dx)), Math.floor(stepsLeft));
      for (let i = 0; i < dist && stepsLeft >= 1; i++) {
        const nx = Math.max(24, Math.min(WORLD_W - 24, Math.round(f.x) + dir));
        if (nx === Math.round(f.x)) break;
        const foot = Math.round(f.y + 14);
        let foundY = null;
        for (let dy = -9; dy <= 10; dy++) {
          const ny = foot + dy;
          if (ny > 20 && ny < WATER_Y && isSolid(nx, ny) && hasHeadroom(nx, ny)) {
            foundY = ny;
            break;
          }
        }
        if (foundY !== null) {
          f.x = nx; f.y = foundY - 14; f.walkPhase += 0.25; stepsLeft = Math.max(0, stepsLeft - 1);
        } else if (!isSolid(nx, foot - 4) && !isSolid(nx, foot)) {
          if (!allowDrop && findGroundY(nx, foot + 2) >= WATER_Y) break;
          f.x = nx; f.onGround = false; stepsLeft = Math.max(0, stepsLeft - 1); break;
        } else break;
      }
    }

    const elEndBar = container.querySelector('#wm-end-bar');
    const hasHostAbort = Boolean(container.closest('.modal-card')?.querySelector('.minigame-abort-bar'));
    let exitDispatched = false;
    let finishPayload = null;
    let cleanedUp = false;

    function completeOnce(override = null) {
      if (exitDispatched || destroyed) return;
      exitDispatched = true;
      const p = override || finishPayload || {
        winner: starterId === 'prollo' ? 'mausi' : 'prollo',
        prolloHp: fighters[0].hp,
        mausiHp: fighters[1].hp,
        twoPlayer,
        loveBonus: 0,
        cashPrize: 0,
      };
      cleanup();
      onFinish(p);
    }

    function finishMatch() {
      if (finished || phase === 'done') return;
      finished = true;
      phase = 'done';
      clearAiTimers();
      readyOverlay?.destroy();
      sound?.loveFanfare?.();
      const sorted = [...fighters].sort((a, b) => b.hp - a.hp || (a.id === starterId ? -1 : 1));
      const winFighter = sorted[0];
      const winner = winFighter.id;
      const starterWon = winner === starterId;
      finishPayload = {
        winner,
        winnerLabel: winFighter.label,
        prolloHp: fighters[0].hp,
        mausiHp: fighters[1].hp,
        aliveFactions: getLivingFighters().length,
        roundNum,
        twoPlayer,
        loveBonus: starterWon ? 380 : 0,
        cashPrize: starterWon ? 290 + (cashBonus[winner] || 0) : (cashBonus[starterId] || 0),
      };
      updateHud();
      if (elEndBar) {
        const winLabel = winFighter.label;
        elEndBar.style.display = 'flex';
        elEndBar.style.borderColor = starterWon ? '#4ade80' : winFighter.color || '#f472b6';
        elEndBar.innerHTML = `
          <span style="font-size:14.5px; font-weight:800; color:${starterWon ? '#4ade80' : '#fbcfe8'};">🏆 ${winLabel} gewinnt Love Worms 2.0! (${fighters[0].hp} vs. ${fighters[1].hp} HP · ${chosenNpcFactions[0].tag} ${fighters[2].hp} / ${chosenNpcFactions[1].tag} ${fighters[3].hp})</span>
          <button type="button" id="wm-exit-btn" data-plf-finish-exit="1" class="btn btn-emerald kb-focus" style="padding:8px 22px; font-size:15px; font-weight:900;">🚪 EXIT / Weiter [ENTER]</button>
        `;
        const exitBtn = elEndBar.querySelector('#wm-exit-btn');
        exitBtn?.addEventListener('click', () => completeOnce());
        exitBtn?.focus();
      }
      if (endTimeout) clearTimeout(endTimeout);
      endTimeout = setTimeout(() => completeOnce(), 2200);
    }

    function firePokeAssist(power = 68) {
      if (phase !== 'aim' || activePokeIds.length === 0 || pokeUses <= 0 || pokeCooldownTurns > 0) return;
      const att = fighters[activeIdx];
      const pokeId = activePokeIds[pokeUseIdx % activePokeIds.length];
      pokeUseIdx++;
      pokeUses--;
      pokeCooldownTurns = 1;
      const def = POKEMON_CATALOG[pokeId] || { name: 'Pokémon', emoji: '⚡', typeColor: '#facc15', moveName: 'Elementar-Schlag' };
      const rad = (att.aimDeg * Math.PI) / 180;
      const speed = 350 + Math.max(25, Math.min(100, power)) * 5.8;
      pokeFlash = {
        pokeId,
        x: att.x - att.facing * 26,
        y: att.y - 14,
        timer: 1.35,
        total: 1.35,
        color: def.typeColor || '#facc15',
      };
      sound?.shinySparkle?.() || sound?.shot?.();
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        particles.push({
          x: att.x + Math.cos(rad) * 18,
          y: att.y - Math.sin(rad) * 18,
          vx: Math.cos(ang) * 125,
          vy: Math.sin(ang) * 125 - 30,
          color: def.typeColor || '#facc15',
          life: 0.55,
        });
      }
      projectiles.push({
        x: att.x + Math.cos(rad) * 26,
        y: att.y - Math.sin(rad) * 26,
        vx: Math.cos(rad) * speed * 1.12,
        vy: -Math.sin(rad) * speed * 1.12,
        weaponId: 'poke_assist',
        pokeColor: def.typeColor || '#facc15',
        pokeId,
        radius: 44,
        dmg: 38 * (att.doubleDmgActive ? 2 : 1),
      });
      att.doubleDmgActive = false;
      banner = {
        title: `${def.emoji} ${def.name.toUpperCase()}-ASSIST!`,
        sub: `${def.moveName || 'Elementar-Schlag'} unterwegs!`,
        color: def.typeColor || '#facc15',
        timer: 1.7,
      };
      statusMsg = `${def.emoji} ${def.name} feuert ${def.moveName || 'Elementar-Schlag'}!`;
      phase = 'flight';
      flightTimer = 0;
      updateHud();
    }

    function nextTurn() {
      clearAiTimers();
      if (shouldFinishMatch()) {
        finishMatch();
        return;
      }
      const prevIdx = activeIdx;
      for (let step = 1; step <= fighters.length; step++) {
        const cand = (activeIdx + step) % fighters.length;
        if (fighters[cand].hp > 0) {
          activeIdx = cand;
          break;
        }
      }
      if (activeIdx <= prevIdx) roundNum++;
      turnNum++;
      if (shouldFinishMatch()) {
        finishMatch();
        return;
      }

      stepsLeft = STEP_BUDGET;
      if (pokeCooldownTurns > 0) pokeCooldownTurns--;
      wind = Math.round((Math.random() - 0.5) * 90);
      // Drop a crate every turn if active faction is unarmed (or not unarmed test), else every 2nd turn
      const unarmedNow = !hasRangedWeapon(fighters[activeIdx], weaponsCatalog);
      if (unarmedNow || turnNum % 2 === 0) spawnCrate(unarmedNow);

      const f = fighters[activeIdx];
      if (f.doubleDmgQueued) { f.doubleDmgQueued = false; f.doubleDmgActive = true; }
      selectedWpn = pickBestWeapon(f);
      updateHud();

      const isAiControlled = f.isNpc || (!twoPlayer && f.id !== starterId);
      if (isAiControlled) {
        phase = 'ai_think';
        const icon = f.isNpc ? `[${f.factionTag}]` : '🤖';
        statusMsg = `${icon} ${f.label} berechnet Artillerie-Winkel…`;
        // Hard safety timeout so an AI turn can never hang
        aiSafetyTimeout = setTimeout(() => {
          aiSafetyTimeout = null;
          if (!destroyed && !finished && phase === 'ai_think') {
            projectiles = [];
            nextTurn();
          }
        }, 4200);
        aiTimeout = setTimeout(() => {
          aiTimeout = null;
          if (destroyed || finished || phase !== 'ai_think') return;
          const opp = pickNearestRival(f);
          if (!opp) { finishMatch(); return; }
          const wpnCrate = !isUnarmedOnlyMatch ? crates.find((c) => !c.collected && c.def.kind === 'weapon') : null;
          if (!hasRangedWeapon(f, weaponsCatalog) && wpnCrate) {
            const dx = wpnCrate.x - f.x;
            f.facing = dx >= 0 ? 1 : -1;
            walk(Math.sign(dx) * Math.min(90, Math.abs(dx)), false);
            if (Math.hypot(wpnCrate.x - f.x, wpnCrate.y - f.y) < 120) {
              f.onGround = false;
              f.vx = f.facing * 165;
              f.vy = -300;
            }
            statusMsg = `${icon} ${f.label} rückt zur 🔫 Waffen-Kiste vor!`;
            aiTimeout = setTimeout(() => {
              aiTimeout = null;
              if (!destroyed && !finished && phase === 'ai_think') nextTurn();
            }, 900);
            return;
          }
          const dx = opp.x - f.x;
          f.facing = dx >= 0 ? 1 : -1;
          if (isMeleeWeapon(selectedWpn)) {
            walk(Math.sign(dx) * Math.min(90, Math.max(0, Math.abs(dx) - 24)), false);
            fireWeapon(60);
          } else {
            const shot = solveBallisticShot(f, opp, selectedWpn);
            f.aimDeg = shot.aimDeg;
            statusMsg = `${icon} ${f.label} zielt auf ${opp.label} (${Math.round(shot.aimDeg)}°, ${Math.round(shot.power)}%)!`;
            fireWeapon(shot.power);
          }
        }, f.isNpc ? 680 : 720);
      } else {
        phase = 'aim';
        statusMsg = isMeleeWeapon(selectedWpn)
          ? `👊 ${f.label}: Fäuste können NICHT schießen! Geh/spring nah ran oder hol dir eine 🔫 Waffen-Kiste!`
          : `🎯 ${f.label} ist am Zug mit ${weaponsCatalog[selectedWpn]?.shortName}!`;
      }
    }

    const onKeyDown = (e) => {
      if (isRebindingOpen()) return;
      const nk = normalizeKey(e);
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(nk)) e.preventDefault();
      if (finished) {
        if (nk === 'enter' || nk === ' ' || nk === 'escape') {
          e.preventDefault();
          e.stopPropagation();
          completeOnce();
        }
        return;
      }
      if (nk === 'escape' && !hasHostAbort) {
        e.preventDefault();
        e.stopPropagation();
        completeOnce({
          winner: starterId === 'prollo' ? 'mausi' : 'prollo',
          prolloHp: fighters[0].hp,
          mausiHp: fighters[1].hp,
          twoPlayer,
          loveBonus: 0,
          cashPrize: 0,
        });
        return;
      }
      if (readyOverlay?.isWaiting()) return;
      if (nk === 'm' && !e.repeat) {
        elMode.click();
        return;
      }
      held.add(nk);
      const b = activeBindings();
      if (phase === 'aim' && !e.repeat) {
        if (
          nk === 'e' &&
          activePokeIds.length > 0 &&
          nk !== b.left &&
          nk !== b.right &&
          nk !== b.aimUp &&
          nk !== b.aimDown &&
          nk !== b.jump &&
          nk !== b.backflip &&
          nk !== b.fire
        ) {
          firePokeAssist(Number(elPower.value));
          return;
        }
        if (nk === b.jump) { doJump('forward'); return; }
        if (nk === b.backflip) { doJump('backflip'); return; }
        if (nk === b.fire && !charging) {
          if (isMeleeWeapon(selectedWpn)) {
            fireWeapon(60);
          } else {
            charging = true;
            chargePower = 24;
          }
          return;
        }
        const digit = Number(nk);
        if (digit >= 1 && digit <= 9) {
          const f = fighters[activeIdx];
          const avail = [...f.usableWeapons].filter((wid) => weaponsCatalog[wid] && (f.crateAmmo[wid] === undefined || f.crateAmmo[wid] > 0));
          if (avail[digit - 1]) { selectedWpn = avail[digit - 1]; updateHud(); }
        }
      }
    };
    const onKeyUp = (e) => {
      const nk = normalizeKey(e);
      held.delete(nk);
      const b = activeBindings();
      if (nk === b.fire && charging) {
        charging = false;
        elPower.value = String(Math.round(chargePower));
        fireWeapon(chargePower);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    container.querySelector('#wm-abort-btn')?.addEventListener('click', () => {
      completeOnce({
        winner: starterId === 'prollo' ? 'mausi' : 'prollo',
        prolloHp: fighters[0].hp,
        mausiHp: fighters[1].hp,
        twoPlayer,
        loveBonus: 0,
        cashPrize: 0,
      });
    });
    elMode?.addEventListener('click', () => {
      twoPlayer = !twoPlayer;
      elMode.textContent = `👥 Modus [M]: ${twoPlayer ? '2P Duell' : '1P vs KI'}`;
      updateHud();
    });
    elOverview?.addEventListener('click', () => {
      overviewZoom = !overviewZoom;
      elOverview.classList.toggle('btn-amber', overviewZoom);
      elOverview.textContent = overviewZoom ? '🔍 Nah-Kamera' : '🔭 Karte';
    });
    elKeys?.addEventListener('click', () => {
      held.clear();
      openKeybindingsModal('love_worms', () => updateHud());
    });
    container.querySelector('#wm-left')?.addEventListener('click', () => phase === 'aim' && walk(-20));
    container.querySelector('#wm-right')?.addEventListener('click', () => phase === 'aim' && walk(20));
    container.querySelector('#wm-up')?.addEventListener('click', () => {
      if (phase !== 'aim') return;
      const f = fighters[activeIdx];
      f.aimDeg = Math.max(5, Math.min(175, f.aimDeg + (f.facing === 1 ? 6 : -6)));
      updateHud();
    });
    container.querySelector('#wm-down')?.addEventListener('click', () => {
      if (phase !== 'aim') return;
      const f = fighters[activeIdx];
      f.aimDeg = Math.max(5, Math.min(175, f.aimDeg + (f.facing === 1 ? -6 : 6)));
      updateHud();
    });
    elJumpBtn?.addEventListener('click', () => doJump('forward'));
    elBackBtn?.addEventListener('click', () => doJump('backflip'));
    elFire?.addEventListener('click', () => phase === 'aim' && fireWeapon(Number(elPower.value)));
    elPokeBtn?.addEventListener('click', () => phase === 'aim' && firePokeAssist(Number(elPower.value)));

    function stepPhysics(dt, now) {
      for (const c of clouds) {
        c.x += (wind * c.speed + 8) * dt;
        if (c.x > WORLD_W + 70) c.x = -70;
        if (c.x < -70) c.x = WORLD_W + 70;
      }

      // Parachute crates
      for (const cr of crates) {
        if (cr.collected) continue;
        if (!cr.landed) {
          const drift = wind * 0.14 + Math.sin(now / 380 + cr.swaySeed) * 20;
          const nx = Math.max(48, Math.min(WORLD_W - 48, cr.x + drift * dt));
          if (!isSolid(nx, cr.y)) cr.x = nx;
          const ny = cr.y + 42 * dt;
          if (ny >= WATER_Y - 6) cr.collected = true;
          else if (isSolid(cr.x, ny + 12)) cr.landed = true;
          else cr.y = ny;
        }
        // Walk/jump directly into crate to collect it!
        for (const f of fighters) {
          if (f.hp > 0 && Math.hypot(f.x - cr.x, f.y - cr.y) < 26) {
            collectCrate(cr, f);
            break;
          }
        }
      }
      crates = crates.filter((c) => !c.collected);

      // Fighter airborne physics (jumps & knockback)
      for (const f of fighters) {
        if (f.hp <= 0) continue;
        if (!f.onGround) {
          f.vy += GRAVITY * dt;
          const nx = Math.max(24, Math.min(WORLD_W - 24, f.x + f.vx * dt));
          if (!isSolid(nx, f.y)) f.x = nx;
          else f.vx *= -0.35;

          const ny = f.y + f.vy * dt;
          if (f.vy > 0 && isSolid(f.x, ny + 14)) {
            f.y = ny;
            while (isSolid(f.x, f.y + 13) && f.y > 20) f.y -= 1;
            f.vy = 0; f.vx = 0; f.onGround = true;
          } else if (f.vy < 0 && isSolid(f.x, ny - 14)) {
            f.vy = 0;
          } else {
            f.y = ny;
          }
          if (f.y >= WATER_Y - 4) {
            f.hp = 0;
            statusMsg = `🌊 ${f.label} ist${arena.waterLabel} gestürzt!`;
            updateHud();
            if (shouldFinishMatch()) {
              finishMatch();
            } else if (fighters[activeIdx] === f && !aiTimeout) {
              nextTurn();
            }
          }
        }
      }

      if (phase === 'aim' && !isRebindingOpen()) {
        const b = activeBindings();
        if (held.has(b.left)) walk(-115 * dt);
        if (held.has(b.right)) walk(115 * dt);
        const f = fighters[activeIdx];
        if (held.has(b.aimUp)) { f.aimDeg = Math.max(5, Math.min(175, f.aimDeg + (f.facing === 1 ? 70 : -70) * dt)); updateHud(); }
        if (held.has(b.aimDown)) { f.aimDeg = Math.max(5, Math.min(175, f.aimDeg + (f.facing === 1 ? -70 : 70) * dt)); updateHud(); }
        if (charging) {
          chargePower = Math.min(100, chargePower + 66 * dt);
          elPower.value = String(Math.round(chargePower));
        }
      }

      if (phase === 'flight' && projectiles.length > 0) {
        flightTimer += dt;
        const aliveP = [];
        for (const pr of projectiles) {
          const isSniper = weaponsCatalog[pr.weaponId]?.fireStyle === 'sniper' && !pr.isAirstrike;
          const grav = pr.isAirstrike ? 330 : isSniper ? 175 : 410;
          const wx = pr.isAirstrike ? wind * 0.2 : isSniper ? wind * 0.35 : wind * 1.55 + (pr.curveFactor || 0);
          pr.vx += wx * dt;
          pr.vy += grav * dt;
          pr.x += pr.vx * dt;
          pr.y += pr.vy * dt;
          smokeTrail.push({ x: pr.x, y: pr.y, r: 4, life: 0.3 });

          const hitCrate = crates.find((c) => !c.collected && Math.hypot(c.x - pr.x, c.y - pr.y) <= 22);
          if (hitCrate) {
            collectCrate(hitCrate, fighters[activeIdx]);
            explode(pr.x, pr.y, Math.min(20, pr.radius), 0);
            continue;
          }
          const hitF = fighters.find((f) => f.hp > 0 && Math.hypot(f.x - pr.x, f.y - pr.y) < 18);
          const hitGround = pr.y >= 0 && isSolid(pr.x, pr.y);
          const oob = pr.x < -50 || pr.x > WORLD_W + 50 || pr.y >= WATER_Y;
          if (hitF || hitGround) {
            explode(pr.x, pr.y, pr.radius, pr.dmg);
          } else if (!oob) {
            aliveP.push(pr);
          }
        }
        projectiles = flightTimer > 5.5 ? [] : aliveP;
        if (projectiles.length === 0 && !aiTimeout) {
          flightTimer = 0;
          nextTurn();
        }
      }

      if (banner) { banner.timer -= dt; if (banner.timer <= 0) banner = null; }
      if (pokeFlash) { pokeFlash.timer -= dt; if (pokeFlash.timer <= 0) pokeFlash = null; }
      smokeTrail.forEach((s) => { s.life -= dt; s.r += 8 * dt; });
      smokeTrail = smokeTrail.filter((s) => s.life > 0);
      blasts.forEach((bl) => { bl.life -= dt; bl.r = Math.min(bl.maxR, bl.r + 220 * dt); });
      blasts = blasts.filter((bl) => bl.life > 0);
      particles.forEach((pt) => { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 190 * dt; pt.life -= dt; });
      particles = particles.filter((pt) => pt.life > 0);

      // Smooth camera tracking
      const focus = projectiles.length > 0 ? projectiles[0] : fighters[activeIdx];
      const tx = Math.max(0, Math.min(WORLD_W - VIEW_W, focus.x - VIEW_W / 2));
      const ty = Math.max(0, Math.min(WORLD_H - VIEW_H, focus.y - VIEW_H * 0.56));
      camX += (tx - camX) * Math.min(1, dt * 6.5);
      camY += (ty - camY) * Math.min(1, dt * 6.5);
    }

    function drawFighter(f, wpnId, isActive, now) {
      ctx.save();
      ctx.translate(f.x, f.y);
      const isProllo = f.id === 'prollo';
      const isMausi = f.id === 'mausi';
      const skin = f.isNpc ? (f.factionSkin || '#e0ac69') : (isProllo ? '#eab676' : '#f5cba7');
      const suitColor = f.isNpc ? (f.factionSuit || f.color) : (isProllo ? '#111827' : '#db2777');

      if (f.hasShield) {
        ctx.beginPath(); ctx.arc(0, -2, 22 + Math.cos(now / 140) * 2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(56,189,248,0.22)'; ctx.fill();
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.4; ctx.stroke();
      }
      if (f.doubleDmgActive || f.doubleDmgQueued) {
        ctx.beginPath(); ctx.arc(0, -2, 20, 0, Math.PI * 2);
        ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2.2; ctx.setLineDash([4, 4]); ctx.stroke(); ctx.setLineDash([]);
      }

      // Body
      ctx.save();
      ctx.scale(f.facing, 1);
      roundRectPath(ctx, -7.5, -9, 15, 15, 4);
      ctx.fillStyle = suitColor; ctx.fill();
      ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2.4; ctx.stroke();

      // Faction torso accent
      if (f.isNpc) {
        if (f.factionHat === 'quiff') {
          // Sharp red tie
          ctx.fillStyle = '#dc2626';
          ctx.beginPath(); ctx.moveTo(1, -8); ctx.lineTo(4, -2); ctx.lineTo(2, 4); ctx.lineTo(0, -2); ctx.closePath(); ctx.fill();
        } else if (f.factionHat === 'tracht') {
          // Bavarian lederhosen suspenders
          ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.moveTo(-4, -8); ctx.lineTo(-4, 5); ctx.moveTo(4, -8); ctx.lineTo(4, 5); ctx.stroke();
        } else if (f.factionHat === 'helmet') {
          // Tactical vest plate
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(-5, -6, 11, 9);
          ctx.fillStyle = '#60a5fa';
          ctx.fillRect(-3, -4, 7, 2.5);
        } else if (f.factionHat === 'bandana') {
          // Red bandana jacket stripe
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(-7, -3, 14, 3);
        } else if (f.factionHat === 'hairnet') {
          // Floral apron highlight
          ctx.fillStyle = '#fbcfe8';
          ctx.fillRect(-4, -2, 10, 7);
        }
      }

      // Head
      ctx.beginPath(); ctx.arc(0, -15, 8.2, 0, Math.PI * 2);
      ctx.fillStyle = skin; ctx.fill();
      ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2.2; ctx.stroke();

      // Distinct Pop-Art headwear per faction
      if (!f.isNpc) {
        ctx.fillStyle = isProllo ? '#facc15' : '#f472b6';
        ctx.beginPath(); ctx.arc(0, -18, 8.6, Math.PI * 0.96, Math.PI * 2.04); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#090d16';
        ctx.fillRect(-8, -19.5, 16, 2.4);
        if (isMausi) {
          ctx.fillStyle = '#ec4899';
          ctx.beginPath(); ctx.arc(-6, -24, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        } else {
          // Crisp golden helmet visor shine
          ctx.fillStyle = '#fef9c3';
          ctx.fillRect(0, -23.5, 5, 2.2);
        }
      } else if (f.factionHat === 'bandana') {
        // Bloods-Trupp: red tied bandana with fluttering tails
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-8.5, -22, 17, 5);
        ctx.strokeRect(-8.5, -22, 17, 5);
        const flutter = Math.sin(now / 150) * 1.6;
        ctx.beginPath();
        ctx.moveTo(-8, -19.5); ctx.lineTo(-14, -17 + flutter); ctx.lineTo(-13, -13 + flutter); ctx.lineTo(-7, -17);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (f.factionHat === 'helmet') {
        // SEK-Polizei: tactical visor helmet
        ctx.fillStyle = '#1e3a8a';
        ctx.beginPath(); ctx.arc(0, -17, 9.2, Math.PI * 0.92, Math.PI * 2.08); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(2, -18.5, 7, 4.2);
        ctx.strokeRect(2, -18.5, 7, 4.2);
      } else if (f.factionHat === 'hairnet') {
        // Wütende Omas: pink perm rollers + glasses glint
        ctx.fillStyle = '#f9a8d4';
        for (const [rx, ry] of [[-6, -22], [0, -24], [6, -22], [-8, -17]]) {
          ctx.beginPath(); ctx.arc(rx, ry, 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath(); ctx.arc(4.5, -15, 2.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (f.factionHat === 'quiff') {
        // Trump-Entourage: swept golden hair wave
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(-9, -18);
        ctx.quadraticCurveTo(-5, -28, 7, -26);
        ctx.quadraticCurveTo(13, -22, 8, -18);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(-3, -24, 9, 2);
      } else if (f.factionHat === 'tracht') {
        // Wiesn-Pumper: Bavarian green alpine hat with white feather
        ctx.fillStyle = '#059669';
        ctx.beginPath(); ctx.roundRect(-10, -21, 20, 4, 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-6, -21); ctx.lineTo(-4, -27); ctx.lineTo(5, -26); ctx.lineTo(6, -21); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath(); ctx.ellipse(-3, -29, 2.2, 5.5, -0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }

      // Legs
      const swing = f.onGround ? Math.sin(f.walkPhase) * 3.5 : 4;
      ctx.strokeStyle = isProllo ? '#1e293b' : (f.isNpc ? '#0f172a' : '#312e81'); ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-3, 5); ctx.lineTo(-4 + swing, 13); ctx.moveTo(3, 5); ctx.lineTo(4 - swing, 13); ctx.stroke();
      ctx.restore();

      // Weapon badge in hand
      const wDef = weaponsCatalog[wpnId] || weaponsCatalog.faust;
      ctx.font = '16px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(wDef.emoji, f.facing * 15, -2);

      // Faction tag + Name/HP pill
      const tag = f.factionTag || (isProllo ? 'P1' : 'P2');
      const txt = `${tag}·${f.label} ${f.hp}`;
      ctx.font = 'bold 11.5px "JetBrains Mono", monospace';
      const pw = Math.max(82, ctx.measureText(txt).width + 14);
      roundRectPath(ctx, -pw / 2, -52, pw, 20, 5);
      ctx.fillStyle = 'rgba(9,13,22,0.92)'; ctx.fill();
      ctx.strokeStyle = isActive ? '#fbbf24' : f.color; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.fillStyle = f.hp > 40 ? '#10b981' : '#ef4444';
      ctx.fillRect(-pw / 2 + 3, -36, Math.max(0, (f.hp / Math.max(1, f.maxHp)) * (pw - 6)), 3);
      ctx.fillStyle = '#f8fafc'; ctx.textBaseline = 'alphabetic'; ctx.fillText(txt, 0, -38);

      if (isActive) {
        const bob = Math.sin(now / 150) * 3;
        ctx.fillStyle = '#fbbf24'; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, -56 + bob); ctx.lineTo(-7, -66 + bob); ctx.lineTo(7, -66 + bob); ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }

    function render(now) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Sky backdrop
      const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      if (arena.id === 'hafen_container') {
        sky.addColorStop(0, '#0f172a'); sky.addColorStop(0.55, '#1d4ed8'); sky.addColorStop(1, '#fed7aa');
      } else if (arena.id === 'heidelberg_ruine') {
        sky.addColorStop(0, '#581c87'); sky.addColorStop(0.5, '#db2777'); sky.addColorStop(1, '#fde68a');
      } else {
        sky.addColorStop(0, '#0284c7'); sky.addColorStop(0.6, '#bae6fd'); sky.addColorStop(1, '#fef3c7');
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      // Distant Retro Pop-Art parallax skyline silhouette
      ctx.save();
      const pxShift = overviewZoom ? 0 : -camX * 0.18;
      ctx.translate(pxShift, 0);
      ctx.fillStyle = arena.id === 'heidelberg_ruine' ? 'rgba(88,28,135,0.28)' : arena.id === 'hafen_container' ? 'rgba(15,23,42,0.34)' : 'rgba(14,116,144,0.22)';
      ctx.beginPath();
      ctx.moveTo(-40, VIEW_H);
      for (let sx = -40; sx <= VIEW_W + 240; sx += 90) {
        const h = 110 + Math.abs(Math.sin(sx * 0.017 + 1.2)) * 95;
        ctx.lineTo(sx, VIEW_H - h);
        ctx.lineTo(sx + 56, VIEW_H - h - 18);
        ctx.lineTo(sx + 90, VIEW_H - h * 0.72);
      }
      ctx.lineTo(VIEW_W + 240, VIEW_H);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.save();
      if (overviewZoom) {
        const scale = Math.min(VIEW_W / WORLD_W, VIEW_H / WORLD_H);
        const ox = (VIEW_W - WORLD_W * scale) / 2;
        const oy = (VIEW_H - WORLD_H * scale) / 2;
        ctx.translate(ox, oy);
        ctx.scale(scale, scale);
      } else {
        ctx.translate(-camX, -camY);
      }

      // Clouds
      for (const c of clouds) {
        if (typeof drawCloud === 'function') drawCloud(ctx, c.x, c.y, c.scale);
      }

      // Destructible terrain
      ctx.drawImage(terCanvas, 0, 0);

      // Water
      ctx.fillStyle = arena.waterDeep;
      ctx.fillRect(0, WATER_Y, WORLD_W, WORLD_H - WATER_Y);
      ctx.fillStyle = arena.waterCrest;
      ctx.fillRect(0, WATER_Y, WORLD_W, 7);

      // Crates
      for (const cr of crates) {
        ctx.save();
        ctx.translate(cr.x, cr.y);
        if (!cr.landed) {
          ctx.rotate(Math.sin(now / 300 + cr.swaySeed) * 0.14);
          ctx.strokeStyle = '#090d16'; ctx.lineWidth = 1.6;
          for (const ox of [-20, -8, 8, 20]) { ctx.beginPath(); ctx.moveTo(ox, -26); ctx.lineTo(ox * 0.3, -10); ctx.stroke(); }
          ctx.beginPath(); ctx.arc(0, -26, 22, Math.PI, Math.PI * 2); ctx.closePath();
          ctx.fillStyle = cr.def.kind === 'weapon' ? '#facc15' : '#f8fafc'; ctx.fill(); ctx.stroke();
        }
        roundRectPath(ctx, -13, -13, 26, 26, 5);
        ctx.fillStyle = cr.def.boxColor; ctx.fill();
        ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2.4; ctx.stroke();
        ctx.font = '16px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(cr.def.emoji, 0, 1);
        ctx.restore();
      }

      // Aim sight or close-range melee ring!
      const actF = fighters[activeIdx];
      if (phase === 'aim' && actF.hp > 0) {
        if (isMeleeWeapon(selectedWpn)) {
          const r = selectedWpn === 'faust' ? 62 : 74;
          ctx.save();
          ctx.beginPath(); ctx.arc(actF.x, actF.y, r, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(251,191,36,0.12)'; ctx.fill();
          ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.2; ctx.setLineDash([6, 5]); ctx.stroke();
          ctx.restore();
        } else {
          const rad = (actF.aimDeg * Math.PI) / 180;
          const ax = actF.x + Math.cos(rad) * 62;
          const ay = actF.y - Math.sin(rad) * 62;
          ctx.save();
          ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.6; ctx.setLineDash([5, 5]);
          ctx.beginPath(); ctx.moveTo(actF.x, actF.y); ctx.lineTo(ax, ay); ctx.stroke();
          ctx.setLineDash([]);
          ctx.beginPath(); ctx.arc(ax, ay, 6, 0, Math.PI * 2);
          ctx.fillStyle = '#ef4444'; ctx.fill(); ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2; ctx.stroke();
          ctx.restore();
        }
      }

      // Fighters
      fighters.forEach((f, idx) => {
        if (f.hp > 0) drawFighter(f, idx === activeIdx ? selectedWpn : pickBestWeapon(f), idx === activeIdx && (phase === 'aim' || phase === 'ai_think'), now);
      });

      // Active Pokémon-Assist flash beside active worm
      if (pokeFlash) {
        const k = Math.max(0, Math.min(1, pokeFlash.timer / pokeFlash.total));
        ctx.save();
        ctx.globalAlpha = Math.min(1, k * 2.1);
        ctx.fillStyle = `${pokeFlash.color}44`;
        ctx.strokeStyle = pokeFlash.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(pokeFlash.x, pokeFlash.y, 24 + (1 - k) * 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drawPokemonSprite(ctx, pokeFlash.pokeId, pokeFlash.x, pokeFlash.y, 42, now / 1000);
        ctx.restore();
      }

      // Smoke, projectiles, blasts, particles
      for (const s of smokeTrail) {
        ctx.fillStyle = `rgba(241,245,249,${Math.max(0, s.life * 1.8)})`;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
      }
      for (const pr of projectiles) {
        if (pr.weaponId === 'poke_assist') {
          ctx.save();
          ctx.fillStyle = `${pr.pokeColor || '#facc15'}55`;
          ctx.beginPath(); ctx.arc(pr.x, pr.y, 16, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = pr.pokeColor || '#facc15';
          ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.arc(pr.x, pr.y, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(pr.x, pr.y, 4, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        } else {
          ctx.fillStyle = pr.isAirstrike ? '#f97316' : '#fbbf24';
          ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(pr.x, pr.y, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
      }
      for (const bl of blasts) {
        ctx.save(); ctx.globalAlpha = Math.max(0, bl.life * 2.4);
        ctx.beginPath(); ctx.arc(bl.x, bl.y, bl.r, 0, Math.PI * 2);
        ctx.fillStyle = bl.melee ? '#fde047' : '#ef4444'; ctx.fill();
        ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.restore();
      }
      for (const pt of particles) {
        ctx.save(); ctx.globalAlpha = Math.max(0, pt.life * 1.8);
        ctx.fillStyle = pt.color; ctx.beginPath(); ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // Bold Pop-Art animated Wind Banner top-left on canvas
      {
        const wx = 12, wy = 10, ww = 166, wh = 42;
        const absW = Math.abs(wind);
        const dir = wind > 4 ? 1 : wind < -4 ? -1 : 0;
        const accent = absW >= 28 ? '#f97316' : absW >= 12 ? '#facc15' : '#38bdf8';
        ctx.save();
        ctx.fillStyle = '#090d16';
        roundRectPath(ctx, wx + 3, wy + 3, ww, wh, 8);
        ctx.fill();
        ctx.fillStyle = 'rgba(15,23,42,0.92)';
        roundRectPath(ctx, wx, wy, ww, wh, 8);
        ctx.fill();
        ctx.strokeStyle = accent; ctx.lineWidth = 2.8; ctx.stroke();

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '900 10px "Space Grotesk", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('WINDSTÄRKE', wx + 10, wy + 14);

        ctx.fillStyle = accent;
        ctx.font = '900 15px "JetBrains Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(String(absW), wx + ww - 10, wy + 15);

        // Animated strength track + directional arrow
        const tx = wx + 10, ty = wy + 26, tw = ww - 20;
        ctx.fillStyle = '#1e293b';
        roundRectPath(ctx, tx, ty - 4, tw, 8, 4);
        ctx.fill();
        const midX = tx + tw / 2;
        const barLen = Math.min(tw / 2 - 4, (absW / 45) * (tw / 2 - 4));
        if (dir !== 0) {
          ctx.fillStyle = accent;
          ctx.fillRect(dir > 0 ? midX : midX - barLen, ty - 3, barLen, 6);
          const pulse = Math.sin(now / 140) * 2.5 * dir;
          const ax = (dir > 0 ? midX + barLen : midX - barLen) + pulse;
          ctx.fillStyle = '#fef08a'; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(ax + dir * 7, ty);
          ctx.lineTo(ax - dir * 2, ty - 6);
          ctx.lineTo(ax - dir * 2, ty + 6);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        } else {
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath(); ctx.arc(midX, ty, 4, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }

      // Status strip at bottom
      ctx.fillStyle = 'rgba(9,13,22,0.82)';
      ctx.fillRect(0, VIEW_H - 28, VIEW_W, 28);
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 12.5px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(statusMsg, VIEW_W / 2, VIEW_H - 10);

      // Minimap bar top-right (when zoomed in)
      if (!overviewZoom) {
        const mw = 136, mh = 64, mx = VIEW_W - mw - 10, my = 10;
        ctx.fillStyle = 'rgba(9,13,22,0.72)';
        ctx.fillRect(mx, my, mw, mh);
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.5; ctx.strokeRect(mx, my, mw, mh);
        ctx.drawImage(terCanvas, mx, my, mw, mh);
        for (const cr of crates) {
          ctx.fillStyle = '#facc15';
          ctx.fillRect(mx + (cr.x / WORLD_W) * mw - 2, my + (cr.y / WORLD_H) * mh - 2, 4, 4);
        }
        for (const f of fighters) {
          if (f.hp <= 0) continue;
          ctx.fillStyle = f.color;
          ctx.beginPath(); ctx.arc(mx + (f.x / WORLD_W) * mw, my + (f.y / WORLD_H) * mh, 3.2, 0, Math.PI * 2); ctx.fill();
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1;
        ctx.strokeRect(mx + (camX / WORLD_W) * mw, my + (camY / WORLD_H) * mh, (VIEW_W / WORLD_W) * mw, (VIEW_H / WORLD_H) * mh);
      }

      if (banner) {
        roundRectPath(ctx, VIEW_W / 2 - 210, 18, 420, 56, 12);
        ctx.fillStyle = 'rgba(9,13,22,0.92)'; ctx.fill();
        ctx.strokeStyle = banner.color; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = banner.color; ctx.font = 'bold 17px Bangers, Impact, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(banner.title, VIEW_W / 2, 41);
        ctx.fillStyle = '#f8fafc'; ctx.font = '12.5px "Space Grotesk", sans-serif';
        ctx.fillText(banner.sub, VIEW_W / 2, 62);
      }
    }

    function loop(now) {
      if (destroyed) return;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      if (!readyOverlay?.isWaiting()) stepPhysics(dt, now);
      render(now);
      rafId = requestAnimationFrame(loop);
    }

    updateHud();
    rafId = requestAnimationFrame(loop);

    function cleanup() {
      if (cleanedUp) return;
      cleanedUp = true;
      readyOverlay?.destroy();
      cancelAnimationFrame(rafId);
      clearAiTimers();
      if (endTimeout) {
        clearTimeout(endTimeout);
        endTimeout = null;
      }
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    }

    // Expose safe read-only debug/test snapshot for Playwright
    window.__PLF_WORMS_STATE__ = () => ({
      worldW: WORLD_W,
      worldH: WORLD_H,
      fighters: fighters.map((f) => ({
        id: f.id,
        x: Math.round(f.x),
        y: Math.round(f.y),
        vy: Math.round(f.vy),
        onGround: f.onGround,
        hp: f.hp,
        factionTag: f.factionTag,
        isNpc: Boolean(f.isNpc),
      })),
      npcGangCount: fighters.filter((f) => f.isNpc).length,
      npcGangNames: chosenNpcFactions.map((fac) => fac.name),
      factionCount: fighters.length,
      aliveFactions: getLivingFighters().length,
      crates: crates.length,
      weaponCrates: crates.filter((c) => c.def.kind === 'weapon').length,
      projectiles: projectiles.length,
      selectedWpn,
      statusMsg,
      finished,
      readyWaiting: Boolean(readyOverlay?.isWaiting()),
      hasExitBtn: Boolean(container.querySelector('#wm-exit-btn')),
      hasPokeAssist: activePokeIds.length > 0,
      pokeUsesLeft: pokeUses,
      pokeCooldownTurns,
      forceFinish: () => {
        for (const f of fighters) {
          if (f.id !== starterId) f.hp = 0;
        }
        finishMatch();
      },
    });

    return cleanup;
  }

  return () => {
    destroyed = true;
    closeBrief?.();
    cleanupGame?.();
  };
}
