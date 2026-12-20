// Project Love Fighter v1.1 – Crime-Fighter (1993) Inspired Turn-Based Gang Combat

import { rollEnemyLoadout, computeHitAndSpread, resolveJackpotLoot, FACTION_META } from './enemyArsenal.js';
import { getActiveSquad, ensureGangRoster, GANG_CATALOG } from './gangCatalog.js';

const COLS = 8;
const ROWS = 5;
const GRID_X = 68;
const GRID_Y = 74;
const CELL_W = 80;
const CELL_H = 62;
const CW = 780;
const CH = 440;

const ARENA_THEMES = {
  munich_street: { sky1: '#1e293b', road: '#3f4a59', tileA: '#4a5667', tileB: '#424e5e', line: '#e2e8f0', title: 'MÜNCHNER STRASSENKAMPF' },
  playground: { sky1: '#14532d', road: '#ca8a04', tileA: '#e7c677', tileB: '#dab662', line: '#fef08a', title: 'SPIELPLATZ-SHOWDOWN' },
  harbor: { sky1: '#0c4a6e', road: '#334155', tileA: '#3b4a5e', tileB: '#334155', line: '#38bdf8', title: 'HAFEN-KAI BANDENKRIEG' },
  beach_barranco: { sky1: '#0284c7', road: '#eab308', tileA: '#f4dc9c', tileB: '#e8cc84', line: '#fef08a', title: 'PRAIA DO BARRANCO DUELL' },
  storefront: { sky1: '#3b0764', road: '#475569', tileA: '#5b6778', tileB: '#4f5b6b', line: '#f472b6', title: 'LADENFRONT-ESKALATION' },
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
  const {
    weaponsCatalog,
    weaponImages,
    drawCharacter,
    sound,
  } = deps;

  const faction = options?.faction || 'police';
  const severity = Math.min(5, Math.max(1, options?.severity || 2));
  const arenaKey = options?.arena || FACTION_META[faction]?.arena || 'munich_street';
  const theme = ARENA_THEMES[arenaKey] || ARENA_THEMES.munich_street;
  const title = options?.title || `${FACTION_META[faction]?.emoji || '⚔️'} BANDENKAMPF: ${theme.title}`;
  const subtitle = options?.subtitle || `${FACTION_META[faction]?.label || 'Gegner'} · Zug-für-Zug Taktik`;

  ensureGangRoster(player);
  const squadProfiles = getActiveSquad(player, 4);

  // Build allied units (left side: cols 0-1)
  const units = [];
  const playerHp = 115 + Math.round((player.stats?.kraft || 50) * 0.55);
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
    maxHp: playerHp,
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

  const allyRows = [1, 3, 0, 4];
  squadProfiles.forEach((m, idx) => {
    const col = idx < 2 ? 0 : 1;
    const row = allyRows[idx] ?? idx;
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
      hp: m.maxHp || 110,
      maxHp: m.maxHp || 110,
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

  // Build enemy units (right side: cols 6-7)
  const enemyCount = Math.min(5, Math.max(2, options?.enemyCount ?? (2 + Math.floor(severity * 0.7))));
  const enemySlots = [
    { col: 6, row: 2 },
    { col: 6, row: 1 },
    { col: 6, row: 3 },
    { col: 7, row: 0 },
    { col: 7, row: 4 },
  ];
  const jackpotUnits = [];
  for (let i = 0; i < enemyCount; i++) {
    const forceJp = Boolean(options?.forceJackpot && i === 0);
    const load = rollEnemyLoadout(faction, severity, weaponsCatalog, forceJp);
    const hp = 56 + severity * 18 + (load.isJackpot ? 30 : 0);
    const slot = enemySlots[i] || { col: 7, row: i % ROWS };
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

  // Cover crates in middle columns
  const covers = [
    { col: 3, row: 1, hp: 50, maxHp: 50, kind: 'crate' },
    { col: 4, row: 2, hp: 65, maxHp: 65, kind: 'dumpster' },
    { col: 3, row: 3, hp: 50, maxHp: 50, kind: 'crate' },
    { col: 5, row: 0, hp: 45, maxHp: 45, kind: 'barrier' },
    { col: 2, row: 4, hp: 45, maxHp: 45, kind: 'barrier' },
  ];

  // State
  let round = 1;
  let turnOrder = [];
  let turnIndex = 0;
  let autoGang = false;
  let busy = false;
  let finished = false;
  let hoverCell = null;
  let projectiles = [];
  let popups = [];
  let logText = jackpotUnits.length > 0
    ? `⚠️ ACHTUNG: ${jackpotUnits.map((j) => j.jackpotTitle).join(', ')} im Gefecht!`
    : 'Dein Zug! Klicke ein grünes Feld (Bewegen) oder einen roten Gegner (Feuern).';
  let rafId = 0;
  let timers = [];
  const destroyed = { value: false };

  function schedule(fn, ms) {
    const id = window.setTimeout(() => {
      if (!destroyed.value && !finished) fn();
    }, ms);
    timers.push(id);
    return id;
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
        // End-of-round passives (Wade heals!)
        for (const u of units) {
          if (u.alive && u.memberId === 'wade' && u.hp < u.maxHp) {
            u.hp = Math.min(u.maxHp, u.hp + 10);
            addPopup(u.col, u.row, '+10 HP', '#4ade80');
          }
          if (u.alive && u.burnTurns > 0) {
            u.burnTurns--;
            applyDamage(u, 10, '#f97316', '🔥 -10');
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

  function applyDamage(target, dmg, color = '#ef4444', customText = null) {
    if (!target || !target.alive) return;
    let finalDmg = dmg;
    if (target.inCover) finalDmg = Math.round(finalDmg * 0.72);
    if (target.memberId === 'cyber_arnie') finalDmg = Math.round(finalDmg * 0.75);
    finalDmg = Math.max(4, finalDmg);
    target.hp = Math.max(0, target.hp - finalDmg);
    target.hurtFlash = 0.25;
    addPopup(target.col, target.row, customText || `-${finalDmg}`, color);
    if (target.hp <= 0) {
      target.alive = false;
      addPopup(target.col, target.row, 'K.O.!', '#fef08a');
    }
  }

  function getWeapon(u) {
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
    const { hitChance, rowMissChance } = computeHitAndSpread(attacker.hirn, w, d, targetCovered);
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
    const shotColor = colorMap[w.fireStyle] || '#fbbf24';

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
          let dmg = Math.round(basePower * (isCrit ? 1.45 : 1));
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

  function runAiTurn(u) {
    busy = true;
    if (u.stunTurns > 0) {
      u.stunTurns--;
      addPopup(u.col, u.row, 'BETÄUBT!', '#38bdf8');
      logText = `${u.shortName} ist noch betäubt und setzt aus!`;
      schedule(() => endTurn(), 420);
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
      logText = `${next.shortName} am Zug (${getWeapon(next).emoji} ${getWeapon(next).shortName}, Reichweite ${getWeapon(next).range || 1}, 🧠${next.hirn}).`;
    }
    updateHud();
  }

  function checkWinLose() {
    if (finished) return true;
    const alliesAlive = units.some((u) => u.alive && u.team === 'ally');
    const enemiesAlive = units.some((u) => u.alive && u.team === 'enemy');
    if (enemiesAlive && alliesAlive) return false;

    finished = true;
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
      logText = won
        ? `🏆 SIEG!${bonusCash > 0 ? ` +${bonusCash} € Jackpot-Beute!` : ''}${lootedWeapons.length > 0 ? ` 🎁 Abgegriffen: ${lootedWeapons.map((id) => weaponsCatalog[id]?.shortName || id).join(', ')}!` : ''}`
        : '🤕 Niederlage im Bandenkampf!';
    } else {
      sound?.bump?.();
      logText = '🤕 Dein Trupp wurde im Rastergefecht überrannt!';
    }
    updateHud();
    schedule(() => {
      cleanup();
      onFinish({
        wonFight: won,
        jackpotKills: jackpotUnits.filter((j) => !j.alive).length,
        bonusCash,
        lootedWeapons,
        summary: logText,
      });
    }, 1150);
    return true;
  }

  // ===== Render Modal UI =====
  const jackpotBanner = jackpotUnits.length > 0
    ? `<div class="plf-jackpot-banner">⚠️ AUSNAHME-GEGNER ENTDECKT: ${jackpotUnits.map((j) => `${j.jackpotTitle} (🧠${j.hirn} · Extra-Beute +${j.bonusCash} €)`).join(' · ')}</div>`
    : '';

  container.innerHTML = `
    <div class="modal-header">
      <div>
        <h2>${title}</h2>
        <span style="font-size:13px; color:var(--text-secondary);">${subtitle}</span>
      </div>
      <span class="action-tag" id="gc-round-tag">Runde 1</span>
    </div>
    <div class="modal-body plf-combat-modal-body">
      ${jackpotBanner}
      <div class="minigame-hud-bar" style="font-size:13.5px; font-weight:800;">
        <span id="gc-active-label">Am Zug: —</span>
        <span id="gc-allies-hp">Crew: —</span>
        <span id="gc-enemies-hp">Gegner: —</span>
      </div>
      <canvas id="gc-canvas" class="minigame-canvas" width="${CW}" height="${CH}" style="aspect-ratio:${CW} / ${CH}; cursor:crosshair;"></canvas>
      <div class="plf-combat-log" id="gc-log">${logText}</div>
      <div class="plf-combat-actions">
        <button class="btn btn-amber" id="gc-fire-btn" style="padding:7px 14px; font-size:13.5px;">🔫 Nächsten Gegner feuern [SPACE]</button>
        <button class="btn" id="gc-cover-btn" style="padding:7px 14px; font-size:13.5px;">🛡️ Deckung [C]</button>
        <button class="btn ${autoGang ? 'btn-emerald' : ''}" id="gc-auto-btn" style="padding:7px 14px; font-size:13.5px;">🤖 Gang-Auto-Zug: ${autoGang ? 'AN' : 'AUS'}</button>
        <button class="btn btn-emerald" id="gc-ai-step-btn" style="padding:7px 14px; font-size:13.5px;">⚡ Zug per KI</button>
      </div>
      <div style="font-size:11.5px; color:var(--text-secondary); text-align:center;">WASD / Pfeiltasten: Bewegen · Klick / SPACE: Feuern · C: Deckung</div>
    </div>
  `;

  const canvas = container.querySelector('#gc-canvas');
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  canvas.width = Math.round(CW * dpr);
  canvas.height = Math.round(CH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const elRound = container.querySelector('#gc-round-tag');
  const elActive = container.querySelector('#gc-active-label');
  const elAllies = container.querySelector('#gc-allies-hp');
  const elEnemies = container.querySelector('#gc-enemies-hp');
  const elLog = container.querySelector('#gc-log');
  const elAuto = container.querySelector('#gc-auto-btn');

  function updateHud() {
    if (destroyed.value) return;
    const u = getActiveUnit();
    const alliesHp = units.filter((x) => x.alive && x.team === 'ally').reduce((s, x) => s + x.hp, 0);
    const enemiesAlive = units.filter((x) => x.alive && x.team === 'enemy').length;
    elRound.textContent = `Runde ${round}`;
    elActive.textContent = u
      ? `Am Zug: ${u.shortName} (${getWeapon(u).emoji} ${getWeapon(u).shortName} · R:${getWeapon(u).range || 1} · 🧠${u.hirn})`
      : 'Gefecht beendet';
    elAllies.textContent = `🟢 Crew-HP: ${alliesHp}`;
    elEnemies.textContent = `🔴 Gegner: ${enemiesAlive}`;
    elLog.textContent = logText;
    elAuto.textContent = `🤖 Gang-Auto-Zug: ${autoGang ? 'AN' : 'AUS'}`;
    elAuto.className = `btn ${autoGang ? 'btn-emerald' : ''}`;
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
    if (busy || finished) return;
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
  const onKey = (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
    if (busy || finished) return;
    const u = getActiveUnit();
    if (!u || u.team !== 'ally') return;
    const k = e.key.toLowerCase();
    if (e.code === 'Space' || e.key === 'Enter') {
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

  container.querySelector('#gc-fire-btn')?.addEventListener('click', () => {
    if (busy || finished) return;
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
    if (busy || finished) return;
    const u = getActiveUnit();
    if (u && u.team === 'ally') performCover(u);
  });
  container.querySelector('#gc-auto-btn')?.addEventListener('click', () => {
    autoGang = !autoGang;
    updateHud();
    const u = getActiveUnit();
    if (autoGang && !busy && !finished && u && u.team === 'ally' && !u.isPlayer) {
      runAiTurn(u);
    }
  });
  container.querySelector('#gc-ai-step-btn')?.addEventListener('click', () => {
    if (busy || finished) return;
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

    // Rich Retro Pop-Art street & neon storefront skyline
    const skyG = ctx.createLinearGradient(0, 0, 0, GRID_Y);
    skyG.addColorStop(0, '#090d16');
    skyG.addColorStop(1, theme.sky1);
    ctx.fillStyle = skyG;
    ctx.fillRect(0, 0, CW, GRID_Y);

    // Neon Pop-Art storefronts along top curb
    const shops = [
      { x: 24, w: 120, name: 'PIZZA', c: '#ef4444' },
      { x: 170, w: 132, name: 'ARCADE', c: '#a855f7' },
      { x: 332, w: 112, name: 'BAR', c: '#f59e0b' },
      { x: 472, w: 130, name: 'WAFFEN', c: '#06b6d4' },
      { x: 632, w: 124, name: 'KIOSK', c: '#22c55e' },
    ];
    for (const sh of shops) {
      ctx.fillStyle = '#111827';
      ctx.fillRect(sh.x, 4, sh.w, GRID_Y - 12);
      ctx.fillStyle = sh.c + '33';
      ctx.fillRect(sh.x + 8, 28, sh.w - 16, GRID_Y - 38);
      ctx.strokeStyle = sh.c;
      ctx.lineWidth = 2;
      ctx.strokeRect(sh.x + 1, 5, sh.w - 2, GRID_Y - 14);
      ctx.fillStyle = sh.c;
      ctx.font = 'bold 12px Bangers, Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(sh.name, sh.x + sh.w / 2, 21);
    }

    // Cracked asphalt road + curb strip
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, GRID_Y - 8, CW, 8);
    ctx.fillStyle = theme.road;
    ctx.fillRect(0, GRID_Y, CW, ROWS * CELL_H + 24);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let r = 0; r < ROWS; r++) {
      ctx.fillRect(GRID_X + 4 * CELL_W - 18, GRID_Y + r * CELL_H + 14, 36, 26); // Crosswalk stripes!
    }

    // Header badge bar
    ctx.fillStyle = 'rgba(9,13,22,0.82)';
    ctx.fillRect(0, CH - 24, CW, 24);
    ctx.fillStyle = theme.line;
    ctx.font = 'bold 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`⚔️ ${theme.title} · NUR NACH VORNE SCHIESSEN!`, 18, CH - 8);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`CREW: ${units.filter((u) => u.team === 'ally' && u.alive).length}  vs  ${FACTION_META[faction]?.label.toUpperCase() || 'GEGNER'}`, CW - 18, CH - 8);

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
        ctx.strokeStyle = 'rgba(15,23,42,0.38)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, CELL_W, CELL_H);

        // Highlight forward firing lane for active unit!
        if (!busy && !finished && active && r === active.row) {
          const wr = getWeapon(active).range || 1;
          const inLane = active.team === 'ally' ? c > active.col && c - active.col <= wr : c < active.col && active.col - c <= wr;
          if (inLane) {
            ctx.fillStyle = active.team === 'ally' ? 'rgba(251,191,36,0.18)' : 'rgba(239,68,68,0.14)';
            ctx.fillRect(x + 2, y + 2, CELL_W - 4, CELL_H - 4);
            ctx.fillStyle = active.team === 'ally' ? 'rgba(251,191,36,0.45)' : 'rgba(239,68,68,0.35)';
            ctx.font = 'bold 14px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(active.team === 'ally' ? '▸' : '◂', x + CELL_W / 2, y + CELL_H / 2 + 5);
          }
        }

        if (moveCells.some((m) => m.col === c && m.row === r)) {
          ctx.fillStyle = hoverCell && hoverCell.col === c && hoverCell.row === r ? 'rgba(74,222,128,0.45)' : 'rgba(16,185,129,0.22)';
          ctx.fillRect(x + 2, y + 2, CELL_W - 4, CELL_H - 4);
        }
      }
    }

    // Center dashed lane divider
    ctx.strokeStyle = 'rgba(254,240,138,0.5)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(GRID_X + 4 * CELL_W, GRID_Y);
    ctx.lineTo(GRID_X + 4 * CELL_W, GRID_Y + ROWS * CELL_H);
    ctx.stroke();
    ctx.setLineDash([]);

    // Detailed Pop-Art covers (wooden cross-braced crates, steel dumpsters, striped concrete barriers!)
    for (const cov of covers) {
      if (cov.hp <= 0) continue;
      const pt = cellCenter(cov.col, cov.row);
      ctx.save();
      ctx.fillStyle = 'rgba(9,13,22,0.5)';
      ctx.beginPath(); ctx.roundRect(pt.x - 24, pt.y - 10, 52, 34, 5); ctx.fill();
      if (cov.kind === 'dumpster') {
        ctx.fillStyle = '#15803d'; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.roundRect(pt.x - 27, pt.y - 18, 54, 34, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#111827';
        ctx.fillRect(pt.x - 25, pt.y - 16, 50, 9);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(pt.x - 19, pt.y - 3, 6, 15);
        ctx.fillRect(pt.x + 13, pt.y - 3, 6, 15);
      } else if (cov.kind === 'barrier') {
        ctx.fillStyle = '#94a3b8'; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.roundRect(pt.x - 27, pt.y - 16, 54, 30, 5); ctx.fill(); ctx.stroke();
        for (let sx = -20; sx <= 16; sx += 16) {
          ctx.fillStyle = sx % 32 === 0 ? '#ef4444' : '#f8fafc';
          ctx.fillRect(pt.x + sx, pt.y - 13, 10, 11);
        }
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.arc(pt.x - 20, pt.y - 18, 3.5, 0, Math.PI * 2); ctx.arc(pt.x + 20, pt.y - 18, 3.5, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#b45309'; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.roundRect(pt.x - 26, pt.y - 18, 52, 34, 4); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.5;
        ctx.strokeRect(pt.x - 21, pt.y - 13, 42, 24);
        ctx.beginPath();
        ctx.moveTo(pt.x - 21, pt.y - 13); ctx.lineTo(pt.x + 21, pt.y + 11);
        ctx.moveTo(pt.x + 21, pt.y - 13); ctx.lineTo(pt.x - 21, pt.y + 11);
        ctx.stroke();
        ctx.fillStyle = '#fde68a';
        for (const [rx, ry] of [[-21,-13],[21,-13],[-21,11],[21,11]]) {
          ctx.beginPath(); ctx.arc(pt.x + rx, pt.y + ry, 1.8, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.fillStyle = 'rgba(9,13,22,0.82)';
      ctx.beginPath(); ctx.roundRect(pt.x - 18, pt.y + 4, 36, 13, 4); ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 9.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`🛡${cov.hp}`, pt.x, pt.y + 14);
      ctx.restore();
    }

    // Draw units
    for (const u of units) {
      if (!u.alive) continue;
      const pt = cellCenter(u.col, u.row);
      const isAct = active && active.id === u.id && !finished;
      const isTarget = targetIds.has(u.id);

      // Selection / Target rings
      if (isAct) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y + 4, 28, 21, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (isTarget) {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 3;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y + 4, 29, 22, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      const angle = u.team === 'ally' ? 0 : Math.PI;
      drawCharacter(ctx, pt.x, pt.y, angle, u.kind, now / 280, u.muzzle > 0, now, u.isJackpot ? 1.18 : 1.04, {
        gangProfile: u.gangProfile,
        weaponId: u.weaponId,
        lod: 1.8,
      });

      if (u.hurtFlash > 0) {
        ctx.fillStyle = 'rgba(239,68,68,0.45)';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 20, 0, Math.PI * 2);
        ctx.fill();
      }

      // Muzzle flash
      if (u.muzzle > 0) {
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(pt.x + (u.team === 'ally' ? 24 : -24), pt.y, 9, 0, Math.PI * 2);
        ctx.fill();
      }

      // HP bar
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(pt.x - 26, pt.y - 29, 52, 7);
      ctx.fillStyle = u.team === 'ally' ? '#22c55e' : u.isJackpot ? '#f59e0b' : '#ef4444';
      ctx.fillRect(pt.x - 25, pt.y - 28, Math.max(0, 50 * (u.hp / u.maxHp)), 5);

      // Name + weapon badge
      const w = getWeapon(u);
      const badge = u.isJackpot ? `⚠️ ${u.shortName}` : `${w.emoji} ${u.shortName}`;
      ctx.font = 'bold 10.5px "Space Grotesk", sans-serif';
      const bw = Math.max(46, ctx.measureText(badge).width + 10);
      ctx.fillStyle = u.isJackpot ? 'rgba(185,28,28,0.94)' : 'rgba(15,23,42,0.9)';
      ctx.strokeStyle = u.isJackpot ? '#fde047' : '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(pt.x - bw / 2, pt.y + 15, bw, 15, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = u.isJackpot ? '#fef08a' : '#f8fafc';
      ctx.textAlign = 'center';
      ctx.fillText(badge, pt.x, pt.y + 26);

      // Live hit% tooltip on targetable hovered enemy
      if (isTarget && hoverCell && hoverCell.col === u.col && hoverCell.row === u.row && active) {
        const aw = getWeapon(active);
        const { hitChance } = computeHitAndSpread(active.hirn, aw, distTiles(active, u), u.inCover || isNextToCover(u.col, u.row));
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(pt.x - 38, pt.y - 52, 76, 20, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = hitChance >= 70 ? '#4ade80' : hitChance >= 45 ? '#fde047' : '#fca5a5';
        ctx.font = 'bold 11.5px "JetBrains Mono", monospace';
        ctx.fillText(`🎯 ${hitChance}%`, pt.x, pt.y - 38);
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
      ctx.beginPath();
      ctx.arc(x, y, p.weaponId === 'rpg' ? 6 : 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Draw popups
    for (const pop of popups) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, pop.life / pop.maxLife));
      ctx.font = '900 13px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.5;
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    // End overlay
    if (finished) {
      const won = units.some((u) => u.alive && u.team === 'ally');
      ctx.fillStyle = 'rgba(15,23,42,0.92)';
      ctx.strokeStyle = won ? '#10b981' : '#ef4444';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(140, 155, 500, 118, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = won ? '#4ade80' : '#fca5a5';
      ctx.font = '28px Bangers, Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(won ? '🏆 GEFECHT GEWONNEN!' : '🤕 ABREIBUNG KASSIERT!', CW / 2, 200);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 14px "Space Grotesk", sans-serif';
      ctx.fillText(logText.slice(0, 68), CW / 2, 236);
    }

    rafId = requestAnimationFrame(render);
  }
  rafId = requestAnimationFrame(render);

  function cleanup() {
    if (destroyed.value) return;
    destroyed.value = true;
    cancelAnimationFrame(rafId);
    timers.forEach((id) => clearTimeout(id));
    timers = [];
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerdown', onClick);
    window.removeEventListener('keydown', onKey);
  }

  window.__PLF_COMBAT_CHECK__ = () => {
    const a = getActiveUnit();
    if (!a) return null;
    const valid = getTargetsInRange(a).map((t) => ({ id: t.id, col: t.col, row: t.row }));
    const enemies = units.filter((u) => u.alive && u.team !== a.team).map((u) => ({ id: u.id, col: u.col, row: u.row }));
    return {
      active: { id: a.id, col: a.col, row: a.row, team: a.team, range: getWeapon(a).range || 1 },
      validTargets: valid,
      allEnemies: enemies,
    };
  };

  return cleanup;
}
