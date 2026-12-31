// Project Love Fighter V2 – Gen-1 Pokémon Catch Minigame (ComicStageShell, Biome Scenery & Arc/Wobble Physics)

import { mountComicStageShell } from '../ui/comicStageShell.js';
import { runMinigameCountdown } from '../ui/countdownOverlay.js';
import {
  POKEMON_CATALOG,
  POKEMON_ORDER,
  POKE_ITEMS,
  ensurePokemonState,
  addCaughtPokemon,
  drawPokemonSprite,
  getBiomeMeta,
  setPokemonNickname,
  rollRandomPokemonNickname,
  getPokemonDisplayName,
  formatTraitBonusLabel,
} from '../core/pokemonSystem.js';

const INK = '#090d16';
const CW = 740;
const CH = 400;
const TIME_LIMIT = 14;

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

function drawPokeballIcon(ctx, x, y, r, isSuper, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Base white ball
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  // Top half (red for Pokéball, blue with red accents for Superball)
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
    ctx.moveTo(-r * 0.72, -r * 0.25);
    ctx.lineTo(-r * 0.3, -r * 0.9);
    ctx.lineTo(-r * 0.14, -r * 0.78);
    ctx.lineTo(-r * 0.54, -r * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(r * 0.72, -r * 0.25);
    ctx.lineTo(r * 0.3, -r * 0.9);
    ctx.lineTo(r * 0.14, -r * 0.78);
    ctx.lineTo(r * 0.54, -r * 0.15);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Subtle top shine
  ctx.beginPath();
  ctx.ellipse(-r * 0.3, -r * 0.42, r * 0.28, r * 0.14, -0.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fill();

  // Center band
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.lineTo(r, 0);
  ctx.lineWidth = Math.max(2, r * 0.22);
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Outer ink stroke
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(2, r * 0.14);
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Center button
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, r * 0.12);
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.13, 0, Math.PI * 2);
  ctx.fillStyle = '#e2e8f0';
  ctx.fill();

  ctx.restore();
}

function drawBiomeBackdrop(ctx, biome, timeSec) {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, CH * 0.62);
  let groundTop = '#4ade80';
  let groundBot = '#15803d';
  let ringBg = '#86efac';

  if (biome === 'water') {
    skyGrad.addColorStop(0, '#38bdf8');
    skyGrad.addColorStop(1, '#bae6fd');
    groundTop = '#0ea5e9';
    groundBot = '#0369a1';
    ringBg = '#7dd3fc';
  } else if (biome === 'night') {
    skyGrad.addColorStop(0, '#1e1b4b');
    skyGrad.addColorStop(1, '#4c1d95');
    groundTop = '#312e81';
    groundBot = '#0f172a';
    ringBg = '#4338ca';
  } else if (biome === 'forest') {
    skyGrad.addColorStop(0, '#166534');
    skyGrad.addColorStop(1, '#86efac');
    groundTop = '#22c55e';
    groundBot = '#14532d';
    ringBg = '#4ade80';
  } else if (biome === 'beach') {
    skyGrad.addColorStop(0, '#38bdf8');
    skyGrad.addColorStop(1, '#fef08a');
    groundTop = '#fde68a';
    groundBot = '#f59e0b';
    ringBg = '#fef3c7';
  } else if (biome === 'street') {
    skyGrad.addColorStop(0, '#fb923c');
    skyGrad.addColorStop(1, '#fed7aa');
    groundTop = '#64748b';
    groundBot = '#334155';
    ringBg = '#94a3b8';
  } else {
    skyGrad.addColorStop(0, '#60a5fa');
    skyGrad.addColorStop(1, '#dbeafe');
    groundTop = '#4ade80';
    groundBot = '#16a34a';
    ringBg = '#86efac';
  }

  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, CW, CH * 0.56);

  // Subtle Pop-Art halftone dots in sky
  ctx.fillStyle = biome === 'night' ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.22)';
  for (let gx = 18; gx < CW; gx += 34) {
    for (let gy = 16; gy < CH * 0.44; gy += 30) {
      ctx.beginPath();
      ctx.arc(gx + (gy % 60 === 0 ? 12 : 0), gy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Biome-specific horizon props
  if (biome === 'night') {
    ctx.beginPath();
    ctx.arc(118, 86, 36, 0, Math.PI * 2);
    ctx.fillStyle = '#fef08a';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // City skyline silhouettes
    ctx.fillStyle = '#0f172a';
    for (let i = 0; i < 10; i++) {
      const bx = i * 82 - 10;
      const bh = 56 + ((i * 37) % 68);
      ctx.fillRect(bx, CH * 0.56 - bh, 74, bh + 4);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, CH * 0.56 - bh, 74, bh + 4);
      // Warm lit windows
      ctx.fillStyle = '#fde047';
      for (let wy = CH * 0.56 - bh + 12; wy < CH * 0.52; wy += 18) {
        if ((i + wy) % 3 !== 0) ctx.fillRect(bx + 14, wy, 10, 9);
        if ((i * 2 + wy) % 2 === 0) ctx.fillRect(bx + 38, wy, 10, 9);
      }
      ctx.fillStyle = '#0f172a';
    }
  } else if (biome === 'street') {
    // Stylized city houses
    const colors = ['#f97316', '#facc15', '#38bdf8', '#f472b6', '#fb7185'];
    for (let i = 0; i < 8; i++) {
      const bx = i * 96 - 6;
      const bh = 68 + ((i * 29) % 58);
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(bx, CH * 0.56 - bh, 86, bh + 2);
      ctx.lineWidth = 3;
      ctx.strokeStyle = INK;
      ctx.strokeRect(bx, CH * 0.56 - bh, 86, bh + 2);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(bx + 14, CH * 0.56 - bh + 14, 18, 20);
      ctx.strokeRect(bx + 14, CH * 0.56 - bh + 14, 18, 20);
      ctx.fillRect(bx + 48, CH * 0.56 - bh + 14, 18, 20);
      ctx.strokeRect(bx + 48, CH * 0.56 - bh + 14, 18, 20);
    }
  } else {
    // Drifting clouds
    const drift = (timeSec * 14) % (CW + 180);
    for (const cx of [140, 420, 650]) {
      const x = ((cx + drift) % (CW + 180)) - 90;
      const y = cx === 420 ? 64 : 88;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y, 22, 0, Math.PI * 2);
      ctx.arc(x + 22, y - 8, 26, 0, Math.PI * 2);
      ctx.arc(x + 48, y, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    if (biome === 'forest' || biome === 'park') {
      // Rounded Pop-Art trees along horizon
      const treeCols = biome === 'forest' ? ['#15803d', '#166534', '#22c55e'] : ['#22c55e', '#4ade80', '#16a34a'];
      for (let i = 0; i < 9; i++) {
        const tx = i * 94 + 12;
        const ty = CH * 0.53 - (i % 2) * 14;
        ctx.fillStyle = '#78350f';
        ctx.fillRect(tx - 6, ty + 6, 12, 34);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(tx - 6, ty + 6, 12, 34);
        ctx.beginPath();
        ctx.arc(tx, ty - 6, 30 + (i % 2) * 8, 0, Math.PI * 2);
        ctx.fillStyle = treeCols[i % treeCols.length];
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  // Ground plane
  const grd = ctx.createLinearGradient(0, CH * 0.56, 0, CH);
  grd.addColorStop(0, groundTop);
  grd.addColorStop(1, groundBot);
  ctx.fillStyle = grd;
  ctx.fillRect(0, CH * 0.56, CW, CH * 0.44);

  // Crisp horizon ink divider
  ctx.beginPath();
  ctx.moveTo(0, CH * 0.56);
  ctx.lineTo(CW, CH * 0.56);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = INK;
  ctx.stroke();

  if (biome === 'water') {
    // Animated water ripples
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 6; i++) {
      const rx = ((i * 145 + timeSec * 28) % (CW + 120)) - 60;
      const ry = CH * 0.64 + (i % 3) * 44;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.quadraticCurveTo(rx + 28, ry - 6, rx + 56, ry);
      ctx.stroke();
    }
  } else if (biome === 'street') {
    // Dashed lane line
    ctx.fillStyle = '#fde047';
    for (let lx = 24; lx < CW; lx += 88) {
      ctx.fillRect(lx, CH * 0.78, 48, 8);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.strokeRect(lx, CH * 0.78, 48, 8);
    }
  }

  // Catch podium platform in center
  ctx.beginPath();
  ctx.ellipse(CW * 0.5, CH * 0.62, 118, 30, 0, 0, Math.PI * 2);
  ctx.fillStyle = ringBg;
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

export function launchPokemonCatchMini(container, player, options = {}, deps = {}, onFinish = () => {}) {
  ensurePokemonState(player);
  const sound = deps?.sound;
  const pokeId = POKEMON_CATALOG[options?.pokeId]
    ? options.pokeId
    : POKEMON_ORDER[Math.floor(Math.random() * POKEMON_ORDER.length)];
  const def = POKEMON_CATALOG[pokeId];
  const biome = options?.biome || def.biomes[0] || 'park';
  const biomeMeta = getBiomeMeta(biome);
  const hasHostAbort = Boolean(
    deps?.hasHostAbort ?? container?.closest?.('.modal-card')?.querySelector?.('.minigame-abort-bar')
  );

  let selectedBall = player.pokeballs.pokeball > 0
    ? 'pokeball'
    : (player.pokeballs.superball > 0 ? 'superball' : 'pokeball');
  let berryActive = false;
  let timeLeft = TIME_LIMIT;
  let phase = 'aim'; // 'aim' | 'flight' | 'wobble' | 'done'
  let finished = false;
  let caught = false;
  let cleaned = false;
  let completed = false;
  let rafId = 0;
  let lastTs = performance.now();
  let startTs = lastTs;
  let statusBanner = `Ziele auf den grünen Ring! [SPACE / Klick]`;

  // Shrinking target ring (1.0 wide -> 0.24 tight)
  let ringValue = 1.0;
  let flightT = 0;
  let throwRingSnapshot = 0.6;
  let throwBallType = 'pokeball';
  let throwTargetX = CW * 0.5;
  let throwTargetY = CH * 0.5;

  // Wobble state
  let wobbleElapsed = 0;
  let wobbleStep = 0;
  let willCatch = false;
  let ballX = CW * 0.5;
  let ballY = CH * 0.87;
  let ballAngle = 0;
  let sparkles = [];
  let pokeVisible = true;
  let shakeAmp = 0;
  let endBarExitBtn = null;

  const targetX = CW * 0.5;
  const targetY = CH * 0.49;

  const getBadges = () => [
    { text: `${def.emoji} ${def.name} (${def.type})`, tone: 'amber' },
    { text: `${biomeMeta.label}`, tone: 'ocean' },
    { text: `⏱ ${Math.max(0, timeLeft).toFixed(1)}s`, tone: timeLeft < 4 ? 'rose' : 'emerald' },
  ];

  const shell = mountComicStageShell(container, {
    title: `Wildes ${def.name}!`,
    subtitle: `${biomeMeta.label} · ${def.rarity} · Fang-Aktion`,
    badges: getBadges(),
    controlsHint: '[SPACE / ENTER] Werfen · [←/→ / A/D] Wählen · [1] Pokéball · [2] Superball · [3/B] Beere · [ESC] Zurück',
    accent: def.typeColor || '#ef4444',
    onAbort: () => completeOnce({ caught: false, aborted: true, pokeId, spawnId: options?.spawnId || null }),
    hasHostAbort,
  });

  const body = shell.stageEl || shell.bodyEl;
  body.style.cssText = 'display:flex; flex-direction:column; gap:10px; padding:10px 12px; background:#fffbeb; color:#090d16;';

  body.innerHTML = `
    <div style="position:relative; border:3.5px solid ${INK}; border-radius:14px; overflow:hidden; box-shadow:4px 4px 0 ${INK}; background:#0f172a;">
      <canvas id="pk-catch-canvas" width="${CW}" height="${CH}" style="display:block; width:100%; height:auto; cursor:crosshair;"></canvas>
      <div id="pk-catch-status" style="position:absolute; left:12px; right:12px; top:10px; pointer-events:none; text-align:center;">
        <span style="display:inline-block; padding:4px 12px; font-weight:900; font-size:13px; background:rgba(255,255,255,0.94); border:2.5px solid ${INK}; border-radius:999px; box-shadow:2px 2px 0 ${INK}; color:${INK};"></span>
      </div>
    </div>
    <div id="pk-catch-controls" style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;">
      <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
        <button type="button" id="pk-btn-poke" style="padding:7px 12px; font-weight:900; font-size:13px; border:2.5px solid ${INK}; border-radius:10px; box-shadow:2.5px 2.5px 0 ${INK}; cursor:pointer;"></button>
        <button type="button" id="pk-btn-super" style="padding:7px 12px; font-weight:900; font-size:13px; border:2.5px solid ${INK}; border-radius:10px; box-shadow:2.5px 2.5px 0 ${INK}; cursor:pointer;"></button>
        <button type="button" id="pk-btn-berry" style="padding:7px 12px; font-weight:900; font-size:13px; border:2.5px solid ${INK}; border-radius:10px; box-shadow:2.5px 2.5px 0 ${INK}; cursor:pointer;"></button>
      </div>
      <button type="button" id="pk-btn-throw" class="kb-focus" style="padding:8px 18px; font-weight:900; font-size:14px; border:2.5px solid ${INK}; border-radius:10px; background:#ef4444; color:#fff; box-shadow:3px 3px 0 ${INK}; cursor:pointer;">🎯 Werfen [SPACE]</button>
    </div>
  `;

  const canvas = body.querySelector('#pk-catch-canvas');
  const ctx = canvas.getContext('2d');
  const statusSpan = body.querySelector('#pk-catch-status span');
  const btnPoke = body.querySelector('#pk-btn-poke');
  const btnSuper = body.querySelector('#pk-btn-super');
  const btnBerry = body.querySelector('#pk-btn-berry');
  const btnThrow = body.querySelector('#pk-btn-throw');
  const controlsBar = body.querySelector('#pk-catch-controls');
  const actionButtons = [btnPoke, btnSuper, btnBerry, btnThrow];
  let focusBtnIdx = 3; // Default to Werfen so Enter/Space throws immediately

  const syncKbFocus = () => {
    const enabled = actionButtons.filter((b) => b && !b.disabled);
    if (!actionButtons[focusBtnIdx] || actionButtons[focusBtnIdx].disabled) {
      if (enabled.includes(btnThrow)) focusBtnIdx = 3;
      else if (enabled.length > 0) focusBtnIdx = actionButtons.indexOf(enabled[0]);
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
        b.style.boxShadow = b === btnThrow ? `3px 3px 0 ${INK}` : `2.5px 2.5px 0 ${INK}`;
      }
    });
  };

  const syncButtons = () => {
    const pb = player.pokeballs.pokeball;
    const sb = player.pokeballs.superball;
    const br = player.pokeballs.berry;
    btnPoke.textContent = `🔴 Pokéball [1] (${pb})`;
    btnPoke.style.background = selectedBall === 'pokeball' ? '#fef08a' : '#ffffff';
    btnPoke.disabled = pb <= 0 || phase !== 'aim';
    btnPoke.style.opacity = btnPoke.disabled ? '0.55' : '1';

    btnSuper.textContent = `🔵 Superball [2] (${sb})`;
    btnSuper.style.background = selectedBall === 'superball' ? '#bfdbfe' : '#ffffff';
    btnSuper.disabled = sb <= 0 || phase !== 'aim';
    btnSuper.style.opacity = btnSuper.disabled ? '0.55' : '1';

    btnBerry.textContent = berryActive ? `🍓 Beere aktiv!` : `🍓 Beere [3/B] (${br})`;
    btnBerry.style.background = berryActive ? '#bbf7d0' : '#ffffff';
    btnBerry.disabled = berryActive || br <= 0 || phase !== 'aim';
    btnBerry.style.opacity = btnBerry.disabled ? '0.55' : '1';

    const hasAnyBall = pb > 0 || sb > 0;
    btnThrow.disabled = phase !== 'aim' || !hasAnyBall;
    btnThrow.style.opacity = btnThrow.disabled ? '0.55' : '1';
    syncKbFocus();
    if (statusSpan) statusSpan.textContent = statusBanner;
    shell.setBadges(getBadges());
  };

  const spawnBurst = (cx, cy, color, count = 14) => {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.3;
      const spd = 65 + Math.random() * 145;
      sparkles.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        r: 3 + Math.random() * 4,
        color,
        life: 0.65 + Math.random() * 0.3,
        age: 0,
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

  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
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

  const finalizeCatchOutcome = (didCatch, customSummary) => {
    if (finished) return finalPayload;
    finished = true;
    caught = Boolean(didCatch);
    phase = 'done';
    cancelAnimationFrame(rafId);
    if (controlsBar) controlsBar.style.display = 'none';

    let rewardInfo = { alreadyOwned: false, bonusCash: 0, autoEquipped: false, profile: null };
    if (caught) {
      rewardInfo = addCaughtPokemon(player, pokeId, biomeMeta.label || biome);
      pokeVisible = false;
      spawnBurst(targetX, targetY + 12, '#facc15', 22);
      if (sound && typeof sound.playSuccess === 'function') sound.playSuccess();
      else if (sound && typeof sound.playCoin === 'function') sound.playCoin();
    } else {
      pokeVisible = true;
      if (sound && typeof sound.playError === 'function') sound.playError();
    }

    const displayName = caught ? getPokemonDisplayName(player, pokeId) : def.name;
    const summary = customSummary || (caught
      ? (rewardInfo.alreadyOwned
        ? `${displayName} ist schon in der Box! +${rewardInfo.bonusCash} € Forschungs-Bonus.`
        : (rewardInfo.autoEquipped
          ? `${displayName} wurde gefangen und direkt ins aktive Team gesetzt!`
          : `${displayName} wurde gefangen und liegt in deiner Pokébox!`))
      : `${def.name} ist entkommen!`);

    const details = caught
      ? [
          `Typ: ${def.type} · ${def.hp} HP · ${def.atk} ATK`,
          `Signatur: ${def.moveName} (${def.moveDesc})`,
          `Buddy-Perk: ${def.buddyPerkDesc}`,
        ]
      : [
          `Tipp: Triff den kleineren grünen Ring für höhere Fangchance.`,
          `Superbälle verbessern deine Chancen deutlich!`,
        ];

    const payload = {
      caught,
      pokeId,
      name: def.name,
      displayName,
      biome,
      spawnId: options?.spawnId || null,
      alreadyOwned: rewardInfo.alreadyOwned,
      bonusCash: rewardInfo.bonusCash,
      autoEquipped: rewardInfo.autoEquipped,
    };

    let catchNickInput = null;
    const persistCatchNickname = (valOverride) => {
      if (!caught) return;
      const raw = valOverride !== undefined ? valOverride : (catchNickInput ? catchNickInput.value : '');
      const saved = setPokemonNickname(player, pokeId, raw);
      if (saved.ok) {
        payload.nickname = saved.nickname;
        payload.displayName = saved.displayName;
      }
    };

    const doExit = () => {
      if (caught && catchNickInput) persistCatchNickname();
      completeOnce(payload);
    };
    statusBanner = caught ? `${displayName} gefangen!` : `${def.name} ist entkommen!`;
    renderFrame(performance.now() / 1000);
    shell.setBadges(getBadges());
    shell.showResult({
      won: caught,
      stampText: caught ? 'GEFANGEN!' : 'ENTKOMMEN',
      summary,
      details: details.join(' · '),
      exitLabel: '🚪 EXIT / Weiter [ENTER]',
      onExit: doExit,
    });

    if (caught && shell.endBarEl) {
      const prof = rewardInfo.profile || player.pokemonProfiles?.[pokeId] || null;
      const bonusLbl = formatTraitBonusLabel(prof?.trait);
      const nickRow = document.createElement('div');
      nickRow.id = 'plf-catch-nickname-box';
      nickRow.style.cssText = `margin-top:8px; display:flex; align-items:center; gap:7px; flex-wrap:wrap; background:#fefce8; color:${INK}; border:2.5px solid ${INK}; border-radius:10px; padding:7px 10px; box-shadow:2px 2px 0 ${INK};`;
      nickRow.innerHTML = `
        <label for="plf-catch-nickname-input" style="font-size:12px; font-weight:900; white-space:nowrap;">✏️ Spitzname vergeben:</label>
        <input id="plf-catch-nickname-input" type="text" maxlength="18" placeholder="${def.name}" style="flex:1; min-width:130px; padding:5px 9px; font-size:13px; font-weight:800; border:2px solid ${INK}; border-radius:8px; background:#fff; color:${INK}; outline:none;" />
        <button type="button" id="plf-catch-nickname-save" style="padding:5px 10px; font-size:12px; font-weight:900; border:2px solid ${INK}; border-radius:8px; background:#22c55e; color:${INK}; cursor:pointer;">💾 Speichern</button>
        <button type="button" id="plf-catch-nickname-random" style="padding:5px 10px; font-size:12px; font-weight:900; border:2px solid ${INK}; border-radius:8px; background:#fde047; color:${INK}; cursor:pointer;">🎲 Zufallsname</button>
        ${prof?.trait ? `<span style="font-size:11px; font-weight:900; padding:2px 7px; border-radius:999px; background:#bbf7d0; border:1.5px solid ${INK}; color:#14532d;">${prof.trait.emoji || ''} ${prof.trait.name}${bonusLbl ? ` (${bonusLbl})` : ''}</span>` : ''}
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
          const rolled = rollRandomPokemonNickname(pokeId);
          if (catchNickInput) catchNickInput.value = rolled;
          persistCatchNickname(rolled);
        });
      }
    }

    ensureExitButtonHasAttr(doExit);
    finalPayload = payload;
    return payload;
  };

  const computeCatchChance = (ringVal, ballKey, hasBerry) => {
    const ballBonus = POKE_ITEMS[ballKey]?.bonus || 1.0;
    const timingBonus = ringVal <= 0.42 ? 0.36 : ringVal <= 0.68 ? 0.2 : 0.06;
    const berryBonus = hasBerry ? 0.22 : 0;
    const base = (1 - def.catchDifficulty) * 0.68 + 0.16;
    return Math.max(0.18, Math.min(0.96, base * ballBonus + timingBonus + berryBonus));
  };

  const launchThrow = () => {
    if (finished || phase !== 'aim') return;
    // Auto-switch if chosen ball ran out
    if ((player.pokeballs[selectedBall] || 0) <= 0) {
      if (player.pokeballs.pokeball > 0) selectedBall = 'pokeball';
      else if (player.pokeballs.superball > 0) selectedBall = 'superball';
      else {
        finalizeCatchOutcome(false, 'Keine Pokébälle mehr übrig! Kaufe neue Bälle im Shop.');
        return;
      }
    }
    throwBallType = selectedBall;
    player.pokeballs[throwBallType] = Math.max(0, player.pokeballs[throwBallType] - 1);
    throwRingSnapshot = ringValue;
    const chance = computeCatchChance(throwRingSnapshot, throwBallType, berryActive);
    willCatch = Math.random() < chance;
    phase = 'flight';
    flightT = 0;
    ballX = CW * 0.5;
    ballY = CH * 0.87;
    throwTargetX = targetX;
    throwTargetY = targetY + 4;
    statusBanner = throwRingSnapshot <= 0.42
      ? 'Super-Wurf! Ball fliegt…'
      : throwRingSnapshot <= 0.68
        ? 'Guter Wurf! Ball fliegt…'
        : 'Ball unterwegs…';
    if (sound && typeof sound.playJump === 'function') sound.playJump();
    syncButtons();
  };

  const useBerry = () => {
    if (finished || phase !== 'aim' || berryActive) return;
    if ((player.pokeballs.berry || 0) <= 0) return;
    player.pokeballs.berry = Math.max(0, player.pokeballs.berry - 1);
    berryActive = true;
    spawnBurst(targetX, targetY, '#f472b6', 12);
    statusBanner = 'Fokus-Bonus aktiv! Ring verlangsamt & Fangchance erhöht!';
    if (sound && typeof sound.playCoin === 'function') sound.playCoin();
    syncButtons();
  };

  const selectBall = (key) => {
    if (finished || phase !== 'aim') return;
    if ((player.pokeballs[key] || 0) <= 0) return;
    selectedBall = key;
    syncButtons();
  };

  const renderFrame = (timeSec) => {
    ctx.save();
    if (shakeAmp > 0.2) {
      ctx.translate((Math.random() - 0.5) * shakeAmp, (Math.random() - 0.5) * shakeAmp);
    }

    drawBiomeBackdrop(ctx, biome, timeSec);

    // Wild Pokémon sprite + shrinking ring
    if (pokeVisible) {
      drawPokemonSprite(ctx, pokeId, targetX, targetY, 96, timeSec);
      if (phase === 'aim') {
        const ringColor = ringValue <= 0.42 ? '#22c55e' : ringValue <= 0.68 ? '#facc15' : '#ef4444';
        // Outer white guide ring
        ctx.beginPath();
        ctx.arc(targetX, targetY, 64, 0, Math.PI * 2);
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.stroke();

        // Shrinking timing ring
        ctx.beginPath();
        ctx.arc(targetX, targetY, Math.max(14, ringValue * 64), 0, Math.PI * 2);
        ctx.lineWidth = 5;
        ctx.strokeStyle = ringColor;
        ctx.stroke();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = INK;
        ctx.stroke();

        if (berryActive) {
          ctx.beginPath();
          ctx.arc(targetX, targetY - 58, 12, 0, Math.PI * 2);
          ctx.fillStyle = '#fef2f2';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = INK;
          ctx.stroke();
          ctx.font = '14px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('🍓', targetX, targetY - 57);
        }
      }
    }

    // Active Pokéball
    if (phase === 'aim' && (player.pokeballs.pokeball > 0 || player.pokeballs.superball > 0)) {
      drawPokeballIcon(ctx, CW * 0.5, CH * 0.86, 20, selectedBall === 'superball', Math.sin(timeSec * 3) * 0.06);
    } else if (phase === 'flight' || phase === 'wobble' || (phase === 'done' && caught)) {
      const r = phase === 'flight' ? 20 - flightT * 4 : 16;
      // Ball shadow during flight
      ctx.beginPath();
      ctx.ellipse(ballX, CH * 0.62, Math.max(8, r * 0.9), 5, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(9,13,22,0.28)';
      ctx.fill();
      drawPokeballIcon(ctx, ballX, ballY, r, throwBallType === 'superball', ballAngle);
    }

    // Wobble progress pips (3 suspenseful shakes)
    if (phase === 'wobble') {
      for (let i = 0; i < 3; i++) {
        const px = targetX - 28 + i * 28;
        const py = targetY + 46;
        ctx.beginPath();
        ctx.arc(px, py, 7, 0, Math.PI * 2);
        ctx.fillStyle = i < wobbleStep ? '#facc15' : 'rgba(255,255,255,0.65)';
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = INK;
        ctx.stroke();
      }
    }

    // Clean geometric sparkles
    for (let i = 0; i < sparkles.length; i++) {
      const sp = sparkles[i];
      const alpha = Math.max(0, 1 - sp.age / sp.life);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      ctx.fillStyle = sp.color;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.restore();
    }

    // Crisp timer bar bottom-left
    const pct = Math.max(0, Math.min(1, timeLeft / TIME_LIMIT));
    drawRoundRect(ctx, 16, CH - 24, 180, 12, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    if (pct > 0.01) {
      drawRoundRect(ctx, 18, CH - 22, 176 * pct, 8, 4);
      ctx.fillStyle = pct > 0.35 ? '#22c55e' : '#ef4444';
      ctx.fill();
    }

    ctx.restore();
  };

  const step = (ts) => {
    if (finished || cleaned) return;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    const timeSec = (ts - startTs) / 1000;
    shakeAmp = Math.max(0, shakeAmp - dt * 18);

    // Update sparkles
    for (let i = sparkles.length - 1; i >= 0; i--) {
      const sp = sparkles[i];
      sp.age += dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 210 * dt;
      if (sp.age >= sp.life) sparkles.splice(i, 1);
    }

    if (phase === 'aim') {
      if (!cdWaiting) {
        timeLeft -= dt;
        const ringSpeed = berryActive ? 0.44 : 0.78;
        ringValue -= ringSpeed * dt;
        if (ringValue < 0.22) ringValue = 1.0;

        if (timeLeft <= 0) {
          timeLeft = 0;
          finalizeCatchOutcome(false, `Zeit abgelaufen! ${def.name} ist geflohen.`);
          return;
        }
        shell.setBadges(getBadges());
      }
    } else if (phase === 'flight') {
      flightT += dt * 1.85;
      const t = Math.min(1, flightT);
      ballX = CW * 0.5 + (throwTargetX - CW * 0.5) * t;
      const arcLift = Math.sin(t * Math.PI) * 145;
      ballY = CH * 0.86 + (throwTargetY - CH * 0.86) * t - arcLift;
      ballAngle += dt * 11;
      if (t >= 1) {
        pokeVisible = false;
        spawnBurst(throwTargetX, throwTargetY, '#ffffff', 14);
        ballX = targetX;
        ballY = CH * 0.58;
        ballAngle = 0;
        phase = 'wobble';
        wobbleElapsed = 0;
        wobbleStep = 0;
        statusBanner = 'Spannung… Ball wackelt!';
        syncButtons();
      }
    } else if (phase === 'wobble') {
      wobbleElapsed += dt;
      const stepDur = 0.58;
      const currentWobble = Math.floor(wobbleElapsed / stepDur);
      const local = (wobbleElapsed % stepDur) / stepDur;
      ballAngle = local < 0.45 ? Math.sin(local / 0.45 * Math.PI * 2) * 0.42 : 0;

      if (currentWobble > wobbleStep) {
        wobbleStep = currentWobble;
        if (wobbleStep <= 3 && sound && typeof sound.playTick === 'function') sound.playTick();
        if (!willCatch && wobbleStep >= 2) {
          // Dramatic escape after 2nd wobble
          pokeVisible = true;
          shakeAmp = 8;
          spawnBurst(ballX, ballY, '#ef4444', 16);
          if (player.pokeballs.pokeball <= 0 && player.pokeballs.superball <= 0) {
            finalizeCatchOutcome(false, `${def.name} hat sich befreit! Keine Pokébälle mehr übrig.`);
            return;
          }
          if (timeLeft <= 0.6) {
            finalizeCatchOutcome(false, `${def.name} hat sich befreit und ist entkommen!`);
            return;
          }
          phase = 'aim';
          berryActive = false;
          ballAngle = 0;
          selectedBall = player.pokeballs.pokeball > 0 ? 'pokeball' : 'superball';
          statusBanner = `Knapp! ${def.name} sprang wieder raus – nochmal!`;
          syncButtons();
        } else if (willCatch && wobbleStep >= 3) {
          finalizeCatchOutcome(true);
          return;
        }
      }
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
    const tgt = e.target;
    if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA' || tgt.isContentEditable)) {
      return;
    }
    if (finished) {
      if (e.key === 'Enter' || e.key === ' ' || e.code === 'Space' || e.key === 'Escape') {
        e.preventDefault();
        if (endBarExitBtn) endBarExitBtn.click();
        else completeOnce(finalPayload || { caught, pokeId, spawnId: options?.spawnId || null });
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
    } else if (e.key === '1') {
      e.preventDefault();
      selectBall('pokeball');
      focusBtnIdx = 3;
      syncKbFocus();
    } else if (e.key === '2') {
      e.preventDefault();
      selectBall('superball');
      focusBtnIdx = 3;
      syncKbFocus();
    } else if (e.key === '3' || k === 'b') {
      e.preventDefault();
      useBerry();
      focusBtnIdx = 3;
      syncKbFocus();
    } else if (e.key === ' ' || e.code === 'Space') {
      e.preventDefault();
      launchThrow();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = actionButtons[focusBtnIdx];
      if (target && !target.disabled && target !== btnThrow) {
        target.click();
      } else {
        launchThrow();
      }
    } else if (e.key === 'Escape' && !hasHostAbort) {
      e.preventDefault();
      completeOnce({ caught: false, aborted: true, pokeId, spawnId: options?.spawnId || null });
    }
  };

  btnPoke.addEventListener('click', () => selectBall('pokeball'));
  btnSuper.addEventListener('click', () => selectBall('superball'));
  btnBerry.addEventListener('click', useBerry);
  btnThrow.addEventListener('click', launchThrow);
  canvas.addEventListener('click', () => {
    if (phase === 'aim') launchThrow();
  });
  window.addEventListener('keydown', onKeyDown);

  // Expose debug/test state hook
  window.__PLF_POKE_CATCH_STATE__ = () => ({
    pokeId,
    finished,
    caught,
    forceCatch: (didCatch = true) => finalizeCatchOutcome(Boolean(didCatch)),
  });

  let cdWaiting = true;
  let cdHandle = null;

  if (player.pokeballs.pokeball <= 0 && player.pokeballs.superball <= 0) {
    cdWaiting = false;
    statusBanner = 'Keine Pokébälle im Inventar!';
    syncButtons();
    finalizeCatchOutcome(false, 'Du hast keine Pokébälle! Kaufe welche im Shop.');
    return { cleanup, destroy: () => completeOnce(finalPayload) };
  }

  syncButtons();
  renderFrame(0);
  cdHandle = runMinigameCountdown(
    canvas.parentElement || body,
    () => {
      cdWaiting = false;
      lastTs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    },
    { title: `Wildes ${def.name}!`, accentColor: def.typeColor || '#ef4444' }
  );
  rafId = requestAnimationFrame(step);

  return {
    cleanup: () => {
      cdHandle?.cancel?.();
      cleanup();
    },
    destroy: () => {
      cdHandle?.cancel?.();
      completeOnce({ caught, aborted: !finished, pokeId, spawnId: options?.spawnId || null });
    },
  };
}
