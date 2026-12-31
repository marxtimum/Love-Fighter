// Project Love Fighter v1.6 – Crime-Fighter (1993) Inspired Turn-Based Gang Combat (11×6, 6 Location Arenas)

import { rollEnemyLoadout, computeHitAndSpread, resolveJackpotLoot, FACTION_META } from './enemyArsenal.js';
import { getActiveSquad, ensureGangRoster, GANG_CATALOG } from './gangCatalog.js';
import { getHotelGangBuff, resolveArenaForPosition } from './hotelAndStreetGangs.js';
import { drawTopDownWeapon } from './weaponSpriteRenderer.js';
import { POKEMON_CATALOG, drawPokemonSprite, ensurePokemonState, getPlayerBuddyPerks, getEffectivePokemonStats, getPokemonDisplayName } from '../core/pokemonSystem.js';
import { launchPokemonGbaBattle } from './pokemonGbaBattle.js';
import { mountComicStageShell } from '../ui/comicStageShell.js';
import { runMinigameCountdown } from '../ui/countdownOverlay.js';
import { showCenteredResultOverlay } from '../ui/centeredResultOverlay.js';

let _lastStyles = [];
export function rollBandenkampfBattleStyle(explicitStyle = null) {
  if (explicitStyle === 'gba' || explicitStyle === 'grid') return explicitStyle;
  let chosen;
  if (_lastStyles.length >= 2 && _lastStyles[_lastStyles.length - 1] === 'gba' && _lastStyles[_lastStyles.length - 2] === 'gba') {
    chosen = 'grid';
  } else if (_lastStyles.length >= 2 && _lastStyles[_lastStyles.length - 1] === 'grid' && _lastStyles[_lastStyles.length - 2] === 'grid') {
    chosen = 'gba';
  } else {
    chosen = Math.random() < 0.45 ? 'gba' : 'grid';
  }
  _lastStyles.push(chosen);
  if (_lastStyles.length > 4) _lastStyles.shift();
  return chosen;
}

const COLS = 11;
const ROWS = 6;
const GRID_X = 61;
const GRID_Y = 108;
const CELL_W = 78;
const CELL_H = 68;
const CW = 980;
const CH = 556;

const ARENA_THEMES = {
  munich_street: {
    sky1: '#1e293b', road: '#364152', tileA: '#445063', tileB: '#3c4759',
    line: '#fef08a', title: 'MÜNCHNER STRASSENKAMPF', accent: '#f59e0b',
    covers: [
      { col: 4, row: 1, hp: 55, maxHp: 55, kind: 'crate' },
      { col: 5, row: 2, hp: 70, maxHp: 70, kind: 'dumpster' },
      { col: 6, row: 3, hp: 55, maxHp: 55, kind: 'barrier' },
      { col: 4, row: 4, hp: 55, maxHp: 55, kind: 'crate' },
      { col: 7, row: 0, hp: 48, maxHp: 48, kind: 'barrier' },
      { col: 3, row: 5, hp: 48, maxHp: 48, kind: 'crate' },
    ],
  },
  harbor: {
    sky1: '#0c4a6e', road: '#2d3b4d', tileA: '#3a4c62', tileB: '#314256',
    line: '#38bdf8', title: 'HAFEN-KAI BANDENKRIEG', accent: '#38bdf8',
    covers: [
      { col: 4, row: 0, hp: 65, maxHp: 65, kind: 'container' },
      { col: 5, row: 2, hp: 55, maxHp: 55, kind: 'barrel' },
      { col: 6, row: 4, hp: 65, maxHp: 65, kind: 'container' },
      { col: 3, row: 3, hp: 50, maxHp: 50, kind: 'barrel' },
      { col: 7, row: 1, hp: 50, maxHp: 50, kind: 'crate' },
      { col: 5, row: 5, hp: 48, maxHp: 48, kind: 'barrel' },
    ],
  },
  beach_barranco: {
    sky1: '#0284c7', road: '#e2c074', tileA: '#f4dc9e', tileB: '#e9cd87',
    line: '#fef08a', title: 'PRAIA DO BARRANCO DUELL', accent: '#fb923c',
    covers: [
      { col: 4, row: 1, hp: 48, maxHp: 48, kind: 'cooler' },
      { col: 5, row: 3, hp: 60, maxHp: 60, kind: 'driftwood' },
      { col: 6, row: 1, hp: 52, maxHp: 52, kind: 'surfboard' },
      { col: 3, row: 4, hp: 48, maxHp: 48, kind: 'cooler' },
      { col: 7, row: 4, hp: 55, maxHp: 55, kind: 'driftwood' },
      { col: 5, row: 0, hp: 46, maxHp: 46, kind: 'surfboard' },
    ],
  },
  playground: {
    sky1: '#15803d', road: '#d4b15f', tileA: '#e7cc83', tileB: '#dcbf71',
    line: '#fde047', title: 'SPIELPLATZ-SHOWDOWN', accent: '#4ade80',
    covers: [
      { col: 4, row: 1, hp: 52, maxHp: 52, kind: 'bench' },
      { col: 5, row: 2, hp: 50, maxHp: 50, kind: 'hedge' },
      { col: 6, row: 4, hp: 52, maxHp: 52, kind: 'bench' },
      { col: 3, row: 2, hp: 48, maxHp: 48, kind: 'toybox' },
      { col: 7, row: 1, hp: 48, maxHp: 48, kind: 'hedge' },
      { col: 4, row: 5, hp: 46, maxHp: 46, kind: 'toybox' },
    ],
  },
  forest_east: {
    sky1: '#14532d', road: '#466a38', tileA: '#558042', tileB: '#4b7339',
    line: '#bef264', title: 'BAYERISCHER WALD GEFECHT', accent: '#84cc16',
    covers: [
      { col: 4, row: 0, hp: 60, maxHp: 60, kind: 'log' },
      { col: 5, row: 2, hp: 72, maxHp: 72, kind: 'boulder' },
      { col: 6, row: 3, hp: 60, maxHp: 60, kind: 'log' },
      { col: 3, row: 4, hp: 52, maxHp: 52, kind: 'hay' },
      { col: 7, row: 1, hp: 68, maxHp: 68, kind: 'boulder' },
      { col: 5, row: 5, hp: 50, maxHp: 50, kind: 'hay' },
    ],
  },
  storefront: {
    sky1: '#311042', road: '#475569', tileA: '#5b6779', tileB: '#4f5a6b',
    line: '#f472b6', title: 'LUXUSMEILE-ESKALATION', accent: '#f472b6',
    covers: [
      { col: 4, row: 1, hp: 65, maxHp: 65, kind: 'planter' },
      { col: 5, row: 3, hp: 58, maxHp: 58, kind: 'barrier' },
      { col: 6, row: 1, hp: 65, maxHp: 65, kind: 'planter' },
      { col: 3, row: 4, hp: 52, maxHp: 52, kind: 'barrier' },
      { col: 7, row: 4, hp: 65, maxHp: 65, kind: 'planter' },
      { col: 5, row: 0, hp: 50, maxHp: 50, kind: 'crate' },
    ],
  },
};

function cellCenter(col, row) {
  return {
    x: GRID_X + col * CELL_W + CELL_W / 2,
    y: GRID_Y + row * CELL_H + CELL_H / 2,
  };
}

function distTiles(a, b) {
  return Math.max(Math.abs(a.col - b.col), Math.abs(a.row - b.row));
}

export function launchGangCombat(container, player, options, deps, onFinish) {
  const chosenStyle = rollBandenkampfBattleStyle(options?.battleStyle || null);
  if (chosenStyle === 'gba') {
    const gbaHandle = launchPokemonGbaBattle(
      container,
      player,
      {
        ...options,
        mode: 'gang_battle',
        faction: options?.faction || 'police',
        severity: options?.severity || 2,
      },
      {
        ...deps,
        portraits: deps?.portraits || (typeof window !== 'undefined' ? window.__PLF_PORTRAITS__ : null),
        onHudSync: deps?.onHudSync || (typeof window !== 'undefined' ? window.__PLF_HUD_SYNC__ : null),
      },
      onFinish
    );
    return () => gbaHandle?.cleanup?.();
  }

  const {
    weaponsCatalog,
    weaponImages,
    drawCharacter,
    sound,
  } = deps;

  const faction = options?.faction || 'police';
  const severity = Math.min(5, Math.max(1, options?.severity || 2));
  const arenaKey = options?.arena || resolveArenaForPosition(player, options?.buildingId || null, faction) || FACTION_META[faction]?.arena || 'munich_street';
  const theme = ARENA_THEMES[arenaKey] || ARENA_THEMES.munich_street;
  const hotelBuff = getHotelGangBuff(player);
  const title = options?.title || `${FACTION_META[faction]?.emoji || '⚔️'} BANDENKAMPF: ${theme.title}`;
  const subtitle = options?.subtitle || `${FACTION_META[faction]?.label || 'Gegner'} · ${COLS}×${ROWS} Taktik-Arena · Vorwärts feuern`;

  ensureGangRoster(player);
  ensurePokemonState(player);
  const buddyPerks = getPlayerBuddyPerks(player);
  const squadProfiles = getActiveSquad(player, 4);

  // Build allied units (left side: cols 0-1) with Hotel Lazarett & Moral-Buff + real HP scaling
  const units = [];
  const basePlayerHp = 115 + Math.round((player.stats?.kraft || 50) * 0.55);
  const fullPlayerHp = Math.round(basePlayerHp * hotelBuff.hpMult);
  const rawHpRatio =
    Number.isFinite(player?.hp) && Number.isFinite(player?.maxHp) && player.maxHp > 0
      ? player.hp / player.maxHp
      : 1;
  const startHpRatio = Math.max(0.25, Math.min(1, rawHpRatio));
  const playerHp = Math.max(1, Math.round(fullPlayerHp * startHpRatio));
  const playerStartShield = buddyPerks.schiggyStartShield > 0 ? 10 : 0;
  units.push({
    id: 'player',
    team: 'ally',
    isPlayer: true,
    name: player.nickname || player.name,
    shortName: player.id === 'prollo' ? 'Tobi' : 'Anni',
    kind: player.id === 'prollo' ? 'prollo' : 'mausi',
    weaponId: player.equippedWeapon || 'faust',
    kraft: player.stats?.kraft || 50,
    hirn: player.stats?.hirn || 50,
    charme: player.stats?.charme || 50,
    hp: playerHp,
    maxHp: fullPlayerHp,
    shield: playerStartShield,
    col: 1,
    row: 2,
    inCover: false,
    stunTurns: 0,
    slowTurns: 0,
    burnTurns: 0,
    alive: true,
    muzzle: 0,
    hurtFlash: 0,
  });

  const allyRows = [1, 3, 0, 4, 5];
  squadProfiles.forEach((m, idx) => {
    const col = idx < 2 ? 0 : 1;
    const row = allyRows[idx] ?? (idx % ROWS);
    const maxHp = Math.round((m.maxHp || 110) * hotelBuff.hpMult);
    units.push({
      id: `ally_${m.id}`,
      memberId: m.id,
      team: 'ally',
      isPlayer: false,
      name: m.name,
      shortName: m.shortName,
      kind: 'civilian',
      gangProfile: m,
      weaponId: m.weaponId || m.startWeapon || 'faust',
      kraft: m.kraft || 60,
      hirn: m.hirn || 50,
      charme: m.charme || 50,
      hp: maxHp,
      maxHp,
      shield: 0,
      col,
      row,
      inCover: false,
      stunTurns: 0,
      slowTurns: 0,
      burnTurns: 0,
      alive: true,
      muzzle: 0,
      hurtFlash: 0,
    });
  });

  // Spawn up to 2 active Pokémon companions on free ally cells (col 0 or 1, rows not taken)
  const activePokeIds = (Array.isArray(player?.activePokemon) ? player.activePokemon : [])
    .filter((id) => Boolean(POKEMON_CATALOG[id]))
    .slice(0, 2);
  const candidateAllyCells = [];
  for (const col of [1, 0, 2]) {
    for (const row of [2, 1, 3, 0, 4, 5]) {
      candidateAllyCells.push({ col, row });
    }
  }
  activePokeIds.forEach((pokeId, pIdx) => {
    const def = POKEMON_CATALOG[pokeId];
    const freeCell = candidateAllyCells.find(
      (cell) => !units.some((u) => u.col === cell.col && u.row === cell.row)
    ) || { col: 0, row: (4 + pIdx) % ROWS };
    const eff = getEffectivePokemonStats(player, pokeId);
    const displayName = getPokemonDisplayName(player, pokeId);
    const pokeMaxHp = Math.round((eff.hp || def.hp || 95) * hotelBuff.hpMult);
    units.push({
      id: `poke_${pokeId}_${pIdx}`,
      team: 'ally',
      isPlayer: false,
      isPokemon: true,
      pokeId,
      pokeDef: def,
      name: displayName,
      shortName: displayName,
      kind: 'pokemon',
      weaponId: 'faust',
      kraft: Math.round((eff.atk || def.atk || 22) * 2.1),
      hirn: 72,
      charme: 65,
      hp: pokeMaxHp,
      maxHp: pokeMaxHp,
      shield: def.id === 'schiggy' ? 10 : 0,
      moveCooldown: 0,
      maxMoveCooldown: def.cooldown || 2,
      col: freeCell.col,
      row: freeCell.row,
      inCover: false,
      stunTurns: 0,
      slowTurns: 0,
      burnTurns: 0,
      alive: true,
      muzzle: 0,
      hurtFlash: 0,
    });
  });

  // Build enemy units (right side: cols 9-10)
  const enemyCount = Math.min(6, Math.max(2, options?.enemyCount ?? (2 + Math.floor(severity * 0.8))));
  const enemySlots = [
    { col: 9, row: 2 },
    { col: 9, row: 1 },
    { col: 9, row: 3 },
    { col: 10, row: 0 },
    { col: 10, row: 4 },
    { col: 10, row: 5 },
  ];
  const jackpotUnits = [];
  for (let i = 0; i < enemyCount; i++) {
    const forceJp = Boolean(options?.forceJackpot && i === 0);
    const load = rollEnemyLoadout(faction, severity, weaponsCatalog, forceJp);
    const hp = 56 + severity * 18 + (load.isJackpot ? 32 : 0);
    const slot = enemySlots[i] || { col: 10, row: i % ROWS };
    const unit = {
      id: `enemy_${i}`,
      team: 'enemy',
      isPlayer: false,
      name: load.name,
      shortName: load.isJackpot ? load.jackpotTitle : load.name.split(' ')[0],
      label: load.label,
      kind: load.kind,
      weaponId: load.weaponId,
      hirn: load.hirn,
      kraft: 38 + severity * 10,
      hp,
      maxHp: hp,
      col: slot.col,
      row: slot.row,
      inCover: false,
      stunTurns: 0,
      slowTurns: 0,
      burnTurns: 0,
      alive: true,
      isJackpot: load.isJackpot,
      bonusCash: load.bonusCash,
      jackpotTitle: load.jackpotTitle,
      muzzle: 0,
      hurtFlash: 0,
    };
    units.push(unit);
    if (load.isJackpot) jackpotUnits.push(unit);
  }

  // Location-themed covers in middle columns (3..7)
  const covers = theme.covers.map((c) => ({ ...c }));

  // State
  let round = 1;
  let turnOrder = [];
  let turnIndex = 0;
  let autoGang = false;
  let busy = false;
  let finished = false;
  let negotiateOpen = false;
  let surrendered = false;
  let surrenderChoice = null;
  let paydayCash = 0;
  let hoverCell = null;
  let projectiles = [];
  let popups = [];
  let logText = jackpotUnits.length > 0
    ? `⚠️ ACHTUNG: ${jackpotUnits.map((j) => j.jackpotTitle).join(', ')} im Gefecht!`
    : 'Dein Zug! Klicke ein grünes Feld (Bewegen) oder einen roten Gegner in deiner Reihe (Feuern).';
  let rafId = 0;
  let timers = [];
  let resultOverlay = null;
  let finishDispatched = false;
  let finishPayload = null;
  const destroyed = { value: false };
  const hasHostAbortBar = () => Boolean(container.closest('.modal-card')?.querySelector('.minigame-abort-bar'));

  function getPlayerHpSnapshot() {
    const pUnit = units.find((u) => u.isPlayer);
    const ratio = pUnit ? Math.max(0, Math.min(1, pUnit.hp / Math.max(1, pUnit.maxHp))) : 0;
    const after = Math.max(0, Math.round((Number.isFinite(player?.maxHp) && player.maxHp > 0 ? player.maxHp : 100) * ratio));
    return { playerHpRatio: ratio, playerHpAfter: after };
  }

  function schedule(fn, ms) {
    const id = window.setTimeout(() => {
      if (!destroyed.value && !finished) fn();
    }, ms);
    timers.push(id);
    return id;
  }

  function completeFightOnce(overridePayload = null) {
    if (finishDispatched || destroyed.value) return;
    finishDispatched = true;
    const hpSnap = getPlayerHpSnapshot();
    const payload = overridePayload || finishPayload || {
      wonFight: false,
      surrendered,
      surrenderChoice,
      playerHpRatio: hpSnap.playerHpRatio,
      playerHpAfter: hpSnap.playerHpAfter,
      paydayCash,
      faction,
      jackpotKills: 0,
      bonusCash: 0,
      lootedWeapons: [],
      summary: logText,
    };
    cleanup();
    onFinish(payload);
  }

  function rebuildTurnOrder() {
    const allies = units.filter((u) => u.alive && u.team === 'ally');
    const enemies = units.filter((u) => u.alive && u.team === 'enemy');
    turnOrder = [...allies, ...enemies].map((u) => u.id);
    turnIndex = 0;
  }
  rebuildTurnOrder();

  function getActiveUnit() {
    while (turnOrder.length > 0) {
      if (turnIndex >= turnOrder.length) {
        round++;
        // End-of-round passives (Wade heals, burn damage, Pokémon cooldowns)
        for (const u of units) {
          if (u.alive && u.isPokemon && u.moveCooldown > 0) {
            u.moveCooldown = Math.max(0, u.moveCooldown - 1);
          }
          if (u.alive && u.memberId === 'wade' && u.hp < u.maxHp) {
            u.hp = Math.min(u.maxHp, u.hp + 10);
            addPopup(u.col, u.row, '+10 HP', '#4ade80');
          }
          if (u.alive && u.burnTurns > 0) {
            u.burnTurns--;
            const burnDmg = Math.round(10 * (u.team === 'enemy' ? buddyPerks.glumandaBurnMult : 1));
            applyDamage(u, burnDmg, '#f97316', `🔥 -${burnDmg}`);
          }
        }
        rebuildTurnOrder();
        if (checkWinLose()) return null;
      }
      const u = units.find((x) => x.id === turnOrder[turnIndex]);
      if (u && u.alive) return u;
      turnIndex++;
    }
    return null;
  }

  function isOccupied(col, row) {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return true;
    if (units.some((u) => u.alive && u.col === col && u.row === row)) return true;
    if (covers.some((c) => c.hp > 0 && c.col === col && c.row === row)) return true;
    return false;
  }

  function isNextToCover(col, row) {
    return covers.some(
      (c) => c.hp > 0 && Math.abs(c.col - col) + Math.abs(c.row - row) === 1
    );
  }

  function addPopup(col, row, text, color = '#fef08a') {
    const pt = cellCenter(col, row);
    popups.push({
      x: pt.x + (Math.random() - 0.5) * 18,
      y: pt.y - 22,
      text,
      color,
      life: 1.15,
      maxLife: 1.15,
    });
  }

  function spawnShot(fromUnit, targetCol, targetRow, color, speed = 720, onArrive) {
    const s = cellCenter(fromUnit.col, fromUnit.row);
    const t = cellCenter(targetCol, targetRow);
    const dist = Math.hypot(t.x - s.x, t.y - s.y) || 1;
    const duration = Math.max(0.12, Math.min(0.45, dist / speed));
    projectiles.push({
      sx: s.x,
      sy: s.y,
      tx: t.x,
      ty: t.y,
      t: 0,
      dur: duration,
      color,
      weaponId: fromUnit.weaponId,
      onArrive,
    });
  }

  function applyDamage(target, dmg, color = '#ef4444', customText = null, opts = null) {
    if (!target || !target.alive) return;
    let finalDmg = dmg;
    if (target.inCover && !opts?.ignoreCover) finalDmg = Math.round(finalDmg * 0.72);
    if (target.memberId === 'cyber_arnie') finalDmg = Math.round(finalDmg * 0.75);
    finalDmg = Math.max(4, finalDmg);
    if ((target.shield || 0) > 0) {
      const absorbed = Math.min(target.shield, finalDmg);
      target.shield -= absorbed;
      finalDmg -= absorbed;
      addPopup(target.col, target.row, `🛡️ -${absorbed}`, '#38bdf8');
      if (finalDmg <= 0) {
        target.hurtFlash = 0.14;
        return;
      }
    }
    target.hp = Math.max(0, target.hp - finalDmg);
    target.hurtFlash = 0.25;
    addPopup(target.col, target.row, customText || `-${finalDmg}`, color);
    if (target.hp <= 0) {
      target.alive = false;
      addPopup(target.col, target.row, 'K.O.!', '#fef08a');
    }
  }

  function getWeapon(u) {
    if (u?.isPokemon && u.pokeDef) {
      return {
        id: `poke_${u.pokeId}`,
        emoji: u.pokeDef.emoji || '⚡',
        shortName: u.pokeDef.moveName || u.pokeDef.name,
        range: Math.max(2, Math.round(u.pokeDef.range || 3)),
        combatPower: u.pokeDef.atk || 24,
        fireStyle: 'poke',
      };
    }
    return weaponsCatalog[u.weaponId] || weaponsCatalog.faust;
  }

  function getMoveCells(u) {
    const maxStep = u.slowTurns > 0 ? 1 : 2;
    const res = [];
    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r < ROWS; r++) {
        if (Math.abs(c - u.col) + Math.abs(r - u.row) <= maxStep && !isOccupied(c, r)) {
          res.push({ col: c, row: r });
        }
      }
    }
    return res;
  }

  // Forward-only lane shooting: units can ONLY fire straight ahead on their OWN row!
  function isValidForwardTarget(u, t) {
    if (!u || !t || !t.alive || t.team === u.team) return false;
    if (t.row !== u.row) return false;
    const range = getWeapon(u).range || 1;
    if (u.team === 'ally') {
      return t.col > u.col && t.col - u.col <= range;
    }
    return t.col < u.col && u.col - t.col <= range;
  }

  function getTargetsInRange(u) {
    return units.filter((t) => isValidForwardTarget(u, t));
  }

  function performAttack(attacker, target) {
    busy = true;
    const w = getWeapon(attacker);
    const d = distTiles(attacker, target);
    const targetCovered = target.inCover || isNextToCover(target.col, target.row);
    const baseHit = computeHitAndSpread(attacker.hirn, w, d, targetCovered);
    const hitChance = attacker.team === 'ally' && hotelBuff.accBonus > 0
      ? Math.min(97, Math.round(baseHit.hitChance + hotelBuff.accBonus))
      : baseHit.hitChance;
    const rowMissChance = Math.max(0.03, Math.min(0.68, (100 - hitChance) / 100));
    const hitRoll = Math.random() * 100;
    const isHit = hitRoll <= hitChance;
    attacker.muzzle = 0.18;
    sound?.shot?.();

    const colorMap = {
      paint: '#a3e635',
      taser: '#38bdf8',
      flamethrower: '#f97316',
      railgun: '#22d3ee',
      rpg: '#ef4444',
      minigun: '#fde047',
      katana: '#f8fafc',
      handbag: '#f472b6',
    };
    const shotColor =
      attacker.isPokemon && attacker.pokeDef?.typeColor
        ? attacker.pokeDef.typeColor
        : colorMap[w.fireStyle] || '#fbbf24';

    // Determine impact cell (if missed, stray to adjacent row like a wild Minigun-Oma!)
    let landCol = target.col;
    let landRow = target.row;
    if (!isHit) {
      const dr = Math.random() < 0.5 ? -1 : 1;
      landRow = Math.max(0, Math.min(ROWS - 1, target.row + dr));
      if (Math.random() < rowMissChance * 0.5) {
        landCol = Math.max(0, Math.min(COLS - 1, target.col + (Math.random() < 0.5 ? -1 : 1)));
      }
    }

    const burstCount = w.fireStyle === 'minigun' ? 3 : w.fireStyle === 'dual_pistol' ? 2 : w.fireStyle === 'tommy' ? 2 : 1;

    for (let b = 0; b < burstCount; b++) {
      schedule(() => {
        spawnShot(attacker, landCol, landRow, shotColor, w.fireStyle === 'railgun' ? 1200 : 760, () => {
          if (b < burstCount - 1) return; // Resolve damage on final tracer
          const basePower = (w.combatPower || 20) * 0.62 + (attacker.kraft || 50) * 0.22;
          const critBonus = (attacker.memberId === 'harley_quinn' ? 0.25 : attacker.memberId === 'beatrix' || w.fireStyle === 'katana' ? 0.28 : attacker.memberId === 'john_wick' ? 0.3 : 0.1);
          const isCrit = isHit && Math.random() < critBonus;
          let dmg = Math.round(basePower * (isCrit ? 1.45 : 1) * (attacker.team === 'ally' ? hotelBuff.dmgMult : 1));
          if (attacker.memberId === 'furiosa' && d >= 3) dmg = Math.round(dmg * 1.15);

          if (isHit) {
            sound?.tone?.(520, 0.06, 'triangle', 0.08);
            applyDamage(target, dmg, isCrit ? '#fde047' : '#ef4444', isCrit ? `💥 CRIT -${dmg}!` : `-${dmg}`);
            // Status effects
            if (w.fireStyle === 'taser' || w.fireStyle === 'chair' || w.fireStyle === 'mallet' || attacker.memberId === 'bud_spencer') {
              if (Math.random() < 0.45 && target.alive) {
                target.stunTurns = 1;
                addPopup(target.col, target.row, '⚡ BETÄUBT!', '#38bdf8');
              }
            } else if (w.fireStyle === 'paint') {
              target.slowTurns = 2;
              addPopup(target.col, target.row, '🎨 VERKLEBT!', '#a3e635');
            } else if (w.fireStyle === 'flamethrower') {
              target.burnTurns = 2;
              addPopup(target.col, target.row, '🔥 BRENNT!', '#f97316');
            }

            // AoE splash for RPG / Flammenwerfer
            if ((w.aoeRadius || 0) >= 1) {
              const splashDmg = Math.round(dmg * 0.55);
              for (const other of units) {
                if (other.alive && other.id !== target.id && distTiles(other, target) <= 1) {
                  applyDamage(other, splashDmg, '#fb923c', `🔥 -${splashDmg}`);
                }
              }
            }
            // Railgun pierces behind target
            if (w.fireStyle === 'railgun') {
              for (const other of units) {
                if (other.alive && other.id !== target.id && other.row === target.row && other.team !== attacker.team) {
                  applyDamage(other, Math.round(dmg * 0.65), '#22d3ee', `⚡ -${Math.round(dmg * 0.65)}`);
                }
              }
            }
            if (!target.alive && attacker.memberId && player.gangRoster?.[attacker.memberId]) {
              player.gangRoster[attacker.memberId].kills = (player.gangRoster[attacker.memberId].kills || 0) + 1;
            }
            logText = `${attacker.shortName} trifft ${target.shortName} mit ${w.emoji} ${w.shortName} (${hitChance}% Chance)${isCrit ? ' – VOLLE WUCHT!' : ''}!`;
          } else {
            // Missed shot lands on stray cell (damage cover or accidentally clip bystander!)
            const coverHit = covers.find((c) => c.hp > 0 && c.col === landCol && c.row === landRow);
            const strayUnit = units.find((u) => u.alive && u.col === landCol && u.row === landRow && u.id !== attacker.id);
            if (coverHit) {
              coverHit.hp = Math.max(0, coverHit.hp - Math.round(dmg * 0.8));
              addPopup(landCol, landRow, 'DECKUNG!', '#fb923c');
              logText = `💨 ${attacker.shortName} (${w.shortName}, 🧠${attacker.hirn}) verfehlt und zerlegt eine Kiste!`;
            } else if (strayUnit) {
              const strayDmg = Math.round(dmg * 0.5);
              applyDamage(strayUnit, strayDmg, '#fb923c', `STREUUNG -${strayDmg}`);
              logText = `💨 ${attacker.shortName} streut wild vorbei – erwischt versehentlich ${strayUnit.shortName}!`;
            } else {
              addPopup(landCol, landRow, 'DANEBEN!', '#cbd5e1');
              logText = `💨 ${attacker.shortName} schießt mit ${w.shortName} (🧠${attacker.hirn} / ${hitChance}%) wild in die Nachbarreihe!`;
            }
            sound?.tone?.(210, 0.08, 'sawtooth', 0.05);
          }

          if (!checkWinLose()) {
            schedule(() => endTurn(), 340);
          }
        });
      }, b * 95);
    }
  }

  function performMove(u, col, row) {
    busy = true;
    u.col = col;
    u.row = row;
    u.inCover = isNextToCover(col, row);
    sound?.click?.();
    logText = `${u.shortName} rückt vor auf (${col + 1},${row + 1})${u.inCover ? ' – in Deckung!' : '.'}`;
    schedule(() => {
      // Allow a quick shot right after moving if player/AI? Keep it crisp: 1 action = move OR shoot (Crime Fighter pace)
      endTurn();
    }, 220);
  }

  function performCover(u) {
    busy = true;
    u.inCover = true;
    addPopup(u.col, u.row, '🛡️ DECKUNG', '#38bdf8');
    logText = `${u.shortName} geht in Deckung (+28 % Schutz)!`;
    schedule(() => endTurn(), 240);
  }

  function performPokemonSpecial(u) {
    if (!u || !u.isPokemon || !u.pokeDef || u.moveCooldown > 0 || busy || finished) return;
    busy = true;
    const def = u.pokeDef;
    const eff = def.moveEffect || 'burst';
    u.moveCooldown = u.maxMoveCooldown || def.cooldown || 2;
    u.muzzle = 0.24;
    sound?.shinySparkle?.() || sound?.tone?.(640, 0.09, 'triangle', 0.09);

    const enemies = units.filter((x) => x.alive && x.team === 'enemy');
    const allies = units.filter((x) => x.alive && x.team === 'ally');
    const playerUnit = units.find((x) => x.isPlayer && x.alive);

    // Pick lane target if present, else nearest living enemy
    const laneTargets = getTargetsInRange(u);
    enemies.sort((a, b) => distTiles(u, a) - distTiles(u, b));
    const target = laneTargets.length > 0 ? laneTargets[0] : enemies[0] || null;
    const baseDmg = Math.round((def.atk || 24) * 1.35 * hotelBuff.dmgMult);
    const col = def.typeColor || '#facc15';

    const finishSpecial = () => {
      if (!checkWinLose()) {
        schedule(() => endTurn(), 340);
      }
    };

    if (!target) {
      addPopup(u.col, u.row, `${def.emoji} ${def.moveName}!`, col);
      logText = `${def.emoji} ${u.shortName} setzt ${def.moveName} ein!`;
      finishSpecial();
      return;
    }

    spawnShot(u, target.col, target.row, col, 900, () => {
      switch (eff) {
        case 'stun': {
          applyDamage(target, baseDmg, '#facc15', `⚡ -${baseDmg}`);
          if (target.alive) {
            target.stunTurns = 1;
            addPopup(target.col, target.row, '⚡ BETÄUBT!', '#facc15');
          }
          logText = `⚡ ${u.shortName} trifft ${target.shortName} mit ${def.moveName} — betäubt!`;
          break;
        }
        case 'shield_push': {
          applyDamage(target, Math.round(baseDmg * 0.9), '#38bdf8', `💧 -${Math.round(baseDmg * 0.9)}`);
          if (target.alive && target.col + 1 < COLS && !isOccupied(target.col + 1, target.row)) {
            target.col += 1;
            addPopup(target.col, target.row, 'WEGGESPÜLT!', '#38bdf8');
          }
          u.shield = (u.shield || 0) + 15;
          if (playerUnit) {
            playerUnit.shield = (playerUnit.shield || 0) + 15;
            addPopup(playerUnit.col, playerUnit.row, '🛡️ +15', '#38bdf8');
          }
          logText = `💧 ${u.shortName} nutzt ${def.moveName}: Rückstoß & +15 Wasserschild!`;
          break;
        }
        case 'pierce_confuse': {
          applyDamage(target, baseDmg, '#c084fc', `👻 -${baseDmg}`, { ignoreCover: true });
          if (target.alive) {
            target.slowTurns = 2;
            if (Math.random() < 0.55) target.stunTurns = 1;
            addPopup(target.col, target.row, 'VERWIRRT!', '#c084fc');
          }
          logText = `👻 ${u.shortName} durchdringt Deckung mit ${def.moveName}!`;
          break;
        }
        case 'burn': {
          const d = Math.round(baseDmg * buddyPerks.glumandaBurnMult);
          applyDamage(target, d, '#f97316', `🔥 -${d}`);
          if (target.alive) {
            target.burnTurns = 2;
            addPopup(target.col, target.row, '🔥 BRENNT!', '#f97316');
          }
          logText = `🔥 ${u.shortName} setzt ${def.moveName} ein — Nachbrand aktiv!`;
          break;
        }
        case 'root_heal': {
          applyDamage(target, Math.round(baseDmg * 0.85), '#4ade80', `🌿 -${Math.round(baseDmg * 0.85)}`);
          if (target.alive) target.slowTurns = 1;
          u.hp = Math.min(u.maxHp, u.hp + 18);
          addPopup(u.col, u.row, '+18 HP', '#4ade80');
          const wounded = allies.slice().sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
          if (wounded && wounded.id !== u.id) {
            wounded.hp = Math.min(wounded.maxHp, wounded.hp + 18);
            addPopup(wounded.col, wounded.row, '+18 HP', '#4ade80');
          }
          logText = `🌿 ${u.shortName} fesselt mit ${def.moveName} & heilt das Team!`;
          break;
        }
        case 'morale': {
          applyDamage(target, Math.round(baseDmg * 0.72), '#fde047', `✨ -${Math.round(baseDmg * 0.72)}`);
          for (const a of allies) {
            a.hp = Math.min(a.maxHp, a.hp + 12);
            addPopup(a.col, a.row, '+12 HP', '#fde047');
          }
          if (playerUnit) playerUnit.shield = (playerUnit.shield || 0) + 10;
          logText = `✨ ${u.shortName} stärkt die Crew mit ${def.moveName} (+12 HP & +10 Schild)!`;
          break;
        }
        case 'sleep': {
          const targets2 = enemies.slice(0, 2);
          for (const e of targets2) {
            applyDamage(e, Math.round(baseDmg * 0.5), '#f9a8d4', `🎵 -${Math.round(baseDmg * 0.5)}`);
            if (e.alive) {
              e.stunTurns = 1;
              addPopup(e.col, e.row, '💤 SCHLÄFT', '#f9a8d4');
            }
          }
          logText = `🎵 ${u.shortName} singt ${def.moveName} — ${targets2.length} Gegner schlummern!`;
          break;
        }
        case 'payday': {
          applyDamage(target, Math.round(baseDmg * 0.95), '#fde047', `💰 -${Math.round(baseDmg * 0.95)}`);
          const coins = Math.round(120 * buddyPerks.mauziCashMult);
          paydayCash += coins;
          addPopup(u.col, u.row, `+${coins} €`, '#fde047');
          logText = `💰 ${u.shortName} trifft mit ${def.moveName} — +${coins} € Extrabeute!`;
          break;
        }
        case 'chaos': {
          applyDamage(target, Math.round(baseDmg * 0.85), '#facc15', `🌀 -${Math.round(baseDmg * 0.85)}`);
          const other = enemies.find((e) => e.alive && e.id !== target.id);
          if (other) {
            applyDamage(other, Math.round(baseDmg * 0.65), '#38bdf8', `🌀 -${Math.round(baseDmg * 0.65)}`);
          }
          logText = `🌀 ${u.shortName} entfesselt ${def.moveName} auf mehrere Gegner!`;
          break;
        }
        case 'burst': {
          applyDamage(target, baseDmg, '#fb923c', `🔥 -${baseDmg}`);
          if (target.alive) target.burnTurns = 1;
          for (const other of enemies) {
            if (other.alive && other.id !== target.id && distTiles(other, target) <= 1) {
              applyDamage(other, Math.round(baseDmg * 0.55), '#fb923c', `🔥 -${Math.round(baseDmg * 0.55)}`);
            }
          }
          logText = `🔥 ${u.shortName} fegt mit ${def.moveName} durch die Reihen!`;
          break;
        }
        case 'armor_break': {
          const d = Math.round(baseDmg * 1.3 * buddyPerks.macholloMeleeMult);
          applyDamage(target, d, '#fb7185', `💪 -${d}`, { ignoreCover: true });
          const nearCov = covers.find((c) => c.hp > 0 && distTiles(c, target) <= 1);
          if (nearCov) {
            nearCov.hp = 0;
            addPopup(nearCov.col, nearCov.row, 'ZERBRÖSELT!', '#fb923c');
          }
          logText = `💪 ${u.shortName} sprengt Deckung mit ${def.moveName}!`;
          break;
        }
        case 'teleport': {
          applyDamage(target, Math.round(baseDmg * 0.85), '#c084fc', `🔮 -${Math.round(baseDmg * 0.85)}`, { ignoreCover: true });
          u.shield = (u.shield || 0) + 18;
          if (playerUnit) playerUnit.shield = (playerUnit.shield || 0) + 12;
          const safeMove = getMoveCells(u).find((m) => isNextToCover(m.col, m.row));
          if (safeMove) {
            u.col = safeMove.col;
            u.row = safeMove.row;
            u.inCover = true;
          }
          addPopup(u.col, u.row, '🔮 TELEPORT!', '#c084fc');
          logText = `🔮 ${u.shortName} nutzt ${def.moveName} — Schutzschild & Stellungswechsel!`;
          break;
        }
        case 'block': {
          applyDamage(target, baseDmg, '#94a3b8', `🛡️ -${baseDmg}`);
          u.shield = (u.shield || 0) + 22;
          if (playerUnit) {
            playerUnit.shield = (playerUnit.shield || 0) + 10;
            addPopup(playerUnit.col, playerUnit.row, '🛡️ +10', '#38bdf8');
          }
          addPopup(u.col, u.row, '🛡️ +22', '#38bdf8');
          logText = `🛡️ ${u.shortName} rammt mit ${def.moveName} & baut Barriere auf!`;
          break;
        }
        case 'dragon_pierce': {
          const sameRow = enemies.filter((e) => e.alive && e.row === target.row);
          const hitList = sameRow.length > 0 ? sameRow : [target];
          for (const e of hitList) {
            applyDamage(e, Math.round(baseDmg * 1.1), '#6366f1', `🐉 -${Math.round(baseDmg * 1.1)}`, { ignoreCover: true });
          }
          logText = `🐉 ${u.shortName} entfesselt ${def.moveName} — durchbricht die gesamte Reihe!`;
          break;
        }
        default: {
          applyDamage(target, baseDmg, col, `${def.emoji} -${baseDmg}`);
          logText = `${def.emoji} ${u.shortName} setzt ${def.moveName} ein!`;
        }
      }
      updateHud();
      finishSpecial();
    });
  }

  function completeSurrender(choice) {
    if (finished) return;
    finished = true;
    negotiateOpen = false;
    surrendered = true;
    surrenderChoice = choice;
    const hpSnap = getPlayerHpSnapshot();
    const labelMap = {
      police_jail: 'Du ergibst dich der Polizei (1 Rd. Revier, HP gerettet!).',
      cash25: 'Du zahlst 25 % Bargeld als Tribut und ziehst dich geordnet zurück.',
      loot_item: 'Du überlässt 1 Beute-Item als Tribut und entkommst.',
      weapon: 'Du gibst deine ausgerüstete Waffe ab und kommst davon.',
      abra_teleport: '🔮 Abra teleportiert die gesamte Crew gratis in Sicherheit!',
    };
    logText = labelMap[choice] || 'Verhandlung beendet — Rückzug.';
    if (choice === 'abra_teleport') sound?.shinySparkle?.();
    else sound?.tone?.(240, 0.14, 'triangle', 0.08);
    finishPayload = {
      wonFight: false,
      surrendered: true,
      surrenderChoice: choice,
      playerHpRatio: hpSnap.playerHpRatio,
      playerHpAfter: hpSnap.playerHpAfter,
      paydayCash,
      faction,
      jackpotKills: 0,
      bonusCash: 0,
      lootedWeapons: [],
      summary: logText,
    };
    if (elNegotiate) elNegotiate.style.display = 'none';
    if (elSurrenderBtn) elSurrenderBtn.style.display = 'none';
    if (elActions) elActions.style.display = 'none';
    updateHud();
    resultOverlay = showCenteredResultOverlay(elModalBody || container, {
      won: false,
      stampText: choice === 'abra_teleport' ? 'TELEPORT!' : 'RÜCKZUG',
      summaryHtml: `🏳️ ${logText}`,
      exitBtnId: 'gc-exit-btn',
      accentColor: choice === 'abra_teleport' ? '#c084fc' : '#f59e0b',
      onExit: () => completeFightOnce(),
    });
  }

  function runAiTurn(u) {
    busy = true;
    if (u.stunTurns > 0) {
      u.stunTurns--;
      addPopup(u.col, u.row, 'BETÄUBT!', '#38bdf8');
      logText = `${u.shortName} ist noch betäubt und setzt aus!`;
      schedule(() => endTurn(), 420);
      return;
    }

    if (u.isPokemon && u.moveCooldown === 0 && units.some((x) => x.alive && x.team === 'enemy')) {
      performPokemonSpecial(u);
      return;
    }

    const targets = getTargetsInRange(u);
    if (targets.length > 0) {
      // Prefer lowest HP or highest threat target
      targets.sort((a, b) => a.hp - b.hp);
      performAttack(u, targets[0]);
      return;
    }

    // Move closer to nearest living opponent
    const foes = units.filter((x) => x.alive && x.team !== u.team);
    if (foes.length === 0) {
      endTurn();
      return;
    }
    foes.sort((a, b) => distTiles(u, a) - distTiles(u, b));
    const goal = foes[0];
    const moves = getMoveCells(u);
    if (moves.length === 0) {
      performCover(u);
      return;
    }
    const desiredRange = Math.max(1, Math.min(3, getWeapon(u).range || 1));
    moves.sort((a, b) => {
      const scoreCell = (m) => {
        const rowDiff = Math.abs(m.row - goal.row);
        const onCorrectSide = u.team === 'ally' ? m.col < goal.col : m.col > goal.col;
        const distCol = Math.abs(m.col - goal.col);
        return rowDiff * 10 + (onCorrectSide ? 0 : 12) + Math.abs(distCol - desiredRange);
      };
      return scoreCell(a) - scoreCell(b);
    });
    performMove(u, moves[0].col, moves[0].row);
  }

  function endTurn() {
    busy = false;
    const prev = units.find((u) => u.id === turnOrder[turnIndex]);
    if (prev && prev.slowTurns > 0) prev.slowTurns--;
    turnIndex++;
    if (checkWinLose()) return;
    const next = getActiveUnit();
    if (!next) return;
    if (next.stunTurns > 0) {
      next.stunTurns--;
      addPopup(next.col, next.row, 'BETÄUBT!', '#38bdf8');
      logText = `${next.shortName} ist betäubt und setzt diese Runde aus!`;
      busy = true;
      schedule(() => endTurn(), 450);
      return;
    }
    if (next.team === 'enemy' || (!next.isPlayer && autoGang)) {
      schedule(() => runAiTurn(next), 320);
    } else {
      logText = next.isPokemon && next.moveCooldown === 0
        ? `${next.pokeDef.emoji} ${next.shortName} am Zug! Spezial: ${next.pokeDef.moveName} [Q]`
        : `${next.shortName} am Zug (${getWeapon(next).emoji} ${getWeapon(next).shortName}, Reichweite ${getWeapon(next).range || 1}, 🧠${next.hirn}).`;
    }
    updateHud();
  }

  function checkWinLose() {
    if (finished) return true;
    const alliesAlive = units.some((u) => u.alive && u.team === 'ally');
    const enemiesAlive = units.some((u) => u.alive && u.team === 'enemy');
    if (enemiesAlive && alliesAlive) return false;

    finished = true;
    negotiateOpen = false;
    const won = !enemiesAlive;
    let bonusCash = 0;
    let lootedWeapons = [];
    if (won) {
      sound?.loveFanfare?.();
      const defeatedJps = jackpotUnits.filter((j) => !j.alive);
      const loot = resolveJackpotLoot(defeatedJps, player, weaponsCatalog);
      bonusCash = loot.bonusCash;
      lootedWeapons = loot.lootedWeapons;
      // Lara Croft treasure bonus
      if (units.some((u) => u.memberId === 'lara_croft' && u.alive)) {
        bonusCash = Math.round(bonusCash * 1.2) + 80;
      }
      logText = `🏆 SIEG!${bonusCash > 0 ? ` +${bonusCash} € Jackpot-Beute!` : ''}${paydayCash > 0 ? ` 💰 +${paydayCash} € Zahltag!` : ''}${lootedWeapons.length > 0 ? ` 🎁 Abgegriffen: ${lootedWeapons.map((id) => weaponsCatalog[id]?.shortName || id).join(', ')}!` : ''}`;
    } else {
      sound?.bump?.();
      logText = '🤕 Dein Trupp wurde im Rastergefecht überrannt!';
    }
    const hpSnap = getPlayerHpSnapshot();
    finishPayload = {
      wonFight: won,
      surrendered: false,
      surrenderChoice: null,
      playerHpRatio: hpSnap.playerHpRatio,
      playerHpAfter: hpSnap.playerHpAfter,
      paydayCash,
      faction,
      jackpotKills: jackpotUnits.filter((j) => !j.alive).length,
      bonusCash,
      lootedWeapons,
      summary: logText,
    };
    updateHud();
    if (elNegotiate) elNegotiate.style.display = 'none';
    if (elSurrenderBtn) elSurrenderBtn.style.display = 'none';
    if (elActions) elActions.style.display = 'none';
    resultOverlay = showCenteredResultOverlay(elModalBody || container, {
      won,
      stampText: won ? 'SIEG!' : 'NIEDERLAGE',
      summaryHtml: logText,
      exitBtnId: 'gc-exit-btn',
      onExit: () => completeFightOnce(),
    });
    return true;
  }

  // ===== Render Modal UI =====
  const jackpotBanner = jackpotUnits.length > 0
    ? `<div class="plf-jackpot-banner">⚠️ AUSNAHME-GEGNER ENTDECKT: ${jackpotUnits.map((j) => `${j.jackpotTitle} (🧠${j.hirn} · Extra-Beute +${j.bonusCash} €)`).join(' · ')}</div>`
    : '';
  const hotelBuffBanner = hotelBuff.active
    ? `<div style="background:linear-gradient(90deg,#064e3b,#047857); color:#ecfdf5; border:2px solid #34d399; border-radius:8px; padding:4px 10px; font-size:12.5px; font-weight:800; text-align:center;">🚑 ${hotelBuff.label} aktiv: +${Math.round((hotelBuff.hpMult - 1) * 100)} % HP · +${hotelBuff.accBonus} % Treffer · +${Math.round((hotelBuff.dmgMult - 1) * 100)} % Schaden</div>`
    : '';
  const isPoliceFight = faction === 'police' || faction === 'polizei';
  const hasAbra = activePokeIds.includes('abra') || buddyPerks.abraFreeEscape > 0;
  const hasInventoryLoot = Array.isArray(player?.inventory) && player.inventory.length > 0;
  const hasWeaponToDrop = Boolean(player?.equippedWeapon && player.equippedWeapon !== 'faust');

  const hasHostAbort = hasHostAbortBar();
  const getGridBadges = () => {
    const alliesHp = units.filter((x) => x.alive && x.team === 'ally').reduce((s, x) => s + x.hp, 0);
    const enemiesAlive = units.filter((x) => x.alive && x.team === 'enemy').length;
    return [
      { icon: '⚔️', label: `Runde ${round}`, tone: 'amber' },
      { icon: '🟢', label: `Crew: ${alliesHp} HP`, tone: 'emerald' },
      { icon: '🔴', label: `Gegner: ${enemiesAlive}`, tone: enemiesAlive === 0 ? 'emerald' : 'coral' },
    ];
  };

  function abortGridCombat() {
    if (finished) {
      completeFightOnce();
      return;
    }
    const hpSnap = getPlayerHpSnapshot();
    completeFightOnce({
      wonFight: false,
      aborted: true,
      surrendered: false,
      surrenderChoice: null,
      playerHpRatio: hpSnap.playerHpRatio,
      playerHpAfter: hpSnap.playerHpAfter,
      paydayCash,
      faction,
      jackpotKills: 0,
      bonusCash: 0,
      lootedWeapons: [],
      summary: 'Kampf abgebrochen.',
    });
  }

  container.innerHTML = '';
  const shell = mountComicStageShell(container, {
    title,
    subtitle,
    badges: getGridBadges(),
    controlsHint: 'WASD / Pfeiltasten: Bewegen · Klick / SPACE: Feuern · Q: Pokémon-Spezial · C: Deckung · R: Aufgeben',
    accent: '#ef4444',
    hasHostAbort,
    onAbort: abortGridCombat,
  });

  let elSurrenderBtn = null;
  const headerRight = shell.headerEl.querySelector('.comic-shell-header-right');
  if (headerRight) {
    elSurrenderBtn = document.createElement('button');
    elSurrenderBtn.type = 'button';
    elSurrenderBtn.className = 'btn btn-amber';
    elSurrenderBtn.id = 'gc-surrender-btn';
    elSurrenderBtn.style.cssText = 'padding:5px 11px; font-size:12px; font-weight:800; border:2.5px solid #090d16; box-shadow:2px 2px 0 #090d16; border-radius:9px; cursor:pointer;';
    elSurrenderBtn.textContent = '🏳️ Aufgeben / Verhandeln [R]';
    const abortEl = headerRight.querySelector('[data-plf-abort]');
    if (abortEl) headerRight.insertBefore(elSurrenderBtn, abortEl);
    else headerRight.appendChild(elSurrenderBtn);
  }

  shell.stageEl.className = 'comic-shell-stage plf-combat-modal-body';
  shell.stageEl.style.cssText = 'position:relative; display:flex; flex-direction:column; align-items:center; gap:8px; padding:10px; background:#090d16;';
  shell.stageEl.innerHTML = `
    <span id="gc-round-tag" style="display:none;">Runde 1</span>
    ${jackpotBanner}
    ${hotelBuffBanner}
    <div class="minigame-hud-bar" style="font-size:13.5px; font-weight:800; width:100%; max-width:${CW}px;">
      <span id="gc-active-label">Am Zug: —</span>
      <span id="gc-allies-hp">Crew: —</span>
      <span id="gc-enemies-hp">Gegner: —</span>
    </div>
    <canvas id="gc-canvas" class="minigame-canvas" width="${CW}" height="${CH}" style="aspect-ratio:${CW} / ${CH}; max-width:${CW}px; cursor:crosshair; border-radius:10px;"></canvas>
    <div class="plf-negotiate-overlay" id="gc-negotiate-overlay" style="display:none; position:absolute; inset:14px; z-index:20; background:rgba(9,13,22,0.94); border:3px solid #fbbf24; border-radius:14px; padding:18px; flex-direction:column; justify-content:center; align-items:center; gap:12px; text-align:center;">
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
        ${hasAbra ? `<button type="button" class="btn" data-surrender="abra_teleport" style="padding:9px 14px; font-size:14px; font-weight:900; background:linear-gradient(90deg,#f59e0b,#eab308); color:#090d16; border:2px solid #fef08a;">🔮 Abras Teleport (Gratis-Flucht!)</button>` : ''}
        <button type="button" class="btn btn-emerald" id="gc-negotiate-cancel" style="padding:8px 14px; font-size:13.5px; font-weight:800;">← Weiterkämpfen</button>
      </div>
      <div style="font-size:11.5px; color:#94a3b8; font-weight:700;">⌨️ ↑/↓ / W/S: Wählen · [1–5]: Direkt · [ENTER / SPACE]: Bestätigen · [ESC]: Zurück</div>
    </div>
    <div class="plf-combat-log" id="gc-log" style="width:100%; max-width:${CW}px;">${logText}</div>
    <div class="plf-combat-actions" id="gc-actions">
      <button class="btn btn-amber" id="gc-fire-btn" style="padding:7px 14px; font-size:13.5px;">🔫 Nächsten Gegner feuern [SPACE]</button>
      <button class="btn" id="gc-poke-btn" style="padding:7px 14px; font-size:13.5px;" disabled>⚡ Pokémon-Spezial [Q]</button>
      <button class="btn" id="gc-cover-btn" style="padding:7px 14px; font-size:13.5px;">🛡️ Deckung [C]</button>
      <button class="btn ${autoGang ? 'btn-emerald' : ''}" id="gc-auto-btn" style="padding:7px 14px; font-size:13.5px;">🤖 Gang-Auto-Zug: ${autoGang ? 'AN' : 'AUS'}</button>
      <button class="btn btn-emerald" id="gc-ai-step-btn" style="padding:7px 14px; font-size:13.5px;">⚡ Zug per KI</button>
    </div>
  `;

  const elModalBody = shell.stageEl;
  const canvas = shell.stageEl.querySelector('#gc-canvas');
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  canvas.width = Math.round(CW * dpr);
  canvas.height = Math.round(CH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const elRound = shell.stageEl.querySelector('#gc-round-tag');
  const elActive = shell.stageEl.querySelector('#gc-active-label');
  const elAllies = shell.stageEl.querySelector('#gc-allies-hp');
  const elEnemies = shell.stageEl.querySelector('#gc-enemies-hp');
  const elLog = shell.stageEl.querySelector('#gc-log');
  const elAuto = shell.stageEl.querySelector('#gc-auto-btn');
  const elPoke = shell.stageEl.querySelector('#gc-poke-btn');
  const elActions = shell.stageEl.querySelector('#gc-actions');
  const elNegotiate = shell.stageEl.querySelector('#gc-negotiate-overlay');

  function updateHud() {
    if (destroyed.value) return;
    const u = getActiveUnit();
    const alliesHp = units.filter((x) => x.alive && x.team === 'ally').reduce((s, x) => s + x.hp, 0);
    const enemiesAlive = units.filter((x) => x.alive && x.team === 'enemy').length;
    const pUnit = units.find((x) => x.isPlayer && x.alive);
    const shieldTxt = pUnit && pUnit.shield > 0 ? ` · 🛡️${pUnit.shield}` : '';
    if (elRound) elRound.textContent = `Runde ${round}`;
    shell.setBadges(getGridBadges());
    elActive.textContent = u
      ? `Am Zug: ${u.shortName} (${getWeapon(u).emoji} ${getWeapon(u).shortName} · R:${getWeapon(u).range || 1} · 🧠${u.hirn})`
      : 'Gefecht beendet';
    elAllies.textContent = `🟢 Crew-HP: ${alliesHp}${shieldTxt}`;
    elEnemies.textContent = `🔴 Gegner: ${enemiesAlive}`;
    elLog.textContent = logText;
    elAuto.textContent = `🤖 Gang-Auto-Zug: ${autoGang ? 'AN' : 'AUS'}`;
    elAuto.className = `btn ${autoGang ? 'btn-emerald' : ''}`;
    if (elPoke) {
      const canPoke = Boolean(!busy && !finished && u?.isPokemon && u.moveCooldown === 0);
      elPoke.disabled = !canPoke;
      elPoke.textContent = u?.isPokemon
        ? `⚡ ${u.pokeDef.moveName}${u.moveCooldown > 0 ? ` (${u.moveCooldown} Rd.)` : ' [Q]'}`
        : '⚡ Pokémon-Spezial [Q]';
      elPoke.className = `btn ${canPoke ? 'btn-amber' : ''}`;
    }
  }
  updateHud();

  function getCellFromEvent(e) {
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * CW;
    const my = ((e.clientY - rect.top) / rect.height) * CH;
    const col = Math.floor((mx - GRID_X) / CELL_W);
    const row = Math.floor((my - GRID_Y) / CELL_H);
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null;
    return { col, row };
  }

  const onMove = (e) => {
    hoverCell = getCellFromEvent(e);
  };
  const onClick = (e) => {
    if (busy || finished || negotiateOpen) return;
    const u = getActiveUnit();
    if (!u || u.team !== 'ally') return;
    const cell = getCellFromEvent(e);
    if (!cell) return;
    const clickedEnemy = units.find((x) => x.alive && x.team === 'enemy' && x.col === cell.col && x.row === cell.row);
    if (clickedEnemy && isValidForwardTarget(u, clickedEnemy)) {
      performAttack(u, clickedEnemy);
      return;
    }
    const moves = getMoveCells(u);
    if (moves.some((m) => m.col === cell.col && m.row === cell.row)) {
      performMove(u, cell.col, cell.row);
    }
  };
  let negotiateIdx = 0;
  const getNegotiateButtons = () => {
    if (!elNegotiate) return [];
    return Array.from(elNegotiate.querySelectorAll('[data-surrender], #gc-negotiate-cancel')).filter(
      (btn) => !btn.disabled
    );
  };
  const syncNegotiateFocus = () => {
    const btns = getNegotiateButtons();
    if (btns.length === 0) return;
    negotiateIdx = ((negotiateIdx % btns.length) + btns.length) % btns.length;
    btns.forEach((btn, i) => {
      const focused = i === negotiateIdx;
      btn.classList.toggle('kb-focus', focused);
      if (focused) {
        btn.style.outline = '3px solid #fbbf24';
        btn.style.boxShadow = '0 0 0 2px #090d16, 0 0 14px rgba(251,191,36,0.55)';
      } else {
        btn.style.outline = '';
        btn.style.boxShadow = '';
      }
    });
  };
  const closeNegotiate = () => {
    negotiateOpen = false;
    if (elNegotiate) elNegotiate.style.display = 'none';
    getNegotiateButtons().forEach((btn) => {
      btn.classList.remove('kb-focus');
      btn.style.outline = '';
      btn.style.boxShadow = '';
    });
  };
  const openNegotiate = () => {
    if (finished) return;
    negotiateOpen = true;
    negotiateIdx = 0;
    if (elNegotiate) elNegotiate.style.display = 'flex';
    syncNegotiateFocus();
  };
  const onKey = (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
    if (finished) {
      if (e.code === 'Space' || e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        completeFightOnce();
      }
      return;
    }
    if (negotiateOpen) {
      const k = e.key.toLowerCase();
      const btns = getNegotiateButtons();
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeNegotiate();
      } else if (e.key === 'ArrowDown' || k === 's' || e.key === 'ArrowRight' || (e.key === 'Tab' && !e.shiftKey)) {
        e.preventDefault();
        if (btns.length > 0) {
          negotiateIdx = (negotiateIdx + 1) % btns.length;
          syncNegotiateFocus();
        }
      } else if (e.key === 'ArrowUp' || k === 'w' || e.key === 'ArrowLeft' || (e.key === 'Tab' && e.shiftKey)) {
        e.preventDefault();
        if (btns.length > 0) {
          negotiateIdx = (negotiateIdx - 1 + btns.length) % btns.length;
          syncNegotiateFocus();
        }
      } else if (k >= '1' && k <= '5') {
        const directIdx = Number(k) - 1;
        if (btns[directIdx]) {
          e.preventDefault();
          btns[directIdx].click();
        }
      } else if (e.code === 'Space' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (btns[negotiateIdx]) btns[negotiateIdx].click();
      }
      return;
    }
    if (e.key === 'Escape' && !hasHostAbortBar()) {
      e.preventDefault();
      e.stopPropagation();
      openNegotiate();
      return;
    }
    const k = e.key.toLowerCase();
    if (k === 'r' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      openNegotiate();
      return;
    }
    if (busy) return;
    const u = getActiveUnit();
    if (!u || u.team !== 'ally') return;
    if (k === 'q') {
      if (u.isPokemon && u.moveCooldown === 0) {
        performPokemonSpecial(u);
      } else {
        logText = u.isPokemon
          ? `⏳ ${u.pokeDef.moveName} braucht noch ${u.moveCooldown} Rd. Abklingzeit.`
          : '⚡ Nur ein aktives Pokémon kann die Spezial-Attacke [Q] einsetzen!';
        updateHud();
      }
    } else if (e.code === 'Space' || e.key === 'Enter') {
      const targets = getTargetsInRange(u);
      if (targets.length > 0) {
        targets.sort((a, b) => a.hp - b.hp);
        performAttack(u, targets[0]);
      } else {
        logText = `Kein Gegner in Reichweite (${getWeapon(u).range || 1})! Rücke erst vor.`;
        updateHud();
      }
    } else if (k === 'd' && !e.ctrlKey) {
      // Check if right move is possible first? Reserve D for Cover only via button or 'c' if desired; handle arrows + WASD cleanly
      const tc = u.col + 1;
      if (!isOccupied(tc, u.row)) performMove(u, tc, u.row);
      else performCover(u);
    } else if (k === 'c') {
      performCover(u);
    } else {
      const delta = { arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1] }[k];
      if (delta) {
        const nc = u.col + delta[0];
        const nr = u.row + delta[1];
        if (!isOccupied(nc, nr)) performMove(u, nc, nr);
      }
    }
  };

  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerdown', onClick);
  window.addEventListener('keydown', onKey);

  elSurrenderBtn?.addEventListener('click', () => {
    if (finished) completeFightOnce();
    else if (negotiateOpen) closeNegotiate();
    else openNegotiate();
  });
  container.querySelector('#gc-negotiate-cancel')?.addEventListener('click', () => closeNegotiate());
  elNegotiate?.querySelectorAll('[data-surrender]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const choice = btn.dataset.surrender;
      if (choice) completeSurrender(choice);
    });
  });
  elPoke?.addEventListener('click', () => {
    if (busy || finished || negotiateOpen) return;
    const u = getActiveUnit();
    if (u && u.team === 'ally' && u.isPokemon && u.moveCooldown === 0) {
      performPokemonSpecial(u);
    }
  });
  container.querySelector('#gc-fire-btn')?.addEventListener('click', () => {
    if (busy || finished || negotiateOpen) return;
    const u = getActiveUnit();
    if (!u || u.team !== 'ally') return;
    const targets = getTargetsInRange(u);
    if (targets.length > 0) {
      targets.sort((a, b) => a.hp - b.hp);
      performAttack(u, targets[0]);
    } else {
      logText = `Kein Gegner in Reichweite (${getWeapon(u).range || 1}) – klicke ein grünes Feld!`;
      updateHud();
    }
  });
  container.querySelector('#gc-cover-btn')?.addEventListener('click', () => {
    if (busy || finished || negotiateOpen) return;
    const u = getActiveUnit();
    if (u && u.team === 'ally') performCover(u);
  });
  container.querySelector('#gc-auto-btn')?.addEventListener('click', () => {
    autoGang = !autoGang;
    updateHud();
    const u = getActiveUnit();
    if (autoGang && !busy && !finished && !negotiateOpen && u && u.team === 'ally' && !u.isPlayer) {
      runAiTurn(u);
    }
  });
  container.querySelector('#gc-ai-step-btn')?.addEventListener('click', () => {
    if (busy || finished || negotiateOpen) return;
    const u = getActiveUnit();
    if (u && u.team === 'ally') runAiTurn(u);
  });

  // ===== Render Loop =====
  let lastT = performance.now();
  function render(now) {
    if (destroyed.value) return;
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;

    // Update projectiles
    for (const p of projectiles) {
      p.t += dt;
      if (p.t >= p.dur && !p.done) {
        p.done = true;
        p.onArrive?.();
      }
    }
    projectiles = projectiles.filter((p) => !p.done);

    // Update popups
    for (const pop of popups) {
      pop.life -= dt;
      pop.y -= 28 * dt;
    }
    popups = popups.filter((p) => p.life > 0);

    for (const u of units) {
      if (u.muzzle > 0) u.muzzle -= dt;
      if (u.hurtFlash > 0) u.hurtFlash -= dt;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // ===== 6 Location-Specific Retro Pop-Art Backdrops =====
    const drawBackdrop = () => {
      if (arenaKey === 'beach_barranco') {
        // Algarve sky + sun + sparkling turquoise sea + terracotta cliffs + umbrellas & palms
        const sg = ctx.createLinearGradient(0, 0, 0, GRID_Y);
        sg.addColorStop(0, '#0284c7'); sg.addColorStop(0.52, '#38bdf8'); sg.addColorStop(1, '#fde68a');
        ctx.fillStyle = sg; ctx.fillRect(0, 0, CW, GRID_Y);
        ctx.fillStyle = '#fde047'; ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(CW - 95, 34, 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Terracotta cliffs left & right
        ctx.fillStyle = '#c2410c'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(0, 26); ctx.lineTo(130, 18); ctx.lineTo(190, 60); ctx.lineTo(0, 60); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(CW, 20); ctx.lineTo(CW - 155, 22); ctx.lineTo(CW - 220, 60); ctx.lineTo(CW, 60); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ea580c'; ctx.fillRect(0, 26, 125, 10); ctx.fillRect(CW - 150, 22, 150, 10);
        // Ocean strip + surf foam
        const og = ctx.createLinearGradient(0, 52, 0, GRID_Y);
        og.addColorStop(0, '#0369a1'); og.addColorStop(0.65, '#06b6d4'); og.addColorStop(1, '#67e8f9');
        ctx.fillStyle = og; ctx.fillRect(0, 52, CW, GRID_Y - 52);
        ctx.strokeStyle = 'rgba(255,255,255,0.82)'; ctx.lineWidth = 3;
        for (let wx = 0; wx < CW; wx += 44) {
          const wy = GRID_Y - 12 + Math.sin(now / 420 + wx * 0.04) * 3;
          ctx.beginPath(); ctx.arc(wx + 22, wy, 18, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
        }
        // Beach umbrellas & palm silhouettes
        for (const ux of [120, 315, 665, 860]) {
          ctx.fillStyle = '#78350f'; ctx.fillRect(ux - 2, GRID_Y - 36, 4, 24);
          ctx.fillStyle = ux % 2 === 0 ? '#ef4444' : '#0ea5e9'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(ux, GRID_Y - 32, 22, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#fef9c3';
          ctx.beginPath(); ctx.moveTo(ux, GRID_Y - 54); ctx.lineTo(ux - 8, GRID_Y - 32); ctx.lineTo(ux + 8, GRID_Y - 32); ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = '#e2c074'; ctx.fillRect(0, GRID_Y - 8, CW, 8);
      } else if (arenaKey === 'harbor') {
        const sg = ctx.createLinearGradient(0, 0, 0, GRID_Y);
        sg.addColorStop(0, '#091526'); sg.addColorStop(0.7, '#0c4a6e'); sg.addColorStop(1, '#0e7490');
        ctx.fillStyle = sg; ctx.fillRect(0, 0, CW, GRID_Y);
        // Water waves
        ctx.strokeStyle = 'rgba(186,230,253,0.4)'; ctx.lineWidth = 2;
        for (let wx = 0; wx < CW; wx += 60) {
          ctx.beginPath(); ctx.moveTo(wx, 68 + Math.sin(now / 500 + wx) * 2); ctx.lineTo(wx + 36, 68); ctx.stroke();
        }
        // Container ship hull
        ctx.fillStyle = '#7f1d1d'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(220, 48); ctx.lineTo(680, 48); ctx.lineTo(655, 86); ctx.lineTo(245, 86); ctx.closePath(); ctx.fill(); ctx.stroke();
        const cCols = ['#0284c7', '#f59e0b', '#10b981', '#ef4444', '#6366f1', '#0ea5e9'];
        for (let i = 0; i < 6; i++) {
          ctx.fillStyle = cCols[i]; ctx.fillRect(265 + i * 62, 22, 58, 26); ctx.strokeRect(265 + i * 62, 22, 58, 26);
        }
        // Harbor cranes left & right
        for (const cx of [105, CW - 115]) {
          ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(cx, 94); ctx.lineTo(cx, 12); ctx.lineTo(cx + (cx < 400 ? 110 : -110), 26); ctx.stroke();
          ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.6;
          ctx.strokeRect(cx - 8, 52, 16, 42);
        }
        // Quay concrete edge with yellow hazard stripes
        ctx.fillStyle = '#475569'; ctx.fillRect(0, GRID_Y - 12, CW, 12);
        for (let sx = 0; sx < CW; sx += 28) {
          ctx.fillStyle = (sx / 28) % 2 === 0 ? '#facc15' : '#0f172a';
          ctx.fillRect(sx, GRID_Y - 6, 18, 6);
        }
      } else if (arenaKey === 'playground') {
        const sg = ctx.createLinearGradient(0, 0, 0, GRID_Y);
        sg.addColorStop(0, '#0ea5e9'); sg.addColorStop(1, '#7dd3fc');
        ctx.fillStyle = sg; ctx.fillRect(0, 0, CW, GRID_Y);
        // Fluffy clouds
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        for (const cx of [170, 520, 820]) {
          ctx.beginPath(); ctx.arc(cx, 26, 16, 0, Math.PI * 2); ctx.arc(cx + 18, 22, 19, 0, Math.PI * 2); ctx.arc(cx + 38, 26, 14, 0, Math.PI * 2); ctx.fill();
        }
        // Lush park canopy behind fence
        ctx.fillStyle = '#15803d';
        for (let tx = 30; tx < CW; tx += 75) {
          ctx.beginPath(); ctx.arc(tx, 64, 40, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#22c55e';
        for (let tx = 65; tx < CW; tx += 92) {
          ctx.beginPath(); ctx.arc(tx, 70, 32, 0, Math.PI * 2); ctx.fill();
        }
        // Colorful slide & climbing frame
        ctx.fillStyle = '#ef4444'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.2;
        ctx.fillRect(360, 44, 48, 44); ctx.strokeRect(360, 44, 48, 44);
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.moveTo(408, 50); ctx.lineTo(465, 92); ctx.lineTo(448, 92); ctx.lineTo(408, 64); ctx.closePath(); ctx.fill(); ctx.stroke();
        // Swings
        ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(640, 92); ctx.lineTo(656, 46); ctx.lineTo(722, 46); ctx.lineTo(738, 92); ctx.stroke();
        // Wooden picket fence
        ctx.fillStyle = '#d97706'; ctx.fillRect(0, GRID_Y - 22, CW, 22);
        ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2;
        for (let fx = 0; fx < CW; fx += 20) ctx.strokeRect(fx, GRID_Y - 24, 18, 24);
      } else if (arenaKey === 'forest_east') {
        const sg = ctx.createLinearGradient(0, 0, 0, GRID_Y);
        sg.addColorStop(0, '#0f2f24'); sg.addColorStop(0.55, '#166534'); sg.addColorStop(1, '#14532d');
        ctx.fillStyle = sg; ctx.fillRect(0, 0, CW, GRID_Y);
        // Sun rays
        ctx.fillStyle = 'rgba(254,240,138,0.08)';
        for (const rx of [160, 460, 740]) {
          ctx.beginPath(); ctx.moveTo(rx, 0); ctx.lineTo(rx + 60, 0); ctx.lineTo(rx + 150, GRID_Y); ctx.lineTo(rx + 20, GRID_Y); ctx.closePath(); ctx.fill();
        }
        // Bavarian pine forest silhouettes
        for (let px = 18; px < CW; px += 46) {
          const h = 48 + ((px * 13) % 34);
          ctx.fillStyle = px % 92 === 18 ? '#15803d' : '#166534';
          ctx.strokeStyle = '#052e16'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(px, GRID_Y - h); ctx.lineTo(px - 24, GRID_Y - 6); ctx.lineTo(px + 24, GRID_Y - 6); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        // Timber cabin
        ctx.fillStyle = '#92400e'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.4;
        ctx.fillRect(420, 48, 128, 46); ctx.strokeRect(420, 48, 128, 46);
        ctx.fillStyle = '#7f1d1d';
        ctx.beginPath(); ctx.moveTo(408, 52); ctx.lineTo(484, 22); ctx.lineTo(560, 52); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fef08a'; ctx.fillRect(444, 62, 22, 18); ctx.strokeRect(444, 62, 22, 18);
        ctx.fillRect(502, 62, 22, 18); ctx.strokeRect(502, 62, 22, 18);
        ctx.fillStyle = '#365314'; ctx.fillRect(0, GRID_Y - 10, CW, 10);
      } else if (arenaKey === 'storefront') {
        const sg = ctx.createLinearGradient(0, 0, 0, GRID_Y);
        sg.addColorStop(0, '#1e0b2b'); sg.addColorStop(1, '#3b0764');
        ctx.fillStyle = sg; ctx.fillRect(0, 0, CW, GRID_Y);
        const luxShops = [
          { x: 24, w: 170, name: 'BANK MÜNCHEN', c: '#fbbf24' },
          { x: 214, w: 170, name: 'JUWELIER', c: '#38bdf8' },
          { x: 404, w: 172, name: 'HOTEL ROYALE', c: '#f472b6' },
          { x: 596, w: 170, name: 'AUTOHAUS', c: '#fb923c' },
          { x: 786, w: 170, name: 'MEDIAMARKT', c: '#ef4444' },
        ];
        for (const sh of luxShops) {
          ctx.fillStyle = '#18181b'; ctx.fillRect(sh.x, 8, sh.w, GRID_Y - 20);
          ctx.fillStyle = '#fef3c7'; ctx.globalAlpha = 0.2; ctx.fillRect(sh.x + 12, 36, sh.w - 24, GRID_Y - 52); ctx.globalAlpha = 1;
          ctx.strokeStyle = sh.c; ctx.lineWidth = 2.5; ctx.strokeRect(sh.x + 1, 8, sh.w - 2, GRID_Y - 20);
          ctx.fillStyle = sh.c; ctx.font = 'bold 13px Bangers, Impact, sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(sh.name, sh.x + sh.w / 2, 27);
          // Classical columns
          ctx.fillStyle = '#cbd5e1'; ctx.fillRect(sh.x + 4, 34, 6, GRID_Y - 46); ctx.fillRect(sh.x + sh.w - 10, 34, 6, GRID_Y - 46);
        }
        ctx.fillStyle = '#e2e8f0'; ctx.fillRect(0, GRID_Y - 12, CW, 12);
      } else {
        // munich_street: Altbau Munich skyline + tram overhead wire + iconic neon storefronts
        const sg = ctx.createLinearGradient(0, 0, 0, GRID_Y);
        sg.addColorStop(0, '#090d16'); sg.addColorStop(1, '#1e293b');
        ctx.fillStyle = sg; ctx.fillRect(0, 0, CW, GRID_Y);
        const shops = [
          { x: 20, w: 148, name: 'PIZZERIA', c: '#ef4444', wall: '#3f2e2b' },
          { x: 184, w: 162, name: 'BRAUKÜCHE', c: '#f59e0b', wall: '#36322b' },
          { x: 362, w: 144, name: 'ARCADE', c: '#a855f7', wall: '#2e2740' },
          { x: 522, w: 158, name: 'WAFFEN', c: '#06b6d4', wall: '#1f333d' },
          { x: 696, w: 140, name: 'KIOSK', c: '#22c55e', wall: '#22362b' },
          { x: 852, w: 108, name: 'DÖNER', c: '#fb923c', wall: '#3b2c22' },
        ];
        for (const sh of shops) {
          ctx.fillStyle = sh.wall; ctx.fillRect(sh.x, 8, sh.w, GRID_Y - 18);
          ctx.fillStyle = sh.c + '30'; ctx.fillRect(sh.x + 10, 38, sh.w - 20, GRID_Y - 52);
          ctx.strokeStyle = sh.c; ctx.lineWidth = 2.2; ctx.strokeRect(sh.x + 1, 8, sh.w - 2, GRID_Y - 18);
          ctx.fillStyle = sh.c; ctx.font = 'bold 13px Bangers, Impact, sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(sh.name, sh.x + sh.w / 2, 27);
          // Striped awning
          for (let ax = sh.x + 6; ax < sh.x + sh.w - 10; ax += 14) {
            ctx.fillStyle = Math.floor(ax / 14) % 2 === 0 ? sh.c : '#f8fafc';
            ctx.fillRect(ax, 34, 14, 7);
          }
        }
        // Overhead tram line
        ctx.strokeStyle = 'rgba(226,232,240,0.45)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(CW, 6); ctx.stroke();
        ctx.fillStyle = '#94a3b8'; ctx.fillRect(0, GRID_Y - 10, CW, 10);
      }
    };
    drawBackdrop();

    // Arena ground floor
    ctx.fillStyle = theme.road;
    ctx.fillRect(0, GRID_Y, CW, CH - GRID_Y);
    if (arenaKey === 'munich_street' || arenaKey === 'storefront') {
      // Crosswalk stripes in center column
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      for (let r = 0; r < ROWS; r++) {
        ctx.fillRect(GRID_X + 5 * CELL_W + 18, GRID_Y + r * CELL_H + 16, 42, 30);
      }
    } else if (arenaKey === 'beach_barranco') {
      ctx.fillStyle = 'rgba(217,119,6,0.12)';
      for (let i = 0; i < 18; i++) {
        ctx.beginPath(); ctx.arc(40 + ((i * 89) % (CW - 80)), GRID_Y + 25 + ((i * 47) % 380), 4, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Bottom status strip
    ctx.fillStyle = 'rgba(9,13,22,0.88)';
    ctx.fillRect(0, CH - 28, CW, 28);
    ctx.fillStyle = theme.line;
    ctx.font = 'bold 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`⚔️ ${theme.title} (${COLS}×${ROWS}) · NUR NACH VORNE SCHIESSEN!`, 18, CH - 10);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(`CREW: ${units.filter((u) => u.team === 'ally' && u.alive).length}  vs  ${FACTION_META[faction]?.label.toUpperCase() || 'GEGNER'}`, CW - 18, CH - 10);

    const active = getActiveUnit();
    const moveCells = !busy && !finished && active && active.team === 'ally' ? getMoveCells(active) : [];
    const targetIds = !busy && !finished && active && active.team === 'ally' ? new Set(getTargetsInRange(active).map((t) => t.id)) : new Set();

    // Draw grid + forward-only firing sight corridor!
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const x = GRID_X + c * CELL_W;
        const y = GRID_Y + r * CELL_H;
        ctx.fillStyle = (c + r) % 2 === 0 ? theme.tileA : theme.tileB;
        ctx.fillRect(x, y, CELL_W, CELL_H);
        ctx.strokeStyle = 'rgba(15,23,42,0.34)';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(x, y, CELL_W, CELL_H);

        // Highlight forward firing lane for active unit!
        if (!busy && !finished && active && r === active.row) {
          const wr = getWeapon(active).range || 1;
          const inLane = active.team === 'ally' ? c > active.col && c - active.col <= wr : c < active.col && active.col - c <= wr;
          if (inLane) {
            ctx.fillStyle = active.team === 'ally' ? 'rgba(251,191,36,0.2)' : 'rgba(239,68,68,0.16)';
            ctx.fillRect(x + 2, y + 2, CELL_W - 4, CELL_H - 4);
            ctx.fillStyle = active.team === 'ally' ? 'rgba(251,191,36,0.52)' : 'rgba(239,68,68,0.4)';
            ctx.font = 'bold 14px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(active.team === 'ally' ? '▸' : '◂', x + CELL_W / 2, y + CELL_H / 2 + 5);
          }
        }

        if (moveCells.some((m) => m.col === c && m.row === r)) {
          ctx.fillStyle = hoverCell && hoverCell.col === c && hoverCell.row === r ? 'rgba(74,222,128,0.48)' : 'rgba(16,185,129,0.24)';
          ctx.fillRect(x + 2, y + 2, CELL_W - 4, CELL_H - 4);
        }
      }
    }

    // Center dashed lane divider (between col 5 and 6)
    ctx.strokeStyle = 'rgba(254,240,138,0.5)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(GRID_X + 5.5 * CELL_W, GRID_Y);
    ctx.lineTo(GRID_X + 5.5 * CELL_W, GRID_Y + ROWS * CELL_H);
    ctx.stroke();
    ctx.setLineDash([]);

    // Detailed Location-Themed Pop-Art Covers
    for (const cov of covers) {
      if (cov.hp <= 0) continue;
      const pt = cellCenter(cov.col, cov.row);
      ctx.save();
      ctx.fillStyle = 'rgba(9,13,22,0.42)';
      ctx.beginPath(); ctx.roundRect(pt.x - 24, pt.y - 10, 52, 34, 6); ctx.fill();
      ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2.4;
      if (cov.kind === 'dumpster') {
        ctx.fillStyle = '#15803d'; ctx.beginPath(); ctx.roundRect(pt.x - 27, pt.y - 18, 54, 34, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#111827'; ctx.fillRect(pt.x - 25, pt.y - 16, 50, 9);
      } else if (cov.kind === 'container') {
        ctx.fillStyle = (cov.col + cov.row) % 2 === 0 ? '#0284c7' : '#ea580c';
        ctx.beginPath(); ctx.roundRect(pt.x - 28, pt.y - 20, 56, 36, 3); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(15,23,42,0.45)'; ctx.lineWidth = 2;
        for (let rx = -18; rx <= 18; rx += 9) { ctx.beginPath(); ctx.moveTo(pt.x + rx, pt.y - 18); ctx.lineTo(pt.x + rx, pt.y + 14); ctx.stroke(); }
      } else if (cov.kind === 'barrel') {
        ctx.fillStyle = '#b91c1c'; ctx.beginPath(); ctx.arc(pt.x, pt.y - 2, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(pt.x, pt.y - 2, 7, 0, Math.PI * 2); ctx.fill();
      } else if (cov.kind === 'surfboard') {
        ctx.fillStyle = '#06b6d4'; ctx.beginPath(); ctx.ellipse(pt.x, pt.y - 2, 26, 13, -0.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.ellipse(pt.x, pt.y - 2, 22, 4, -0.25, 0, Math.PI * 2); ctx.fill();
      } else if (cov.kind === 'cooler') {
        ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.roundRect(pt.x - 22, pt.y - 14, 44, 28, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f8fafc'; ctx.fillRect(pt.x - 22, pt.y - 14, 44, 9); ctx.strokeRect(pt.x - 22, pt.y - 14, 44, 9);
      } else if (cov.kind === 'driftwood' || cov.kind === 'log') {
        ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.roundRect(pt.x - 28, pt.y - 11, 56, 22, 9); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.arc(pt.x + 22, pt.y, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (cov.kind === 'bench') {
        ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.roundRect(pt.x - 27, pt.y - 13, 54, 22, 4); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(pt.x - 25, pt.y - 2); ctx.lineTo(pt.x + 25, pt.y - 2); ctx.stroke();
      } else if (cov.kind === 'hedge') {
        ctx.fillStyle = '#15803d'; ctx.beginPath(); ctx.roundRect(pt.x - 26, pt.y - 16, 52, 30, 12); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#4ade80'; ctx.beginPath(); ctx.arc(pt.x - 8, pt.y - 6, 8, 0, Math.PI * 2); ctx.arc(pt.x + 10, pt.y - 4, 7, 0, Math.PI * 2); ctx.fill();
      } else if (cov.kind === 'toybox') {
        ctx.fillStyle = '#ec4899'; ctx.beginPath(); ctx.roundRect(pt.x - 22, pt.y - 15, 44, 28, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#facc15'; ctx.fillRect(pt.x - 22, pt.y - 15, 44, 8); ctx.strokeRect(pt.x - 22, pt.y - 15, 44, 8);
      } else if (cov.kind === 'boulder') {
        ctx.fillStyle = '#64748b'; ctx.beginPath(); ctx.ellipse(pt.x, pt.y - 2, 24, 17, 0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#94a3b8'; ctx.beginPath(); ctx.ellipse(pt.x - 6, pt.y - 7, 11, 7, 0, 0, Math.PI * 2); ctx.fill();
      } else if (cov.kind === 'hay') {
        ctx.fillStyle = '#eab308'; ctx.beginPath(); ctx.roundRect(pt.x - 24, pt.y - 15, 48, 28, 6); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#a16207'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(pt.x - 10, pt.y - 15); ctx.lineTo(pt.x - 10, pt.y + 13); ctx.moveTo(pt.x + 10, pt.y - 15); ctx.lineTo(pt.x + 10, pt.y + 13); ctx.stroke();
      } else if (cov.kind === 'planter') {
        ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.roundRect(pt.x - 24, pt.y - 16, 48, 30, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#16a34a'; ctx.beginPath(); ctx.arc(pt.x, pt.y - 3, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f43f5e'; ctx.beginPath(); ctx.arc(pt.x - 4, pt.y - 6, 3, 0, Math.PI * 2); ctx.arc(pt.x + 5, pt.y - 1, 3, 0, Math.PI * 2); ctx.fill();
      } else if (cov.kind === 'barrier') {
        ctx.fillStyle = '#94a3b8'; ctx.beginPath(); ctx.roundRect(pt.x - 27, pt.y - 16, 54, 30, 5); ctx.fill(); ctx.stroke();
        for (let sx = -20; sx <= 16; sx += 16) {
          ctx.fillStyle = sx % 32 === 0 ? '#ef4444' : '#f8fafc'; ctx.fillRect(pt.x + sx, pt.y - 13, 10, 11);
        }
      } else {
        ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.roundRect(pt.x - 26, pt.y - 18, 52, 34, 4); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.4; ctx.strokeRect(pt.x - 21, pt.y - 13, 42, 24);
        ctx.beginPath(); ctx.moveTo(pt.x - 21, pt.y - 13); ctx.lineTo(pt.x + 21, pt.y + 11); ctx.moveTo(pt.x + 21, pt.y - 13); ctx.lineTo(pt.x - 21, pt.y + 11); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(9,13,22,0.84)';
      ctx.beginPath(); ctx.roundRect(pt.x - 18, pt.y + 5, 36, 13, 4); ctx.fill();
      ctx.fillStyle = '#fef08a'; ctx.font = 'bold 9.5px "JetBrains Mono", monospace'; ctx.textAlign = 'center';
      ctx.fillText(`🛡${cov.hp}`, pt.x, pt.y + 15);
      ctx.restore();
    }

    // Helper for distinct Pop-Art street gang enemy sprites (strictly satirical, ZERO hate/banned symbols!)
    const drawStreetGangUnit = (x, y, angle, kind, scale, weaponId) => {
      const styles = {
        afd: { body: '#0284c7', shoulders: '#0369a1', skin: '#f1c27d', hair: '#475569', accent: '#ffffff', prop: 'megaphone' },
        skinhead: { body: '#78350f', shoulders: '#451a03', skin: '#eab676', hair: null, accent: '#d97706', prop: 'boots' },
        trump: { body: '#1e3a8a', shoulders: '#0f172a', skin: '#fb923c', hair: '#fde047', accent: '#dc2626', prop: 'tie' },
        bloods: { body: '#dc2626', shoulders: '#991b1b', skin: '#8d5524', hair: '#0f172a', accent: '#fef2f2', prop: 'bandana' },
      };
      const st = styles[kind];
      if (!st) return false;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(scale, scale);
      ctx.fillStyle = 'rgba(9,13,22,0.34)';
      ctx.beginPath(); ctx.ellipse(-2, 4, 15, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = st.body; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(0, 0, 12, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = st.shoulders;
      ctx.beginPath(); ctx.ellipse(-1, -13, 6, 4.5, 0, 0, Math.PI * 2); ctx.ellipse(-1, 13, 6, 4.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = st.skin;
      ctx.beginPath(); ctx.arc(3, 0, 8.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (st.hair) {
        ctx.fillStyle = st.hair;
        ctx.beginPath(); ctx.arc(0, 0, 8.2, Math.PI * 0.45, Math.PI * 1.55); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else {
        // Cartoon shine on bald head
        ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.arc(0, -3, 3.2, 0, Math.PI * 2); ctx.fill();
      }
      if (st.prop === 'bandana') {
        ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.arc(2, 0, 8.6, 0, Math.PI * 2); ctx.stroke();
      } else if (st.prop === 'tie') {
        ctx.fillStyle = '#dc2626'; ctx.fillRect(6, -2.5, 10, 5);
        ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.ellipse(3, 0, 9.5, 6.2, 0.1, Math.PI * 0.4, Math.PI * 1.6); ctx.fill(); ctx.stroke();
      } else if (st.prop === 'megaphone') {
        ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(9, 6); ctx.lineTo(19, 2); ctx.lineTo(19, 13); ctx.lineTo(9, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      // Weapon drawn in hand
      try { drawTopDownWeapon(ctx, weaponId, 11, 8, 1); } catch {}
      ctx.restore();
      return true;
    };

    // Draw units
    for (const u of units) {
      if (!u.alive) continue;
      const pt = cellCenter(u.col, u.row);
      const isAct = active && active.id === u.id && !finished;
      const isTarget = targetIds.has(u.id);

      // Selection / Target rings
      if (isAct) {
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(pt.x, pt.y + 4, 29, 22, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (isTarget) {
        ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3; ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.ellipse(pt.x, pt.y + 4, 30, 23, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }

      const angle = u.team === 'ally' ? 0 : Math.PI;
      if (u.isPokemon && u.pokeDef) {
        // Crisp elemental type aura
        ctx.save();
        ctx.fillStyle = (u.pokeDef.typeColor || '#facc15') + '38';
        ctx.strokeStyle = u.pokeDef.typeColor || '#facc15';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y + 8, 23, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        drawPokemonSprite(ctx, u.pokeId, pt.x, pt.y + 1, 40, now / 1000);
      } else if (!drawStreetGangUnit(pt.x, pt.y, angle, u.kind, u.isJackpot ? 1.18 : 1.04, u.weaponId)) {
        drawCharacter(ctx, pt.x, pt.y, angle, u.kind, now / 280, u.muzzle > 0, now, u.isJackpot ? 1.18 : 1.04, {
          gangProfile: u.gangProfile,
          weaponId: u.weaponId,
          lod: 1.8,
        });
      }

      if ((u.shield || 0) > 0) {
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 24, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (u.hurtFlash > 0) {
        ctx.fillStyle = 'rgba(239,68,68,0.45)';
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 20, 0, Math.PI * 2); ctx.fill();
      }
      if (u.muzzle > 0) {
        ctx.fillStyle = u.isPokemon && u.pokeDef?.typeColor ? u.pokeDef.typeColor : '#fef08a';
        ctx.beginPath(); ctx.arc(pt.x + (u.team === 'ally' ? 24 : -24), pt.y, 9, 0, Math.PI * 2); ctx.fill();
      }

      // HP bar (+ tiny Pokéball dot for Pokémon units)
      ctx.fillStyle = '#0f172a'; ctx.fillRect(pt.x - 26, pt.y - 30, 52, 7);
      ctx.fillStyle = u.team === 'ally' ? (u.isPokemon ? (u.pokeDef?.typeColor || '#38bdf8') : '#22c55e') : u.isJackpot ? '#f59e0b' : '#ef4444';
      ctx.fillRect(pt.x - 25, pt.y - 29, Math.max(0, 50 * (u.hp / u.maxHp)), 5);
      if (u.isPokemon) {
        ctx.save();
        const bx = pt.x - 31;
        const by = pt.y - 26.5;
        ctx.beginPath(); ctx.arc(bx, by, 4.5, 0, Math.PI * 2); ctx.fillStyle = '#ef4444'; ctx.fill();
        ctx.beginPath(); ctx.arc(bx, by, 4.5, 0, Math.PI); ctx.fillStyle = '#f8fafc'; ctx.fill();
        ctx.strokeStyle = '#090d16'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(bx, by, 4.5, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bx - 4.5, by); ctx.lineTo(bx + 4.5, by); ctx.stroke();
        ctx.beginPath(); ctx.arc(bx, by, 1.4, 0, Math.PI * 2); ctx.fillStyle = '#f8fafc'; ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      // Name + weapon badge
      const w = getWeapon(u);
      const badge = u.isJackpot
        ? `⚠️ ${u.shortName}`
        : u.isPokemon
          ? `${u.pokeDef.emoji} ${u.shortName}${u.moveCooldown > 0 ? ` (${u.moveCooldown})` : ''}`
          : `${w.emoji} ${u.shortName}`;
      ctx.font = 'bold 10.5px "Space Grotesk", sans-serif';
      const bw = Math.max(46, ctx.measureText(badge).width + 10);
      ctx.fillStyle = u.isJackpot ? 'rgba(185,28,28,0.94)' : 'rgba(15,23,42,0.9)';
      ctx.strokeStyle = u.isJackpot ? '#fde047' : u.isPokemon ? (u.pokeDef?.typeColor || '#38bdf8') : '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.roundRect(pt.x - bw / 2, pt.y + 16, bw, 15, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = u.isJackpot ? '#fef08a' : '#f8fafc';
      ctx.textAlign = 'center';
      ctx.fillText(badge, pt.x, pt.y + 27);

      // Live hit% tooltip on targetable hovered enemy
      if (isTarget && hoverCell && hoverCell.col === u.col && hoverCell.row === u.row && active) {
        const aw = getWeapon(active);
        const raw = computeHitAndSpread(active.hirn, aw, distTiles(active, u), u.inCover || isNextToCover(u.col, u.row));
        const hitChance = active.team === 'ally' && hotelBuff.accBonus > 0 ? Math.min(97, Math.round(raw.hitChance + hotelBuff.accBonus)) : raw.hitChance;
        ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(pt.x - 38, pt.y - 53, 76, 20, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = hitChance >= 70 ? '#4ade80' : hitChance >= 45 ? '#fde047' : '#fca5a5';
        ctx.font = 'bold 11.5px "JetBrains Mono", monospace';
        ctx.fillText(`🎯 ${hitChance}%`, pt.x, pt.y - 39);
      }
    }

    // Draw projectiles
    for (const p of projectiles) {
      const k = Math.min(1, p.t / p.dur);
      const x = p.sx + (p.tx - p.sx) * k;
      const y = p.sy + (p.ty - p.sy) * k;
      ctx.save();
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.weaponId === 'railgun' ? 6 : 3.5;
      ctx.beginPath();
      ctx.moveTo(x - (p.tx - p.sx) * 0.14, y - (p.ty - p.sy) * 0.14);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x, y, p.weaponId === 'rpg' ? 6 : 4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Draw popups
    for (const pop of popups) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, pop.life / pop.maxLife));
      ctx.font = '900 13px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3.5;
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    rafId = requestAnimationFrame(render);
  }
  render(performance.now());
  const cdHandle = runMinigameCountdown(shell.stageEl, null, { title, accentColor: '#ef4444' });

  function cleanup() {
    if (destroyed.value) return;
    destroyed.value = true;
    cdHandle?.cancel?.();
    resultOverlay?.destroy();
    resultOverlay = null;
    cancelAnimationFrame(rafId);
    timers.forEach((id) => clearTimeout(id));
    timers = [];
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerdown', onClick);
    window.removeEventListener('keydown', onKey);
    if (document.activeElement && container.contains(document.activeElement)) {
      try { document.activeElement.blur?.(); } catch {}
    }
    shell.destroy();
  }

  window.__PLF_COMBAT_CHECK__ = () => {
    const a = getActiveUnit();
    const enemies = units.filter((u) => u.alive && u.team === 'enemy').map((u) => ({ id: u.id, col: u.col, row: u.row, kind: u.kind }));
    return {
      cols: COLS,
      rows: ROWS,
      arenaKey,
      faction,
      finished,
      surrendered,
      hasHostAbort: hasHostAbortBar(),
      negotiateOpen,
      destroyed: destroyed.value,
      hasExitBtn: Boolean(container.querySelector('#gc-exit-btn')),
      hasSurrenderBtn: Boolean(container.querySelector('#gc-surrender-btn')),
      pokemonUnitsCount: units.filter((u) => u.isPokemon && u.alive).length,
      hotelBuff: hotelBuff.active ? hotelBuff : null,
      active: a ? { id: a.id, col: a.col, row: a.row, team: a.team, isPokemon: Boolean(a.isPokemon), range: getWeapon(a).range || 1 } : null,
      validTargets: a ? getTargetsInRange(a).map((t) => ({ id: t.id, col: t.col, row: t.row })) : [],
      allEnemies: enemies,
    };
  };
  window.__PLF_FORCE_COMBAT_END__ = (won = true) => {
    units.filter((u) => u.team === (won ? 'enemy' : 'ally')).forEach((u) => {
      u.hp = 0;
      u.alive = false;
    });
    checkWinLose();
  };

  return cleanup;
}
