// Project Love Fighter V2 – Gen-1 2v2 Pokémon Turn-Based Duel Minigame (ComicStageShell & Pop-Art Arena)

import { mountComicStageShell } from '../ui/comicStageShell.js';
import { runMinigameCountdown } from '../ui/countdownOverlay.js';
import {
  POKEMON_CATALOG,
  POKEMON_ORDER,
  ensurePokemonState,
  getPlayerBuddyPerks,
  drawPokemonSprite,
} from '../core/pokemonSystem.js';

const INK = '#090d16';
const CW = 740;
const CH = 360;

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

function makeFighter(pokeId, isPlayer) {
  const def = POKEMON_CATALOG[pokeId] || POKEMON_CATALOG.pikachu;
  return {
    id: def.id,
    name: def.name,
    emoji: def.emoji,
    type: def.type,
    typeColor: def.typeColor,
    maxHp: def.hp,
    hp: def.hp,
    atk: def.atk,
    moveName: def.moveName,
    moveDesc: def.moveDesc,
    moveEffect: def.moveEffect,
    cooldownMax: def.cooldown || 3,
    cooldown: 0,
    shield: 0,
    stun: 0,
    burn: 0,
    sleep: 0,
    confuse: 0,
    armorBreak: 0,
    morale: 0,
    isPlayer,
    lunge: 0,
    recoil: 0,
    flash: 0,
  };
}

function pickRandomEnemyTeam(excludeIds = [], count = 2) {
  const pool = POKEMON_ORDER.filter((id) => !excludeIds.includes(id));
  const source = pool.length >= count ? [...pool] : [...POKEMON_ORDER];
  const out = [];
  while (out.length < count && source.length > 0) {
    const idx = Math.floor(Math.random() * source.length);
    out.push(source.splice(idx, 1)[0]);
  }
  return out;
}

function getStatusIcons(f) {
  const icons = [];
  if (f.shield > 0) icons.push(`🛡️${f.shield}`);
  if (f.stun > 0) icons.push(`⚡${f.stun}`);
  if (f.burn > 0) icons.push(`🔥${f.burn}`);
  if (f.sleep > 0) icons.push(`💤${f.sleep}`);
  if (f.confuse > 0) icons.push(`🌀${f.confuse}`);
  if (f.armorBreak > 0) icons.push(`💔${f.armorBreak}`);
  if (f.morale > 0) icons.push(`✨${f.morale}`);
  return icons;
}

function drawArenaBackdrop(ctx) {
  // Crisp sunlit Pop-Art stadium sky
  const sky = ctx.createLinearGradient(0, 0, 0, CH * 0.56);
  sky.addColorStop(0, '#0ea5e9');
  sky.addColorStop(1, '#bae6fd');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CW, CH * 0.56);

  // Subtle comic dots
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  for (let gx = 20; gx < CW; gx += 36) {
    for (let gy = 18; gy < CH * 0.48; gy += 30) {
      ctx.beginPath();
      ctx.arc(gx + (gy % 60 === 0 ? 14 : 0), gy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Stadium crowd arch silhouette
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.moveTo(0, CH * 0.56);
  ctx.lineTo(0, CH * 0.41);
  ctx.quadraticCurveTo(CW * 0.5, CH * 0.28, CW, CH * 0.41);
  ctx.lineTo(CW, CH * 0.56);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Cheerful geometric banner flags
  const flagCols = ['#ef4444', '#facc15', '#22c55e', '#38bdf8', '#f97316'];
  for (let i = 0; i < 12; i++) {
    const fx = 28 + i * 62;
    const fy = CH * 0.36 + Math.abs(i - 5.5) * 4;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + 22, fy + 6);
    ctx.lineTo(fx, fy + 18);
    ctx.closePath();
    ctx.fillStyle = flagCols[i % flagCols.length];
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  // Arena turf field
  const turf = ctx.createLinearGradient(0, CH * 0.54, 0, CH);
  turf.addColorStop(0, '#4ade80');
  turf.addColorStop(1, '#15803d');
  ctx.fillStyle = turf;
  ctx.fillRect(0, CH * 0.54, CW, CH * 0.46);

  // Diagonal mowed stripes
  ctx.fillStyle = 'rgba(255,255,255,0.09)';
  for (let i = -2; i < 10; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 110, CH * 0.54);
    ctx.lineTo(i * 110 + 55, CH * 0.54);
    ctx.lineTo(i * 110 - 20, CH);
    ctx.lineTo(i * 110 - 75, CH);
    ctx.closePath();
    ctx.fill();
  }

  // Center Pokéball arena line
  ctx.strokeStyle = 'rgba(255,255,255,0.88)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(CW * 0.5, CH * 0.54);
  ctx.lineTo(CW * 0.5, CH);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(CW * 0.5, CH * 0.74, 62, 26, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Horizon ink line
  ctx.beginPath();
  ctx.moveTo(0, CH * 0.54);
  ctx.lineTo(CW, CH * 0.54);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Fighter platforms
  ctx.beginPath();
  ctx.ellipse(190, 262, 92, 26, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#dcfce7';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(550, 232, 92, 26, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#fee2e2';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function drawFighterHud(ctx, f, team, activeIdx, x, y, alignRight) {
  const boxW = 248;
  const boxH = 68;
  drawRoundRect(ctx, x, y, boxW, boxH, 11);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Name & type pill
  ctx.font = '900 14px "Inter", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = INK;
  ctx.fillText(`${f.emoji} ${f.name}`, x + 12, y + 18);

  // Team alive balls (2 slots)
  for (let i = 0; i < team.length; i++) {
    const bx = x + boxW - 18 - i * 18;
    const by = y + 17;
    const alive = team[i].hp > 0;
    ctx.beginPath();
    ctx.arc(bx, by, 6, 0, Math.PI * 2);
    ctx.fillStyle = alive ? (i === activeIdx ? '#ef4444' : '#22c55e') : '#94a3b8';
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  // HP bar
  const barX = x + 12;
  const barY = y + 32;
  const barW = boxW - 24;
  const barH = 12;
  const pct = Math.max(0, Math.min(1, f.hp / Math.max(1, f.maxHp)));
  drawRoundRect(ctx, barX, barY, barW, barH, 6);
  ctx.fillStyle = '#e2e8f0';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();

  if (pct > 0.005) {
    drawRoundRect(ctx, barX + 1.5, barY + 1.5, Math.max(6, (barW - 3) * pct), barH - 3, 4.5);
    ctx.fillStyle = pct > 0.5 ? '#22c55e' : pct > 0.25 ? '#facc15' : '#ef4444';
    ctx.fill();
  }

  // HP numbers + status icons
  ctx.font = '800 11.5px "Inter", system-ui, sans-serif';
  ctx.fillStyle = '#334155';
  ctx.textAlign = alignRight ? 'right' : 'left';
  ctx.fillText(`HP ${Math.max(0, Math.round(f.hp))} / ${f.maxHp}`, alignRight ? x + boxW - 12 : x + 12, y + 56);

  const icons = getStatusIcons(f);
  if (icons.length > 0) {
    ctx.textAlign = alignRight ? 'left' : 'right';
    ctx.fillStyle = INK;
    ctx.fillText(icons.join(' '), alignRight ? x + 12 : x + boxW - 12, y + 56);
  }
}

export function launchPokemonDuelMini(container, player, options = {}, deps = {}, onFinish = () => {}) {
  ensurePokemonState(player);
  const sound = deps?.sound;
  const perks = getPlayerBuddyPerks(player);
  const hasHostAbort = Boolean(
    deps?.hasHostAbort ?? container?.closest?.('.modal-card')?.querySelector?.('.minigame-abort-bar')
  );

  // Build player team (up to 2). Fallback Pikachu + Schiggy for trial mode if player owns none.
  let usingTrialTeam = false;
  let playerIds = [...(player.activePokemon || [])].filter((id) => POKEMON_CATALOG[id]);
  if (playerIds.length === 0) {
    playerIds = (player.pokemonBox || []).filter((id) => POKEMON_CATALOG[id]).slice(0, 2);
  }
  if (playerIds.length === 0) {
    playerIds = ['pikachu', 'schiggy'];
    usingTrialTeam = true;
  }
  const enemyIds = Array.isArray(options?.enemyTeam) && options.enemyTeam.length > 0
    ? options.enemyTeam.filter((id) => POKEMON_CATALOG[id]).slice(0, 2)
    : pickRandomEnemyTeam(playerIds, 2);

  const playerTeam = playerIds.map((id) => makeFighter(id, true));
  const enemyTeam = enemyIds.map((id) => makeFighter(id, false));

  // Schiggy buddy perk grants starting shield on lead Pokémon
  if (perks.schiggyStartShield > 0 && playerTeam[0]) {
    playerTeam[0].shield = Math.max(playerTeam[0].shield, 1);
  }

  let pIdx = 0;
  let eIdx = 0;
  let round = 1;
  let paydayBonus = 0;
  let busy = false;
  let finished = false;
  let won = false;
  let cleaned = false;
  let completed = false;
  let rafId = 0;
  let startTs = performance.now();
  let lastTs = startTs;
  let shakeAmp = 0;
  let pendingTimer = null;
  let fxRings = [];
  let endBarExitBtn = null;
  let combatLog = usingTrialTeam
    ? `Leih-Team bereit! Wähle deine erste Attacke.`
    : `Duell startet! ${playerTeam[0].name} vs. ${enemyTeam[0].name}.`;

  const aliveCount = (team) => team.filter((f) => f.hp > 0).length;

  const getBadges = () => [
    { text: `Runde ${round}`, tone: 'amber' },
    { text: `Du ${aliveCount(playerTeam)}/${playerTeam.length}`, tone: 'emerald' },
    { text: `Gegner ${aliveCount(enemyTeam)}/${enemyTeam.length}`, tone: 'rose' },
  ];

  const shell = mountComicStageShell(container, {
    title: 'Pokémon 2v2 Duell',
    subtitle: usingTrialTeam ? 'Arena-Probelauf · Leih-Team Pikachu & Schiggy' : 'Rundenbasiertes Gen-1 Arena-Duell',
    badges: getBadges(),
    controlsHint: '[1] Angriff · [2] Signatur · [3] Tauschen · [←/→ / A/D] Wählen · [SPACE / ENTER] Ausführen · [ESC] Zurück',
    accent: '#2563eb',
    onAbort: () => completeOnce({ won: false, aborted: true, paydayBonus: 0, cashReward: 0 }),
    hasHostAbort,
  });

  const body = shell.stageEl || shell.bodyEl;
  body.style.cssText = 'display:flex; flex-direction:column; gap:10px; padding:10px 12px; background:#fffbeb; color:#090d16;';

  body.innerHTML = `
    <div style="position:relative; border:3.5px solid ${INK}; border-radius:14px; overflow:hidden; box-shadow:4px 4px 0 ${INK}; background:#0f172a;">
      <canvas id="pk-duel-canvas" width="${CW}" height="${CH}" style="display:block; width:100%; height:auto;"></canvas>
    </div>
    <div id="pk-duel-log" style="padding:7px 12px; border:2.5px solid ${INK}; border-radius:10px; background:#ffffff; font-weight:800; font-size:13px; color:${INK}; min-height:22px;"></div>
    <div id="pk-duel-controls" style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;">
      <button type="button" id="pk-act-atk" class="kb-focus" style="flex:1; min-width:140px; padding:9px 14px; font-weight:900; font-size:13.5px; border:2.5px solid ${INK}; border-radius:10px; background:#fef08a; color:${INK}; box-shadow:3px 3px 0 ${INK}; cursor:pointer;">⚔️ Angriff [1]</button>
      <button type="button" id="pk-act-sig" style="flex:1.35; min-width:185px; padding:9px 14px; font-weight:900; font-size:13.5px; border:2.5px solid ${INK}; border-radius:10px; background:#38bdf8; color:${INK}; box-shadow:3px 3px 0 ${INK}; cursor:pointer;"></button>
      <button type="button" id="pk-act-swap" style="flex:0.9; min-width:130px; padding:9px 14px; font-weight:900; font-size:13.5px; border:2.5px solid ${INK}; border-radius:10px; background:#e2e8f0; color:${INK}; box-shadow:3px 3px 0 ${INK}; cursor:pointer;">🔄 Tauschen [3]</button>
    </div>
  `;

  const canvas = body.querySelector('#pk-duel-canvas');
  const ctx = canvas.getContext('2d');
  const logEl = body.querySelector('#pk-duel-log');
  const controlsBar = body.querySelector('#pk-duel-controls');
  const btnAtk = body.querySelector('#pk-act-atk');
  const btnSig = body.querySelector('#pk-act-sig');
  const btnSwap = body.querySelector('#pk-act-swap');
  const actionButtons = [btnAtk, btnSig, btnSwap];
  let focusBtnIdx = 0;

  const syncKbFocus = () => {
    const enabled = actionButtons.filter((b) => b && !b.disabled);
    if (!actionButtons[focusBtnIdx] || actionButtons[focusBtnIdx].disabled) {
      if (enabled.length > 0) focusBtnIdx = actionButtons.indexOf(enabled[0]);
    }
    actionButtons.forEach((b, i) => {
      if (!b) return;
      const focused = !b.disabled && i === focusBtnIdx;
      b.classList.toggle('kb-focus', focused);
      if (focused) {
        b.style.outline = '3px solid #fbbf24';
        b.style.boxShadow = '0 0 0 2px #090d16, 0 0 14px rgba(251,191,36,0.55)';
      } else {
        b.style.outline = '';
        b.style.boxShadow = `3px 3px 0 ${INK}`;
      }
    });
  };

  const spawnRing = (x, y, color, count = 12) => {
    fxRings.push({ x, y, r: 10, maxR: 56, color, age: 0, life: 0.45 });
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count;
      fxRings.push({
        dot: true,
        x,
        y,
        vx: Math.cos(ang) * (80 + Math.random() * 80),
        vy: Math.sin(ang) * (80 + Math.random() * 80),
        r: 4 + Math.random() * 3,
        color,
        age: 0,
        life: 0.42,
      });
    }
  };

  const ensureExitButtonHasAttr = (onExitCb) => {
    const endBar = shell.endBarEl || body;
    let btn = endBar.querySelector('[data-plf-finish-exit="1"]');
    if (!btn) {
      const candidate = endBar.querySelector('button');
      if (candidate) {
        candidate.setAttribute('data-plf-finish-exit', '1');
        btn = candidate;
      } else {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.setAttribute('data-plf-finish-exit', '1');
        btn.textContent = '🚪 EXIT / Weiter [ENTER]';
        btn.style.cssText = `padding:9px 22px; font-size:14.5px; font-weight:900; border:2.5px solid ${INK}; border-radius:10px; background:#22c55e; color:${INK}; box-shadow:3px 3px 0 ${INK}; cursor:pointer;`;
        btn.addEventListener('click', onExitCb);
        endBar.appendChild(btn);
      }
    }
    endBarExitBtn = btn;
    return btn;
  };

  const syncUi = () => {
    const p = playerTeam[pIdx];
    const otherAlive = playerTeam.some((f, i) => i !== pIdx && f.hp > 0);
    if (logEl) logEl.textContent = combatLog;
    btnAtk.disabled = busy || finished || !p || p.hp <= 0;
    btnAtk.style.opacity = btnAtk.disabled ? '0.5' : '1';

    if (p) {
      btnSig.textContent = p.cooldown > 0
        ? `⚡ ${p.moveName} (${p.cooldown} Rd.)`
        : `⚡ ${p.moveName} [2]`;
      btnSig.style.background = p.cooldown > 0 ? '#cbd5e1' : p.typeColor;
    }
    btnSig.disabled = busy || finished || !p || p.hp <= 0 || p.cooldown > 0;
    btnSig.style.opacity = btnSig.disabled ? '0.55' : '1';

    btnSwap.disabled = busy || finished || !otherAlive;
    btnSwap.style.opacity = btnSwap.disabled ? '0.5' : '1';
    syncKbFocus();
    shell.setBadges(getBadges());
  };

  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    if (pendingTimer) clearTimeout(pendingTimer);
    cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown);
  };

  let finalPayload = null;
  const completeOnce = (payload) => {
    if (completed) return finalPayload;
    completed = true;
    finalPayload = payload;
    cleanup();
    if (shell && typeof shell.destroy === 'function') shell.destroy();
    if (typeof onFinish === 'function') onFinish(payload);
    return payload;
  };

  const finishDuel = (didWin) => {
    if (finished) return finalPayload;
    finished = true;
    won = Boolean(didWin);
    busy = false;
    if (pendingTimer) clearTimeout(pendingTimer);
    cancelAnimationFrame(rafId);
    if (controlsBar) controlsBar.style.display = 'none';

    let cashReward = 0;
    if (won) {
      const baseReward = 140 + paydayBonus;
      cashReward = Math.round(baseReward * (perks.mauziCashMult || 1));
      player.cleanMoney = Math.max(0, (Number(player.cleanMoney) || 0) + cashReward);
      if (sound && typeof sound.playSuccess === 'function') sound.playSuccess();
      else if (sound && typeof sound.playCoin === 'function') sound.playCoin();
    } else if (sound && typeof sound.playError === 'function') {
      sound.playError();
    }

    const summary = won
      ? `Sieg in Runde ${round}! Du erhältst +${cashReward} € Arena-Preisgeld${paydayBonus > 0 ? ` (inkl. +${paydayBonus} € Zahltag!)` : ''}.`
      : `Knappe Niederlage nach ${round} Runden. Trainiere dein Team oder fang stärkere Gen-1 Pokémon!`;

    const details = [
      `Dein Team übrig: ${aliveCount(playerTeam)} / ${playerTeam.length}`,
      `Gegner übrig: ${aliveCount(enemyTeam)} / ${enemyTeam.length}`,
      usingTrialTeam ? `Hinweis: Fang wilde Pokémon auf der Karte für dein eigenes Team!` : `Aktive Buddy-Perks bleiben in der Stadt aktiv.`,
    ];

    const payload = {
      won,
      rounds: round,
      playerAlive: aliveCount(playerTeam),
      enemyAlive: aliveCount(enemyTeam),
      paydayBonus,
      cashReward,
      usingTrialTeam,
    };

    const doExit = () => completeOnce(payload);
    renderFrame(performance.now() / 1000);
    shell.setBadges(getBadges());
    shell.showResult({
      won,
      stampText: won ? 'SIEG!' : 'NIEDERLAGE',
      summary,
      details: details.join(' · '),
      exitLabel: '🚪 EXIT / Weiter [ENTER]',
      onExit: doExit,
    });
    ensureExitButtonHasAttr(doExit);
    finalPayload = payload;
    return payload;
  };

  const applyDamage = (attacker, defender, rawDmg, opts = {}) => {
    let dmg = rawDmg;
    if (attacker.morale > 0) dmg *= 1.25;
    if (defender.armorBreak > 0) dmg *= 1.3;
    if (!opts.pierce && defender.shield > 0) {
      defender.shield = Math.max(0, defender.shield - 1);
      dmg *= 0.42;
    }
    dmg = Math.max(4, Math.round(dmg));
    defender.hp = Math.max(0, defender.hp - dmg);
    defender.recoil = 1.0;
    defender.flash = 0.25;
    attacker.lunge = 1.0;
    shakeAmp = Math.max(shakeAmp, dmg >= 28 ? 8 : 4.5);

    const dx = defender.isPlayer ? 190 : 550;
    const dy = defender.isPlayer ? 236 : 206;
    spawnRing(dx, dy, attacker.typeColor || '#facc15', opts.heavy ? 14 : 9);
    if (sound && typeof sound.playHit === 'function') sound.playHit();
    return dmg;
  };

  const executeMove = (attacker, defender, isSignature) => {
    // Check stun/sleep before acting
    if (attacker.sleep > 0) {
      attacker.sleep = Math.max(0, attacker.sleep - 1);
      return `${attacker.name} schläft tief und setzt aus!`;
    }
    if (attacker.stun > 0) {
      attacker.stun = Math.max(0, attacker.stun - 1);
      return `${attacker.name} ist betäubt und kann nicht angreifen!`;
    }
    if (attacker.confuse > 0) {
      attacker.confuse = Math.max(0, attacker.confuse - 1);
      if (Math.random() < 0.35) {
        const selfDmg = Math.max(5, Math.round(attacker.atk * 0.45));
        attacker.hp = Math.max(0, attacker.hp - selfDmg);
        attacker.recoil = 0.7;
        return `${attacker.name} ist verwirrt und verletzt sich selbst (-${selfDmg} HP)!`;
      }
    }

    if (!isSignature) {
      const variance = 0.9 + Math.random() * 0.2;
      const dmg = applyDamage(attacker, defender, attacker.atk * variance);
      return `${attacker.name} trifft ${defender.name} mit Angriff (-${dmg} HP).`;
    }

    attacker.cooldown = attacker.cooldownMax;
    const eff = attacker.moveEffect;
    switch (eff) {
      case 'stun': {
        const dmg = applyDamage(attacker, defender, attacker.atk * 1.15, { heavy: true });
        defender.stun = Math.max(defender.stun, 1);
        return `${attacker.name}: ${attacker.moveName}! -${dmg} HP & ${defender.name} ist betäubt!`;
      }
      case 'shield_push': {
        const dmg = applyDamage(attacker, defender, attacker.atk * 1.0);
        attacker.shield += 1;
        return `${attacker.name}: ${attacker.moveName}! -${dmg} HP & Schutzschild aktiv!`;
      }
      case 'pierce_confuse': {
        const dmg = applyDamage(attacker, defender, attacker.atk * 1.22, { pierce: true, heavy: true });
        defender.confuse = Math.max(defender.confuse, 2);
        return `${attacker.name}: ${attacker.moveName}! -${dmg} HP (durchdringt Schild) & Verwirrung!`;
      }
      case 'burn': {
        const mult = attacker.isPlayer ? (perks.glumandaBurnMult || 1) : 1;
        const dmg = applyDamage(attacker, defender, attacker.atk * 1.12 * mult);
        defender.burn = Math.max(defender.burn, 2);
        return `${attacker.name}: ${attacker.moveName}! -${dmg} HP & ${defender.name} brennt!`;
      }
      case 'root_heal': {
        const dmg = applyDamage(attacker, defender, attacker.atk * 0.95);
        const heal = 22;
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
        return `${attacker.name}: ${attacker.moveName}! -${dmg} HP & +${heal} HP Heilung!`;
      }
      case 'morale': {
        const dmg = applyDamage(attacker, defender, attacker.atk * 0.9);
        attacker.morale = 2;
        return `${attacker.name}: ${attacker.moveName}! -${dmg} HP & +25 % Moral-Boost!`;
      }
      case 'sleep': {
        defender.sleep = 2;
        spawnRing(defender.isPlayer ? 190 : 550, defender.isPlayer ? 236 : 206, '#f472b6', 10);
        return `${attacker.name}: ${attacker.moveName}! ${defender.name} schläft ein!`;
      }
      case 'payday': {
        const dmg = applyDamage(attacker, defender, attacker.atk * 1.05);
        if (attacker.isPlayer) paydayBonus += 45;
        return `${attacker.name}: ${attacker.moveName}! -${dmg} HP${attacker.isPlayer ? ' & +45 € Bonus-Pott!' : '!'}`;
      }
      case 'chaos': {
        const mult = 0.8 + Math.random() * 0.78;
        const dmg = applyDamage(attacker, defender, attacker.atk * mult, { heavy: mult > 1.25 });
        defender.confuse = Math.max(defender.confuse, 2);
        return `${attacker.name}: ${attacker.moveName}! -${dmg} HP & Verwirrung!`;
      }
      case 'burst': {
        const dmg = applyDamage(attacker, defender, attacker.atk * 1.32, { heavy: true });
        return `${attacker.name}: ${attacker.moveName}! Blitz-Treffer (-${dmg} HP)!`;
      }
      case 'armor_break': {
        const dmg = applyDamage(attacker, defender, attacker.atk * 1.2, { heavy: true });
        defender.armorBreak = Math.max(defender.armorBreak, 2);
        return `${attacker.name}: ${attacker.moveName}! -${dmg} HP & Abwehr gebrochen!`;
      }
      case 'teleport': {
        const dmg = applyDamage(attacker, defender, attacker.atk * 1.02, { pierce: true });
        attacker.shield += 1;
        return `${attacker.name}: ${attacker.moveName}! -${dmg} HP & Schild durch Ausweichen!`;
      }
      case 'block': {
        const dmg = applyDamage(attacker, defender, attacker.atk * 0.82);
        attacker.shield += 2;
        const heal = 18;
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
        return `${attacker.name}: ${attacker.moveName}! -${dmg} HP, Schild x2 & +${heal} HP!`;
      }
      case 'dragon_pierce': {
        const dmg = applyDamage(attacker, defender, 36, { pierce: true, heavy: true });
        return `${attacker.name}: ${attacker.moveName}! -${dmg} HP (absoluter Durchschlag)!`;
      }
      default: {
        const dmg = applyDamage(attacker, defender, attacker.atk * 1.15);
        return `${attacker.name}: ${attacker.moveName}! -${dmg} HP.`;
      }
    }
  };

  const applyEndOfTurnEffects = (f) => {
    const msgs = [];
    if (f.burn > 0 && f.hp > 0) {
      f.burn = Math.max(0, f.burn - 1);
      const burnDmg = Math.round(9 * (!f.isPlayer ? (perks.glumandaBurnMult || 1) : 1));
      f.hp = Math.max(0, f.hp - burnDmg);
      msgs.push(`${f.name} verliert ${burnDmg} HP durch Brand.`);
    }
    if (f.cooldown > 0) f.cooldown = Math.max(0, f.cooldown - 1);
    if (f.morale > 0) f.morale = Math.max(0, f.morale - 1);
    if (f.armorBreak > 0) f.armorBreak = Math.max(0, f.armorBreak - 1);
    return msgs;
  };

  const autoSwitchIfKo = (team, idx) => {
    if (team[idx] && team[idx].hp > 0) return { idx, switched: false };
    const nextIdx = team.findIndex((f) => f.hp > 0);
    if (nextIdx >= 0) return { idx: nextIdx, switched: true };
    return { idx, switched: false };
  };

  const runEnemyTurn = () => {
    if (finished || cleaned) return;
    const eSw = autoSwitchIfKo(enemyTeam, eIdx);
    eIdx = eSw.idx;
    if (aliveCount(enemyTeam) === 0) {
      finishDuel(true);
      return;
    }

    const p = playerTeam[pIdx];
    const e = enemyTeam[eIdx];
    const useSig = e.cooldown === 0 && Math.random() < 0.55;
    let msg = executeMove(e, p, useSig);

    const endMsgs = [
      ...applyEndOfTurnEffects(p),
      ...applyEndOfTurnEffects(e),
    ];
    if (endMsgs.length > 0) msg += ` ${endMsgs.join(' ')}`;

    const pAfter = autoSwitchIfKo(playerTeam, pIdx);
    if (pAfter.switched) {
      pIdx = pAfter.idx;
      msg += ` ${playerTeam[pIdx].name} springt ein!`;
    }
    const eAfter = autoSwitchIfKo(enemyTeam, eIdx);
    if (eAfter.switched) {
      eIdx = eAfter.idx;
      msg += ` Gegner schickt ${enemyTeam[eIdx].name}!`;
    }

    combatLog = msg;
    if (aliveCount(playerTeam) === 0) {
      finishDuel(false);
      return;
    }
    if (aliveCount(enemyTeam) === 0) {
      finishDuel(true);
      return;
    }

    round += 1;
    busy = false;
    syncUi();
  };

  const performPlayerAction = (kind) => {
    if (finished || busy || cleaned) return;
    const p = playerTeam[pIdx];
    const e = enemyTeam[eIdx];
    if (!p || !e || p.hp <= 0) return;

    if (kind === 'swap') {
      const nextIdx = playerTeam.findIndex((f, i) => i !== pIdx && f.hp > 0);
      if (nextIdx < 0) return;
      pIdx = nextIdx;
      combatLog = `Du wechselst zu ${playerTeam[pIdx].name}!`;
      busy = true;
      syncUi();
      pendingTimer = setTimeout(runEnemyTurn, 620);
      return;
    }

    const isSig = kind === 'sig';
    if (isSig && p.cooldown > 0) return;

    busy = true;
    let msg = executeMove(p, e, isSig);

    const eSw = autoSwitchIfKo(enemyTeam, eIdx);
    if (eSw.switched) {
      eIdx = eSw.idx;
      msg += ` ${e.name} ist K.O.! Gegner schickt ${enemyTeam[eIdx].name}.`;
    }
    combatLog = msg;
    syncUi();

    if (aliveCount(enemyTeam) === 0) {
      pendingTimer = setTimeout(() => finishDuel(true), 520);
      return;
    }
    pendingTimer = setTimeout(runEnemyTurn, 680);
  };

  const renderFrame = (timeSec) => {
    ctx.save();
    if (shakeAmp > 0.2) {
      ctx.translate((Math.random() - 0.5) * shakeAmp, (Math.random() - 0.5) * shakeAmp);
    }

    drawArenaBackdrop(ctx);

    const p = playerTeam[pIdx];
    const e = enemyTeam[eIdx];

    if (e && e.hp > 0) {
      const ex = 550 - e.lunge * 44 + e.recoil * 16;
      const ey = 196 + e.lunge * 12;
      ctx.save();
      if (e.flash > 0.02) ctx.filter = 'brightness(1.8)';
      drawPokemonSprite(ctx, e.id, ex, ey, 84, timeSec);
      ctx.restore();
    }

    if (p && p.hp > 0) {
      const px = 190 + p.lunge * 44 - p.recoil * 16;
      const py = 224 - p.lunge * 12;
      ctx.save();
      if (p.flash > 0.02) ctx.filter = 'brightness(1.8)';
      drawPokemonSprite(ctx, p.id, px, py, 92, timeSec);
      ctx.restore();
    }

    // Impact rings & sparks
    for (let i = 0; i < fxRings.length; i++) {
      const fx = fxRings[i];
      const alpha = Math.max(0, 1 - fx.age / fx.life);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (fx.dot) {
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, fx.r, 0, Math.PI * 2);
        ctx.fillStyle = fx.color;
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = INK;
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, fx.r, 0, Math.PI * 2);
        ctx.lineWidth = 5;
        ctx.strokeStyle = fx.color;
        ctx.stroke();
      }
      ctx.restore();
    }

    // HUD panels
    if (p) drawFighterHud(ctx, p, playerTeam, pIdx, 18, 16, false);
    if (e) drawFighterHud(ctx, e, enemyTeam, eIdx, CW - 266, 16, true);

    ctx.restore();
  };

  const step = (ts) => {
    if (finished || cleaned) return;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    const timeSec = (ts - startTs) / 1000;
    shakeAmp = Math.max(0, shakeAmp - dt * 22);

    for (const f of [...playerTeam, ...enemyTeam]) {
      f.lunge = Math.max(0, f.lunge - dt * 4.5);
      f.recoil = Math.max(0, f.recoil - dt * 4.5);
      f.flash = Math.max(0, f.flash - dt * 2.2);
    }

    for (let i = fxRings.length - 1; i >= 0; i--) {
      const fx = fxRings[i];
      fx.age += dt;
      if (fx.dot) {
        fx.x += fx.vx * dt;
        fx.y += fx.vy * dt;
      } else {
        fx.r = 10 + (fx.age / fx.life) * (fx.maxR - 10);
      }
      if (fx.age >= fx.life) fxRings.splice(i, 1);
    }

    renderFrame(timeSec);
    rafId = requestAnimationFrame(step);
  };

  const moveFocus = (dir) => {
    const len = actionButtons.length;
    for (let step = 1; step <= len; step++) {
      const next = (focusBtnIdx + dir * step + len * 2) % len;
      if (actionButtons[next] && !actionButtons[next].disabled) {
        focusBtnIdx = next;
        syncKbFocus();
        return;
      }
    }
  };

  const onKeyDown = (e) => {
    if (finished) {
      if (e.key === 'Enter' || e.key === ' ' || e.code === 'Space' || e.key === 'Escape') {
        e.preventDefault();
        if (endBarExitBtn) endBarExitBtn.click();
        else completeOnce(finalPayload || { won, playerAlive: aliveCount(playerTeam), enemyAlive: aliveCount(enemyTeam) });
      }
      return;
    }
    const k = e.key.toLowerCase();
    if (e.key === 'ArrowRight' || k === 'd' || (e.key === 'Tab' && !e.shiftKey)) {
      e.preventDefault();
      moveFocus(1);
    } else if (e.key === 'ArrowLeft' || k === 'a' || (e.key === 'Tab' && e.shiftKey)) {
      e.preventDefault();
      moveFocus(-1);
    } else if (k === '1') {
      e.preventDefault();
      focusBtnIdx = 0;
      performPlayerAction('atk');
    } else if (k === '2') {
      e.preventDefault();
      focusBtnIdx = 1;
      performPlayerAction('sig');
    } else if (k === '3') {
      e.preventDefault();
      focusBtnIdx = 2;
      performPlayerAction('swap');
    } else if (e.key === ' ' || e.code === 'Space' || e.key === 'Enter') {
      e.preventDefault();
      const target = actionButtons[focusBtnIdx];
      if (target && !target.disabled) {
        target.click();
      } else {
        performPlayerAction('atk');
      }
    } else if (k === 'escape' && !hasHostAbort) {
      e.preventDefault();
      completeOnce({ won: false, aborted: true, paydayBonus: 0, cashReward: 0 });
    }
  };

  btnAtk.addEventListener('click', () => performPlayerAction('atk'));
  btnSig.addEventListener('click', () => performPlayerAction('sig'));
  btnSwap.addEventListener('click', () => performPlayerAction('swap'));
  window.addEventListener('keydown', onKeyDown);

  // Expose debug/test state hook
  window.__PLF_POKE_DUEL_STATE__ = () => ({
    finished,
    won,
    playerAlive: aliveCount(playerTeam),
    enemyAlive: aliveCount(enemyTeam),
    forceFinish: (didWin = true) => finishDuel(Boolean(didWin)),
  });

  syncUi();
  renderFrame(0);
  const cdHandle = runMinigameCountdown(canvas.parentElement || body, null, {
    title: 'Pokémon 2v2 Duell',
    accentColor: '#2563eb',
  });
  rafId = requestAnimationFrame(step);

  return {
    cleanup: () => {
      cdHandle?.cancel?.();
      cleanup();
    },
    destroy: () => {
      cdHandle?.cancel?.();
      completeOnce({ won, aborted: !finished, paydayBonus, cashReward: 0 });
    },
  };
}
