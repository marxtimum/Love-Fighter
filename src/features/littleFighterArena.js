// Project Love Fighter v1.4 – Little Fighter 2 Inspired 2.5D Belt-Action Brawler Arena
// Replaces the old RPS boxing game (ring_showdown) at McFit / Park-Arena
// Customizable P1/P2 controls (Defaults: P1 8456 + - . , m | P2 tfgh + q a y e/q+a)

import { getGameBindings, normalizeKey, formatKeyLabel, openKeybindingsModal, isRebindingOpen } from './keybindings.js';
import { POKEMON_CATALOG, drawPokemonSprite } from '../core/pokemonSystem.js';
import { mountComicStageShell } from '../ui/comicStageShell.js';
import { mountReadyOverlay } from '../ui/readyOverlay.js';
import { showCenteredResultOverlay } from '../ui/centeredResultOverlay.js';

const CW = 800;
const CH = 460;
const FLOOR_TOP = 240;
const FLOOR_BOT = 420;
const GRAVITY = 1150;

export function launchLittleFighterArena(container, options, deps, onFinish) {
  const { showBriefing, portraits, sound } = deps;
  const variant = String(options?.variant || '').toLowerCase();
  const isOktoberfest = variant === 'oktoberfest';
  const isStreet = variant === 'hafen' || variant === 'hinterhof' || variant === 'street';
  const arenaTheme = isOktoberfest ? 'oktoberfest' : isStreet ? 'street' : 'mcfit';
  const arenaTitle = isOktoberfest
    ? '🍺 WIESN-KEILEREI: BESCHÜTZE DEINEN SCHATZ VORM FESTZELT-STÄNKERER!'
    : isStreet
      ? '⚓ HAFEN-HINTERHOF: ZEIG DEN STRASSEN-STÄNKERERN WO DER HAMMER HÄNGT!'
      : '🥊 SCHÜTZE DEINEN SCHATZ VOR DEM ROIDRAGE-PUMPER!';
  const aiEnemyName = isOktoberfest
    ? 'Festzelt-Stänkerer „Maßkrug-Wastl“'
    : isStreet
      ? 'Kaimauer-Rowdy „Anker-Kalle“'
      : 'Roidrage-Pumper „Bizeps-Benni“';
  let twoPlayer = Boolean(options?.twoPlayer);
  let destroyed = false;
  let innerCleanup = null;

  const kbInit = getGameBindings('little_fighter');
  const closeBrief = showBriefing(
    container,
    {
      title: arenaTitle,
      subtitle: twoPlayer ? '2P Couch-Duell: Tobi vs. Mausi!' : `1P vs. ${aiEnemyName} · Echte 2.5D-Action!`,
      icon: isOktoberfest ? '🍺' : isStreet ? '⚓' : '🥊',
      goal: 'Besiege dein Gegenüber im klassischen <strong>Little-Fighter-2.5D-Stil</strong>! Nutze Tiefe (oben/unten), 3-Hit-Kombos, Sprungtritte, aufhebbare <strong>Arena-Items</strong> (Holzstuhl, Bierfass, Kurzhantel, Bierkrug +HP, Energy +MP) &amp; <strong>🔥 Feuerball-Spezialattacken</strong>!',
      controls: [
        `<strong>P1:</strong> <strong>${formatKeyLabel(kbInit.p1.up)}${formatKeyLabel(kbInit.p1.left)}${formatKeyLabel(kbInit.p1.down)}${formatKeyLabel(kbInit.p1.right)}</strong> bewegen · <strong>${formatKeyLabel(kbInit.p1.attack)}</strong> Kombo · <strong>${formatKeyLabel(kbInit.p1.jump)}</strong> Sprung · <strong>${formatKeyLabel(kbInit.p1.block)}</strong> Block · <strong>${formatKeyLabel(kbInit.p1.special)}</strong> Spezial (35 MP)`,
        `<strong>P2 (2P):</strong> <strong>${formatKeyLabel(kbInit.p2.up)}${formatKeyLabel(kbInit.p2.left)}${formatKeyLabel(kbInit.p2.down)}${formatKeyLabel(kbInit.p2.right)}</strong> bewegen · <strong>${formatKeyLabel(kbInit.p2.attack)}</strong> Kombo · <strong>${formatKeyLabel(kbInit.p2.jump)}</strong> Sprung · <strong>${formatKeyLabel(kbInit.p2.block)}</strong> Block · <strong>${formatKeyLabel(kbInit.p2.special)} / Q+A</strong> Spezial`,
        '<strong>⌨️ Steuerung-Button oben rechts:</strong> Alle Tasten frei anpassbar! · <strong>F2</strong> = 1P/2P · <strong>ESC</strong> = Abbrechen',
      ],
      risk: 'Die blaue MP-Leiste lädt sich automatisch auf. Bei 0 HP gewinnt der K.O.-Sieger!',
      accentColor: '#f59e0b',
    },
    () => {
      if (!destroyed) innerCleanup = startArena();
    }
  );

  function startArena() {
    let finished = false;
    let exitDispatched = false;
    let finishPayload = null;
    let cleanedUp = false;
    let rafId = 0;
    let roundTimer = 60;
    let itemTimer = 4.2;
    let lastT = performance.now();
    let hitStop = 0;
    let bannerText = 'FIGHT!!';
    let bannerTimer = 1.1;
    let keys = new Set();
    let projectiles = [];
    let particles = [];
    let items = isOktoberfest
      ? [
          { kind: 'chair', x: 335, z: 318, life: 24 },
          { kind: 'keg', x: 472, z: 368, life: 24 },
        ]
      : isStreet
        ? [
            { kind: 'chair', x: 340, z: 318, life: 24 },
            { kind: 'bat', x: 468, z: 368, life: 24 },
          ]
        : [
            { kind: 'chair', x: 345, z: 318, life: 24 },
            { kind: 'dumbbell', x: 468, z: 368, life: 24 },
          ];
    const hasHostAbort = Boolean(container.closest('.modal-card')?.querySelector('.minigame-abort-bar'));
    const rawPokeList = options?.activePokemon ?? (typeof window !== 'undefined' ? window.__PLF_ACTIVE_POKEMON__ : null) ?? [];
    const activePokeIds = (Array.isArray(rawPokeList) ? rawPokeList : []).filter((id) => Boolean(POKEMON_CATALOG[id]));
    let pokeUses = 2;
    let pokeCd = 0;
    let pokeUseIdx = 0;
    let pokeFlash = null;
    let readyOverlay = null;
    let resultOverlay = null;

    const makeFighter = (id, name, x, z, facing, color, shirt, portraitKey, isAi) => ({
      id,
      name,
      x,
      z,
      y: 0,
      vx: 0,
      vy: 0,
      facing,
      hp: 160,
      maxHp: 160,
      mp: 70,
      maxMp: 100,
      state: 'idle', // idle, walk, attack, jump, block, hurt, special, ko
      stateTimer: 0,
      comboStep: 0,
      comboWindow: 0,
      comboHits: 0,
      hitDealt: false,
      weapon: null, // null | 'chair' | 'bat'
      weaponUses: 0,
      color,
      shirt,
      portraitKey,
      isAi,
      aiCd: 0.35,
      walkPhase: 0,
    });

    const p1 = makeFighter(
      'p1',
      options?.p1Name || 'Prollo (Tobi)',
      210,
      335,
      1,
      '#f59e0b',
      '#1e293b',
      options?.p1Portrait || 'prollo',
      false
    );
    const p2 = makeFighter(
      'p2',
      twoPlayer ? (options?.p2Name || 'Mausi (Anni)') : aiEnemyName,
      590,
      335,
      -1,
      '#ec4899',
      '#be185d',
      twoPlayer ? (options?.p2Portrait || 'mausi') : 'gamerChris',
      !twoPlayer
    );

    const getBadges = () => [
      { icon: '🥊', label: `P1: ${Math.max(0, Math.round(p1.hp))} HP`, tone: 'emerald' },
      { icon: '💗', label: `${twoPlayer ? 'P2' : 'KI'}: ${Math.max(0, Math.round(p2.hp))} HP`, tone: 'coral' },
      { icon: '⏱️', label: `${Math.max(0, Math.ceil(roundTimer))}s`, tone: roundTimer <= 10 ? 'coral' : 'amber' },
    ];

    container.innerHTML = '';
    const shell = mountComicStageShell(container, {
      title: arenaTitle,
      subtitle: twoPlayer ? '2.5D Belt-Action Arena · 2P Couch-Duell' : `2.5D Belt-Action Arena · vs. ${aiEnemyName}`,
      badges: getBadges(),
      controlsHint: 'Bewegen + Kombo / Sprung / Block / Spezial · [M] 1P/2P · [E] Pokémon-Assist',
      accent: '#f59e0b',
      hasHostAbort,
      onAbort: () => completeOnce(),
    });

    const headerRight = shell.headerEl.querySelector('.comic-shell-header-right');
    const abortBtn = shell.headerEl.querySelector('[data-plf-abort="1"]');
    if (!hasHostAbort && abortBtn) abortBtn.id = 'lf-abort-btn';

    const keysBtn = document.createElement('button');
    keysBtn.type = 'button';
    keysBtn.id = 'lf-keys-btn';
    keysBtn.className = 'btn';
    keysBtn.style.cssText = 'padding:5px 10px; font-size:12px; font-weight:800; border:2.5px solid #090d16; box-shadow:2px 2px 0 #090d16; border-radius:9px; background:#1e293b; color:#f8fafc; cursor:pointer;';
    keysBtn.textContent = '⌨️ Steuerung';

    const elMode = document.createElement('button');
    elMode.type = 'button';
    elMode.id = 'lf-mode-btn';
    elMode.className = 'btn';
    elMode.style.cssText = 'padding:5px 10px; font-size:12px; font-weight:800; border:2.5px solid #090d16; box-shadow:2px 2px 0 #090d16; border-radius:9px; background:#1e293b; color:#f8fafc; cursor:pointer;';
    elMode.textContent = `👥 ${twoPlayer ? '2P Duell' : '1P vs KI'}`;

    if (headerRight) {
      if (abortBtn) {
        headerRight.insertBefore(keysBtn, abortBtn);
        headerRight.insertBefore(elMode, abortBtn);
      } else {
        headerRight.appendChild(keysBtn);
        headerRight.appendChild(elMode);
      }
    }

    const hintDom = shell.bodyEl.querySelector('.comic-shell-hint');
    if (hintDom) hintDom.id = 'lf-kb-sub';

    shell.stageEl.style.cssText = 'padding:10px 14px; gap:8px; display:flex; flex-direction:column; align-items:center; background:#090d16;';
    shell.stageEl.innerHTML = `
      <span id="lf-timer" style="display:none;">⏱️ 60s</span>
      <div id="lf-stage" style="position:relative; width:100%; display:flex; justify-content:center;">
        <canvas id="lf-canvas" class="minigame-canvas" width="${CW}" height="${CH}" style="aspect-ratio:${CW} / ${CH}; border-radius:10px;"></canvas>
      </div>
      <div style="display:flex; gap:6px; flex-wrap:wrap; justify-content:center; align-items:center;">
        <button class="btn" id="lf-btn-atk" style="padding:6px 11px; font-size:12.5px;">🥊 Kombo</button>
        <button class="btn" id="lf-btn-jmp" style="padding:6px 11px; font-size:12.5px;">🦘 Sprung</button>
        <button class="btn" id="lf-btn-blk" style="padding:6px 11px; font-size:12.5px;">🛡️ Block</button>
        <button class="btn btn-amber" id="lf-btn-spc" style="padding:6px 11px; font-size:12.5px;">🔥 Feuerball (35 MP)</button>
        ${activePokeIds.length > 0 ? `<button class="btn btn-emerald" id="lf-btn-poke" style="padding:6px 11px; font-size:12.5px; font-weight:800;">⚡ Pokémon-Assist [E] (${pokeUses}/2)</button>` : ''}
      </div>
    `;

    const stageEl = shell.stageEl.querySelector('#lf-stage');
    const canvas = shell.stageEl.querySelector('#lf-canvas');
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(CW * dpr);
    canvas.height = Math.round(CH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const elTimer = shell.stageEl.querySelector('#lf-timer');
    let lastLfBadgeKey = '';
    const syncLfBadges = () => {
      const key = `${Math.max(0, Math.round(p1.hp))}:${Math.max(0, Math.round(p2.hp))}:${Math.max(0, Math.ceil(roundTimer))}:${twoPlayer ? 1 : 0}`;
      if (key !== lastLfBadgeKey) {
        lastLfBadgeKey = key;
        shell.setBadges(getBadges());
      }
    };

    readyOverlay = mountReadyOverlay(stageEl, {
      title: isOktoberfest ? 'Wiesn-Keilerei' : isStreet ? 'Hafen-Hinterhof 2.5D' : 'McFit Arena 2.5D',
      badge: twoPlayer ? '2P DUELL' : '1P vs. KI',
      playerColor: '#f59e0b',
      playerLabel: 'DU BIST LINKS (Dein Kämpfer)',
      accentColor: '#fb7185',
      controls: [
        `P1: ${formatKeyLabel(kbInit.p1.up)}${formatKeyLabel(kbInit.p1.left)}${formatKeyLabel(kbInit.p1.down)}${formatKeyLabel(kbInit.p1.right)} bewegen`,
        `Kombo: ${formatKeyLabel(kbInit.p1.attack)} · Sprung: ${formatKeyLabel(kbInit.p1.jump)} · Block: ${formatKeyLabel(kbInit.p1.block)}`,
        `Spezial (35 MP): ${formatKeyLabel(kbInit.p1.special)}`,
      ],
      onStart: () => {
        lastT = performance.now();
      },
    });

    const imgP1 = new Image();
    const imgP2 = new Image();
    if (portraits?.[p1.portraitKey]) imgP1.src = portraits[p1.portraitKey];
    if (portraits?.[p2.portraitKey]) imgP2.src = portraits[p2.portraitKey];

    function spawnParticles(x, y, color, count = 10) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const sp = 70 + Math.random() * 190;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp - 40,
          color,
          life: 0.25 + Math.random() * 0.25,
          r: 2.5 + Math.random() * 3.5,
        });
      }
    }

    function spawnItem() {
      if (items.length >= 2) return;
      const kinds = isOktoberfest
        ? ['chair', 'keg', 'mug', 'milk', 'bat']
        : isStreet
          ? ['chair', 'bat', 'dumbbell', 'mug', 'energy']
          : ['chair', 'dumbbell', 'bat', 'milk', 'energy'];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      items.push({
        kind,
        x: 150 + Math.random() * 500,
        z: FLOOR_TOP + 30 + Math.random() * (FLOOR_BOT - FLOOR_TOP - 60),
        life: 16,
      });
    }

    function tryPickup(f) {
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        if (Math.hypot(f.x - it.x, f.z - it.z) < 48 && f.y < 18) {
          if (it.kind === 'milk' || it.kind === 'mug') {
            f.hp = Math.min(f.maxHp, f.hp + (it.kind === 'mug' ? 38 : 34));
            spawnParticles(f.x, f.z - 28, it.kind === 'mug' ? '#facc15' : '#4ade80', 12);
            sound?.loveFanfare?.();
          } else if (it.kind === 'energy') {
            f.mp = Math.min(f.maxMp, f.mp + 48);
            spawnParticles(f.x, f.z - 28, '#38bdf8', 12);
            sound?.shinySparkle?.();
          } else {
            f.weapon = it.kind;
            f.weaponUses = it.kind === 'keg' ? 4 : 5;
            spawnParticles(f.x, f.z - 28, '#fde047', 10);
            sound?.click?.();
          }
          items.splice(i, 1);
          return true;
        }
      }
      return false;
    }

    function doAttack(f) {
      if (finished || f.state === 'hurt' || f.state === 'ko' || f.state === 'special') return;
      if (f.y <= 5 && tryPickup(f)) return;
      if (f.state === 'attack' && f.stateTimer > 0.08) return;
      f.comboStep = f.comboWindow > 0 ? (f.comboStep % 3) + 1 : 1;
      f.comboWindow = 0.72;
      f.state = 'attack';
      f.stateTimer = f.comboStep === 3 ? 0.34 : 0.22;
      f.hitDealt = false;
      f.vx = f.facing * (f.comboStep === 3 ? 170 : 95);
      sound?.tone?.(260 + f.comboStep * 65, 0.06, 'square', 0.06);
    }

    function doJump(f) {
      if (finished || f.state === 'hurt' || f.state === 'ko' || f.y > 2) return;
      f.vy = 480;
      f.y = 3;
      f.state = 'jump';
      f.stateTimer = 0.5;
      sound?.tone?.(360, 0.08, 'sine', 0.06);
    }

    function doSpecial(f) {
      if (finished || f.state === 'hurt' || f.state === 'ko' || f.mp < 35) return;
      f.mp -= 35;
      f.state = 'special';
      f.stateTimer = 0.32;
      sound?.shot?.();
      projectiles.push({
        owner: f.id,
        x: f.x + f.facing * 36,
        z: f.z,
        y: f.y + 34,
        vx: f.facing * 430,
        color: f.id === 'p1' ? '#f59e0b' : '#ec4899',
        dmg: 26,
        life: 1.8,
      });
      spawnParticles(f.x + f.facing * 32, f.z - f.y - 34, '#fef08a', 14);
    }

    function resolveHit(att, def, dmg, knockX, isHeavy = false) {
      if (def.state === 'ko') return;
      const blocked = def.state === 'block' && def.facing !== att.facing;
      if (blocked) {
        def.hp = Math.max(1, def.hp - Math.round(dmg * 0.2));
        def.vx = knockX * 0.35;
        spawnParticles(def.x - def.facing * 12, def.z - def.y - 36, '#38bdf8', 7);
        sound?.tone?.(580, 0.05, 'triangle', 0.07);
        return;
      }
      def.hp = Math.max(0, def.hp - dmg);
      def.state = 'hurt';
      def.stateTimer = isHeavy ? 0.36 : 0.2;
      def.vx = knockX;
      if (isHeavy && def.y < 10) def.vy = 210;
      att.comboHits++;
      hitStop = isHeavy ? 0.055 : 0.03;
      spawnParticles(def.x, def.z - def.y - 36, isHeavy ? '#fde047' : '#ef4444', isHeavy ? 16 : 9);
      sound?.bump?.();
      if (def.hp <= 0) {
        def.state = 'ko';
        finishMatch(att.id === 'p1');
      }
    }

    function completeOnce(override = null) {
      if (exitDispatched || destroyed) return;
      exitDispatched = true;
      const p = override || finishPayload || {
        won: false,
        p2Won: false,
        winnerName: p2.name,
        summary: 'Little Fighter Arena abgebrochen.',
      };
      cleanup();
      onFinish(p);
    }

    function finishMatch(p1Won) {
      if (finished) return;
      finished = true;
      readyOverlay?.destroy();
      bannerText = p1Won ? `🏆 ${p1.name.toUpperCase()} SIEGT!!` : `💥 ${p2.name.toUpperCase()} SIEGT!!`;
      bannerTimer = 2.0;
      const summary = p1Won ? 'K.O.-Sieg in der Little Fighter 2.5D-Arena!' : 'Niederlage in der Little Fighter 2.5D-Arena!';
      finishPayload = {
        won: p1Won,
        p2Won: twoPlayer && !p1Won,
        winnerName: p1Won ? p1.name : p2.name,
        summary,
      };
      p1Won ? sound?.loveFanfare?.() : sound?.bump?.();
      resultOverlay = showCenteredResultOverlay(stageEl, {
        won: p1Won,
        stampText: p1Won ? 'SIEG!' : 'NIEDERLAGE',
        summaryHtml: `${bannerText}<br><span style="color:#cbd5e1; font-size:13.5px;">${summary}</span>`,
        exitBtnId: 'lf-exit-btn',
        onExit: () => completeOnce(),
      });
    }

    const elKbSub = container.querySelector('#lf-kb-sub');
    const elBtnAtk = container.querySelector('#lf-btn-atk');
    const elBtnJmp = container.querySelector('#lf-btn-jmp');
    const elBtnBlk = container.querySelector('#lf-btn-blk');
    const elBtnSpc = container.querySelector('#lf-btn-spc');
    const elBtnPoke = container.querySelector('#lf-btn-poke');
    const syncPokeBtn = () => {
      if (!elBtnPoke) return;
      if (pokeUses <= 0) {
        elBtnPoke.disabled = true;
        elBtnPoke.textContent = '⚡ Assist leer (0/2)';
        elBtnPoke.className = 'btn';
      } else if (pokeCd > 0) {
        elBtnPoke.disabled = true;
        elBtnPoke.textContent = `⏳ Assist (${Math.ceil(pokeCd)}s · ${pokeUses}/2)`;
        elBtnPoke.className = 'btn';
      } else {
        const nextId = activePokeIds[pokeUseIdx % activePokeIds.length];
        const def = POKEMON_CATALOG[nextId];
        elBtnPoke.disabled = false;
        elBtnPoke.textContent = `${def?.emoji || '⚡'} ${def?.name || 'Pokémon'}-Assist [E] (${pokeUses}/2)`;
        elBtnPoke.className = 'btn btn-emerald';
      }
    };
    const doPokeAssist = () => {
      if (finished || activePokeIds.length === 0 || pokeUses <= 0 || pokeCd > 0 || p1.state === 'ko') return;
      const pokeId = activePokeIds[pokeUseIdx % activePokeIds.length];
      pokeUseIdx++;
      pokeUses--;
      pokeCd = 5.0;
      const def = POKEMON_CATALOG[pokeId] || { name: 'Pokémon', emoji: '⚡', typeColor: '#facc15', atk: 24 };
      const px = Math.max(40, Math.min(CW - 40, p1.x + p1.facing * 44));
      const pz = p1.z + 4;
      pokeFlash = { pokeId, x: px, z: pz, y: p1.y, timer: 1.05, total: 1.05, color: def.typeColor || '#facc15', label: `${def.emoji} ${def.moveName || def.name}!` };
      bannerText = `${def.emoji} ${def.name.toUpperCase()}-ASSIST!`;
      bannerTimer = 0.85;
      sound?.shinySparkle?.() || sound?.shot?.();
      spawnParticles(px, pz - 32, def.typeColor || '#facc15', 18);
      // Fire elemental bolt toward enemy
      projectiles.push({
        owner: 'p1',
        x: px + p1.facing * 20,
        z: p2.z * 0.3 + p1.z * 0.7,
        y: 34,
        vx: p1.facing * 500,
        color: def.typeColor || '#facc15',
        dmg: 22,
        life: 1.9,
      });
      // Immediate close shockwave damaging & knocking back nearby enemy
      if (Math.hypot(p2.x - p1.x, p2.z - p1.z) < 150) {
        resolveHit(p1, p2, 16, p1.facing * 240, true);
      }
      syncPokeBtn();
    };
    const syncLfLabels = () => {
      const kb = getGameBindings('little_fighter');
      if (elKbSub) {
        elKbSub.textContent = `P1: ${formatKeyLabel(kb.p1.up)}${formatKeyLabel(kb.p1.left)}${formatKeyLabel(kb.p1.down)}${formatKeyLabel(kb.p1.right)} + ${formatKeyLabel(kb.p1.attack)}/${formatKeyLabel(kb.p1.jump)}/${formatKeyLabel(kb.p1.block)}/${formatKeyLabel(kb.p1.special)} · P2: ${formatKeyLabel(kb.p2.up)}${formatKeyLabel(kb.p2.left)}${formatKeyLabel(kb.p2.down)}${formatKeyLabel(kb.p2.right)} + ${formatKeyLabel(kb.p2.attack)}/${formatKeyLabel(kb.p2.jump)}/${formatKeyLabel(kb.p2.block)}/${formatKeyLabel(kb.p2.special)}`;
      }
      if (elBtnAtk) elBtnAtk.textContent = `🥊 Kombo [${formatKeyLabel(kb.p1.attack)}]`;
      if (elBtnJmp) elBtnJmp.textContent = `🦘 Sprung [${formatKeyLabel(kb.p1.jump)}]`;
      if (elBtnBlk) elBtnBlk.textContent = `🛡️ Block [${formatKeyLabel(kb.p1.block)}]`;
      if (elBtnSpc) elBtnSpc.textContent = `🔥 Spezial [${formatKeyLabel(kb.p1.special)}]`;
      syncPokeBtn();
    };
    syncLfLabels();

    const onKeyDown = (e) => {
      if (isRebindingOpen()) return;
      const k = normalizeKey(e);
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (finished) {
        if (k === 'enter' || k === ' ' || k === 'escape') {
          e.preventDefault();
          e.stopPropagation();
          completeOnce();
        }
        return;
      }
      if (k === 'escape' && !hasHostAbort) {
        e.preventDefault();
        e.stopPropagation();
        completeOnce();
        return;
      }
      if (readyOverlay?.isWaiting()) return;
      if (e.code === 'F2') {
        e.preventDefault();
        elMode?.click();
        return;
      }
      if (e.repeat) return;
      keys.add(k);
      const kb = getGameBindings('little_fighter');
      if (
        k === 'e' &&
        activePokeIds.length > 0 &&
        k !== kb.p1.attack &&
        k !== kb.p1.jump &&
        k !== kb.p1.block &&
        k !== kb.p1.special &&
        (!twoPlayer || (k !== kb.p2.attack && k !== kb.p2.jump && k !== kb.p2.block && k !== kb.p2.special))
      ) {
        doPokeAssist();
        return;
      }
      if (k === kb.p1.attack) doAttack(p1);
      else if (k === kb.p1.jump) doJump(p1);
      else if (k === kb.p1.special) doSpecial(p1);
      else if (twoPlayer) {
        // Allow Q+A chord as bonus P2 special trigger!
        if ((k === kb.p2.attack && keys.has(kb.p2.jump)) || (k === kb.p2.jump && keys.has(kb.p2.attack))) {
          doSpecial(p2);
        } else if (k === kb.p2.attack) doAttack(p2);
        else if (k === kb.p2.jump) doJump(p2);
        else if (k === kb.p2.special) doSpecial(p2);
      }
    };
    const onKeyUp = (e) => keys.delete(normalizeKey(e));
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    keysBtn.addEventListener('click', () => {
      keys.clear();
      openKeybindingsModal('little_fighter', syncLfLabels);
    });
    elMode.addEventListener('click', () => {
      twoPlayer = !twoPlayer;
      p2.isAi = !twoPlayer;
      p2.name = twoPlayer ? (options?.p2Name || 'Mausi (Anni)') : aiEnemyName;
      elMode.textContent = `👥 ${twoPlayer ? '2P Duell' : '1P vs KI'}`;
      syncLfBadges();
    });
    elBtnAtk?.addEventListener('click', () => doAttack(p1));
    elBtnJmp?.addEventListener('click', () => doJump(p1));
    elBtnBlk?.addEventListener('pointerdown', () => keys.add(getGameBindings('little_fighter').p1.block));
    elBtnBlk?.addEventListener('pointerup', () => keys.delete(getGameBindings('little_fighter').p1.block));
    elBtnBlk?.addEventListener('pointerleave', () => keys.delete(getGameBindings('little_fighter').p1.block));
    elBtnSpc?.addEventListener('click', () => doSpecial(p1));
    elBtnPoke?.addEventListener('click', () => doPokeAssist());

    function updateFighter(f, dt, mx, mz, wantBlock) {
      f.mp = Math.min(f.maxMp, f.mp + 8.5 * dt);
      if (f.comboWindow > 0) f.comboWindow -= dt;
      else f.comboHits = 0;

      if (f.y > 0 || f.vy > 0) {
        f.y += f.vy * dt;
        f.vy -= GRAVITY * dt;
        if (f.y <= 0) {
          f.y = 0;
          f.vy = 0;
          if (f.state === 'jump') f.state = 'idle';
        }
      }

      if (f.state === 'attack' || f.state === 'hurt' || f.state === 'special') {
        f.stateTimer -= dt;
        f.x += f.vx * dt;
        f.vx *= Math.pow(0.08, dt);
        if (f.stateTimer <= 0 && f.state !== 'ko') {
          f.state = f.y > 0 ? 'jump' : 'idle';
        }
      } else if (f.state !== 'ko') {
        if (wantBlock && f.y <= 2) {
          f.state = 'block';
        } else if (mx !== 0 || mz !== 0) {
          const spX = 225;
          const spZ = 140;
          f.x += mx * spX * dt;
          f.z += mz * spZ * dt;
          if (mx !== 0) f.facing = mx > 0 ? 1 : -1;
          f.walkPhase += dt * 11;
          if (f.y <= 2) f.state = 'walk';
        } else if (f.y <= 2) {
          f.state = 'idle';
        }
      }
      f.x = Math.max(46, Math.min(CW - 46, f.x));
      f.z = Math.max(FLOOR_TOP, Math.min(FLOOR_BOT, f.z));
    }

    function updateAi(ai, foe, dt) {
      if (finished || ai.state === 'ko' || ai.state === 'hurt') return { mx: 0, mz: 0, blk: false };
      ai.aiCd -= dt;
      const dx = foe.x - ai.x;
      const dz = foe.z - ai.z;
      ai.facing = dx >= 0 ? 1 : -1;
      let mx = Math.abs(dx) > 64 ? Math.sign(dx) * 0.78 : 0;
      let mz = Math.abs(dz) > 22 ? Math.sign(dz) * 0.75 : 0;
      let blk = false;
      if (ai.aiCd <= 0) {
        if (Math.abs(dz) < 28 && Math.abs(dx) > 190 && ai.mp >= 40 && Math.random() < 0.42) {
          doSpecial(ai);
          ai.aiCd = 1.2;
        } else if (Math.abs(dz) < 34 && Math.abs(dx) < 86) {
          if (foe.state === 'attack' && Math.random() < 0.35) {
            blk = true;
            ai.aiCd = 0.45;
          } else {
            doAttack(ai);
            ai.aiCd = 0.42 + Math.random() * 0.25;
          }
        } else {
          ai.aiCd = 0.2;
        }
      }
      return { mx, mz, blk };
    }

    function checkMelee(att, def) {
      if (att.state !== 'attack' || att.hitDealt || att.stateTimer > 0.16) return;
      const reach = att.weapon ? 96 : att.comboStep === 3 ? 78 : 66;
      const dx = (def.x - att.x) * att.facing;
      const dz = Math.abs(def.z - att.z);
      const dy = Math.abs(def.y - att.y);
      if (dx > -12 && dx < reach && dz < 36 && dy < 48) {
        att.hitDealt = true;
        const base =
          att.weapon === 'keg'
            ? 27
            : att.weapon === 'chair'
              ? 24
              : att.weapon === 'dumbbell'
                ? 23
                : att.weapon === 'bat'
                  ? 20
                  : att.comboStep === 3
                    ? 19
                    : 11;
        resolveHit(att, def, base, att.facing * (att.comboStep === 3 || att.weapon === 'keg' ? 280 : 120), att.comboStep === 3 || !!att.weapon);
        if (att.weapon) {
          att.weaponUses--;
          if (att.weaponUses <= 0) att.weapon = null;
        }
      }
    }

    function drawDetailedItem(kind, x, y, scale = 1, rot = 0) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(scale, scale);
      ctx.strokeStyle = '#090d16';
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      if (kind === 'chair') {
        // Holzstuhl (Wooden Chair): 4 angled legs, contoured oak seat with woodgrain highlight, curved slatted wooden backrest
        // Back legs extending up into backrest posts
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#090d16';
        ctx.beginPath();
        ctx.moveTo(-11, -26); ctx.lineTo(-14, 17);
        ctx.moveTo(11, -26); ctx.lineTo(14, 17);
        ctx.stroke();
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = '#92400e';
        ctx.stroke();
        // Front angled legs + stretcher rung
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#090d16';
        ctx.beginPath();
        ctx.moveTo(-12, 2); ctx.lineTo(-16, 18);
        ctx.moveTo(12, 2); ctx.lineTo(16, 18);
        ctx.moveTo(-12, 11); ctx.lineTo(12, 11);
        ctx.stroke();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#b45309';
        ctx.stroke();
        // Backrest vertical wooden slats
        for (const sx of [-6, 0, 6]) {
          ctx.fillStyle = '#d97706';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.roundRect(sx - 2, -21, 4, 19, 1);
          ctx.fill(); ctx.stroke();
        }
        // Curved slatted wooden backrest top rail
        ctx.fillStyle = '#c2691e';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-15, -24);
        ctx.quadraticCurveTo(0, -30, 15, -24);
        ctx.lineTo(14, -17);
        ctx.quadraticCurveTo(0, -22, -14, -17);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        // Specular highlight on backrest rail
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-10, -23.5);
        ctx.quadraticCurveTo(0, -27.5, 10, -23.5);
        ctx.stroke();
        // Contoured oak seat with side thickness
        ctx.fillStyle = '#78350f';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2.3;
        ctx.beginPath();
        ctx.roundRect(-16, 0, 32, 7, 3);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#d97706';
        ctx.beginPath();
        ctx.moveTo(-15, 0); ctx.lineTo(15, 0); ctx.lineTo(17, 4); ctx.lineTo(-17, 4);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        // Woodgrain highlights
        ctx.strokeStyle = '#fcd34d';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-11, 1.8); ctx.quadraticCurveTo(-2, 0.8, 7, 2);
        ctx.moveTo(-6, 3.2); ctx.lineTo(11, 3.1);
        ctx.stroke();
      } else if (kind === 'keg') {
        // Wiesn-Bierfass (Oak Beer Keg): rounded barrel staves, twin brass hoops with rivets, wooden tap spigot, shine
        ctx.fillStyle = '#92400e';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-13, -15);
        ctx.quadraticCurveTo(-19, 0, -13, 15);
        ctx.lineTo(13, 15);
        ctx.quadraticCurveTo(19, 0, 13, -15);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        // Curved oak stave seams & wood shading
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.ellipse(-4, 0, 6.5, 14.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.moveTo(5, -14.5); ctx.quadraticCurveTo(16, 0, 5, 14.5); ctx.lineTo(13, 14.5); ctx.quadraticCurveTo(18.5, 0, 13, -14.5); ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 1.5;
        for (const ox of [-9, -3, 3, 9]) {
          ctx.beginPath();
          ctx.moveTo(ox * 0.82, -14.5);
          ctx.quadraticCurveTo(ox * 1.18, 0, ox * 0.82, 14.5);
          ctx.stroke();
        }
        // Top rim oval
        ctx.fillStyle = '#d97706';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, -14, 13, 4.5, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        // Twin brass hoops with rivets
        for (const hy of [-8, 7]) {
          const hw = hy < 0 ? 15.8 : 15.8;
          ctx.fillStyle = '#eab308';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(-hw, hy - 2.6, hw * 2, 5.2, 2);
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(-hw + 3, hy - 1.6, 12, 1.8);
          ctx.fillStyle = '#090d16';
          for (const rx of [-11, -3, 5, 11]) {
            ctx.beginPath(); ctx.arc(rx, hy, 1.1, 0, Math.PI * 2); ctx.fill();
          }
        }
        // Wooden tap spigot sticking out right side
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(12, -2.5, 9, 5, 2);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.roundRect(17, -7, 3.5, 6, 1.2);
        ctx.fill(); ctx.stroke();
        // Specular vertical shine
        ctx.strokeStyle = 'rgba(254,243,199,0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-7, -10);
        ctx.quadraticCurveTo(-10, 0, -7, 10);
        ctx.stroke();
      } else if (kind === 'dumbbell') {
        // McFit-Kurzhantel / Gewichtsscheibe: knurled chrome bar, beveled cast-iron discs with subtle 20 highlight
        // Chrome grip bar
        ctx.fillStyle = '#cbd5e1';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(-16, -3.5, 32, 7, 2);
        ctx.fill(); ctx.stroke();
        // Knurled grip hatching
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1.1;
        for (let kx = -8; kx <= 8; kx += 3) {
          ctx.beginPath();
          ctx.moveTo(kx, -2.5); ctx.lineTo(kx + 2, 2.5);
          ctx.stroke();
        }
        // Twin beveled cast-iron weight plates per side
        const drawPlate = (px, pw, ph) => {
          ctx.fillStyle = '#1e293b';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.roundRect(px, -ph / 2, pw, ph, 3.5);
          ctx.fill(); ctx.stroke();
          // Beveled rim sheen
          ctx.fillStyle = '#475569';
          ctx.fillRect(px + 1.5, -ph / 2 + 2, 2.2, ph - 4);
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(px + 1.5, -ph / 2 + 3, 1.5, ph * 0.35);
        };
        drawPlate(-21, 6.5, 22);
        drawPlate(-14.5, 6.5, 28);
        drawPlate(8, 6.5, 28);
        drawPlate(14.5, 6.5, 22);
        // Subtle gold "20" highlight on center sleeve/inner face
        ctx.fillStyle = '#facc15';
        ctx.font = '900 7.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('20', 0, -9);
        // End hex bolts
        ctx.fillStyle = '#e2e8f0';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.roundRect(-24, -3.5, 3, 7, 1); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.roundRect(21, -3.5, 3, 7, 1); ctx.fill(); ctx.stroke();
      } else if (kind === 'mug') {
        // Bierkrug / Heiltrank: sculpted glass mug with handle, golden liquid, frothy foam head
        // Sturdy glass handle
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.roundRect(8, -6, 10, 16, 4);
        ctx.stroke();
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 3;
        ctx.stroke();
        // Faceted glass body
        ctx.fillStyle = '#f0f9ff';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.roundRect(-11, -11, 22, 26, 4);
        ctx.fill(); ctx.stroke();
        // Golden amber liquid inside
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.roundRect(-8.5, -5, 17, 17.5, 2);
        ctx.fill();
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(-7, -4, 6, 15);
        // Dimple glass facets & bubbles
        ctx.fillStyle = '#fef3c7';
        for (const [bx, by, br] of [[-4, 5, 1.4], [2, 8, 1.2], [4, 2, 1.3], [-1, 0, 1.1]]) {
          ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
        }
        // Thick frothy foam head spilling over rim
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(-6, -11, 6, 0, Math.PI * 2);
        ctx.arc(0, -13, 7, 0, Math.PI * 2);
        ctx.arc(6, -11, 5.5, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.roundRect(-10, -11, 20, 7, 3);
        ctx.fill();
        // Foam drip
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(-7, -7, 4, 8, 2);
        ctx.fill(); ctx.stroke();
      } else if (kind === 'bat') {
        // Tapered wooden baseball bat with ash grain, taped grip, and red pommel cap
        ctx.fillStyle = '#d97706';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-21, -2.5);
        ctx.lineTo(15, -7);
        ctx.quadraticCurveTo(25, 0, 15, 7);
        ctx.lineTo(-21, 2.5);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        // Wood highlight & grain
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.moveTo(-7, -1.6); ctx.lineTo(14, -4.4); ctx.lineTo(14, -1.8); ctx.lineTo(-7, 0.5);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-2, 2); ctx.quadraticCurveTo(7, 3.8, 16, 2.5);
        ctx.stroke();
        // Taped diamond grip
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(-21, -3, 12, 6, 1.5); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1.1;
        for (let gx = -19; gx <= -11; gx += 3) {
          ctx.beginPath(); ctx.moveTo(gx, -2.5); ctx.lineTo(gx + 2.5, 2.5); ctx.stroke();
        }
        // Red end knob
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(-22, 0, 3.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (kind === 'milk') {
        // Upgraded 3D gabled retro milk carton
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.roundRect(-10, -8, 20, 23, 2.5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(3, -7, 6.5, 21);
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath(); ctx.moveTo(-10, -8); ctx.lineTo(0, -18); ctx.lineTo(10, -8); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#0284c7';
        ctx.beginPath(); ctx.arc(-4.5, -14, 2.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-9, 1, 18, 9);
        ctx.fillStyle = '#ef4444';
        ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('❤', -1, -0.5);
      } else {
        // Upgraded beveled neon energy drink can
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.roundRect(-9.5, -13.5, 19, 27, 4.5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(-7.5, -8, 15, 16);
        ctx.fillStyle = '#86efac';
        ctx.fillRect(-6.5, -8, 4, 16);
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath(); ctx.roundRect(-8.5, -13.5, 17, 4.5, 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(2, -6); ctx.lineTo(-4, 1); ctx.lineTo(0, 1); ctx.lineTo(-2, 7); ctx.lineTo(4, 0); ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }

    function drawFighter(f) {
      ctx.save();
      const shScale = Math.max(0.55, 1 - f.y / 220);
      ctx.fillStyle = 'rgba(0,0,0,0.48)';
      ctx.beginPath();
      ctx.ellipse(f.x, f.z + 5, 26 * shScale, 10 * shScale, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(f.x, f.z - f.y);
      ctx.scale(f.facing, 1);

      const stride = f.state === 'walk' ? Math.sin(f.walkPhase) * 10 : 0;
      const lean = f.state === 'attack' ? 0.2 : f.state === 'hurt' ? -0.25 : f.state === 'special' ? 0.16 : 0;
      ctx.rotate(lean);

      const ink = '#090d16';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3;

      // Legs + Pop-Art sneakers
      const drawLeg = (lx, swing) => {
        ctx.fillStyle = '#1e293b';
        ctx.beginPath(); ctx.roundRect(lx + swing, -25, 11, 22, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath(); ctx.roundRect(lx + swing - 2, -6, 16, 8, 3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = f.color;
        ctx.fillRect(lx + swing + 2, -2, 10, 3);
      };
      drawLeg(-12, stride * 0.65);
      drawLeg(2, -stride * 0.65);

      // Back arm
      ctx.fillStyle = f.state === 'hurt' ? '#fca5a5' : '#eab676';
      ctx.beginPath(); ctx.roundRect(-16, -48, 10, 18, 4); ctx.fill(); ctx.stroke();

      // Muscular torso + shading
      ctx.fillStyle = f.state === 'hurt' ? '#ef4444' : f.shirt;
      ctx.beginPath(); ctx.roundRect(-15, -58, 30, 36, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(-10, -54, 10, 26);

      // Championship belt / sash
      ctx.fillStyle = f.color;
      ctx.fillRect(-15, -31, 30, 7);
      ctx.strokeRect(-15, -31, 30, 7);
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.roundRect(-5, -32, 10, 9, 2); ctx.fill(); ctx.stroke();

      // Head + expressive face
      ctx.fillStyle = '#f5cba7';
      ctx.beginPath(); ctx.arc(0, -70, 14.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Hair / cap
      ctx.fillStyle = f.id === 'p1' ? '#291d16' : '#c2410c';
      ctx.beginPath(); ctx.arc(0, -74, 14.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill(); ctx.stroke();
      // Headband
      ctx.fillStyle = f.color;
      ctx.fillRect(-14.5, -77, 29, 5);
      ctx.strokeRect(-14.5, -77, 29, 5);
      // Eyes & mouth/mustache
      ctx.fillStyle = ink;
      ctx.beginPath(); ctx.arc(5, -70, 2.2, 0, Math.PI * 2); ctx.fill();
      if (f.id === 'p1') {
        ctx.fillStyle = '#291d16';
        ctx.beginPath(); ctx.roundRect(1, -65, 11, 4, 2); ctx.fill(); // iconic mustache
      } else {
        ctx.strokeStyle = '#be185d'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(5, -65, 4, 0.2, Math.PI * 0.85); ctx.stroke();
      }

      // Front arm + glove / fist
      const punchExt = f.state === 'attack' || f.state === 'special' ? 30 : f.state === 'block' ? 12 : 14;
      const armY = f.state === 'block' ? -52 : -44;
      ctx.fillStyle = '#f5cba7';
      ctx.strokeStyle = ink; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.roundRect(2, armY - 5, punchExt, 10, 5); ctx.fill(); ctx.stroke();
      // Boxing wrap / fist
      ctx.fillStyle = f.color;
      ctx.beginPath(); ctx.arc(punchExt + 4, armY, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      if (f.state === 'block') {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 4.5;
        ctx.beginPath(); ctx.arc(18, -46, 24, -Math.PI * 0.42, Math.PI * 0.42); ctx.stroke();
      }
      if (f.weapon === 'chair') {
        drawDetailedItem('chair', punchExt + 8, armY - 10, 0.95, f.state === 'attack' ? 0.55 : -0.18);
      } else if (f.weapon === 'bat') {
        drawDetailedItem('bat', punchExt + 10, armY - 4, 0.95, f.state === 'attack' ? 0.35 : -0.45);
      } else if (f.weapon === 'keg') {
        drawDetailedItem('keg', punchExt + 10, armY - 10, 0.9, f.state === 'attack' ? 0.5 : -0.12);
      } else if (f.weapon === 'dumbbell') {
        drawDetailedItem('dumbbell', punchExt + 8, armY - 2, 0.92, f.state === 'attack' ? 0.42 : -0.2);
      }

      ctx.restore();

      // Combo popup
      if (f.comboHits >= 2) {
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 3;
        ctx.font = '900 16px Bangers, Impact, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText(`${f.comboHits} HITS!`, f.x, f.z - f.y - 96);
        ctx.fillText(`${f.comboHits} HITS!`, f.x, f.z - f.y - 96);
      }
    }

    function drawHudBar(f, x, alignRight) {
      const bw = 270;
      ctx.save();
      ctx.fillStyle = 'rgba(9,13,22,0.88)';
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(x, 12, bw + 60, 56, 9);
      ctx.fill();
      ctx.stroke();

      const img = f.id === 'p1' ? imgP1 : imgP2;
      const px = alignRight ? x + bw + 8 : x + 6;
      if (img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, px, 18, 44, 44);
      } else {
        ctx.fillStyle = f.color;
        ctx.fillRect(px, 18, 44, 44);
      }
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.strokeRect(px, 18, 44, 44);

      const bx = alignRight ? x + 10 : x + 56;
      const barW = bw - 6;
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 12px "Space Grotesk", sans-serif';
      ctx.textAlign = alignRight ? 'right' : 'left';
      ctx.fillText(f.name, alignRight ? bx + barW : bx, 27);

      // HP bar
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(bx, 32, barW, 13);
      ctx.fillStyle = f.hp > f.maxHp * 0.35 ? '#22c55e' : '#ef4444';
      const hpW = Math.max(0, (f.hp / f.maxHp) * barW);
      ctx.fillRect(alignRight ? bx + barW - hpW : bx, 32, hpW, 13);
      // MP bar (classic LF2 blue!)
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(bx, 48, barW, 10);
      ctx.fillStyle = '#38bdf8';
      const mpW = Math.max(0, (f.mp / f.maxMp) * barW);
      ctx.fillRect(alignRight ? bx + barW - mpW : bx, 48, mpW, 10);
      ctx.restore();
    }

    function loop(now) {
      if (destroyed) return;
      const rawDt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;

      if (hitStop > 0) {
        hitStop -= rawDt;
      } else {
        const dt = rawDt;
        if (!finished && !readyOverlay?.isWaiting()) {
          roundTimer -= dt;
          if (roundTimer <= 0) {
            roundTimer = 0;
            finishMatch(p1.hp >= p2.hp);
          }
          if (elTimer) elTimer.textContent = `⏱️ ${Math.ceil(roundTimer)}s`;
          syncLfBadges();
          itemTimer -= dt;
          if (itemTimer <= 0) {
            itemTimer = 6.5;
            spawnItem();
          }

          const kb = getGameBindings('little_fighter');
          const p1x = (keys.has(kb.p1.right) ? 1 : 0) - (keys.has(kb.p1.left) ? 1 : 0);
          const p1z = (keys.has(kb.p1.down) ? 1 : 0) - (keys.has(kb.p1.up) ? 1 : 0);
          const p1b = keys.has(kb.p1.block);
          updateFighter(p1, dt, p1x, p1z, p1b);

          if (twoPlayer) {
            const p2x = (keys.has(kb.p2.right) ? 1 : 0) - (keys.has(kb.p2.left) ? 1 : 0);
            const p2z = (keys.has(kb.p2.down) ? 1 : 0) - (keys.has(kb.p2.up) ? 1 : 0);
            updateFighter(p2, dt, p2x, p2z, keys.has(kb.p2.block));
          } else {
            const ai = updateAi(p2, p1, dt);
            updateFighter(p2, dt, ai.mx, ai.mz, ai.blk);
          }
          checkMelee(p1, p2);
          checkMelee(p2, p1);
        }

        // Projectiles
        for (const pr of projectiles) {
          pr.x += pr.vx * dt;
          pr.life -= dt;
          const tgt = pr.owner === 'p1' ? p2 : p1;
          const att = pr.owner === 'p1' ? p1 : p2;
          if (Math.abs(pr.x - tgt.x) < 28 && Math.abs(pr.z - tgt.z) < 34 && Math.abs(pr.y - (tgt.y + 34)) < 38) {
            resolveHit(att, tgt, pr.dmg, Math.sign(pr.vx) * 260, true);
            pr.life = 0;
          }
        }
        projectiles = projectiles.filter((p) => p.life > 0 && p.x > -40 && p.x < CW + 40);

        // Items
        items.forEach((it) => (it.life -= dt));
        items = items.filter((it) => it.life > 0);

        // Particles
        particles.forEach((pt) => {
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.vy += 420 * dt;
          pt.life -= dt;
        });
        particles = particles.filter((pt) => pt.life > 0);
        if (bannerTimer > 0) bannerTimer -= dt;
        if (pokeCd > 0) {
          const prevSec = Math.ceil(pokeCd);
          pokeCd = Math.max(0, pokeCd - dt);
          if (Math.ceil(pokeCd) !== prevSec) syncPokeBtn();
        }
        if (pokeFlash) {
          pokeFlash.timer -= dt;
          if (pokeFlash.timer <= 0) pokeFlash = null;
        }
      }

      // ===== RENDER =====
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (arenaTheme === 'oktoberfest') {
        // ===== OKTOBERFEST FESTZELT BACKDROP =====
        const bg = ctx.createLinearGradient(0, 0, 0, FLOOR_TOP);
        bg.addColorStop(0, '#2c1808');
        bg.addColorStop(0.55, '#4a2910');
        bg.addColorStop(1, '#3b1f0b');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, CW, FLOOR_TOP);

        // Warm timber ceiling beams & rafters
        ctx.fillStyle = '#5c3317';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2.5;
        ctx.fillRect(0, 0, CW, 24);
        ctx.strokeRect(-2, -2, CW + 4, 26);
        for (const bx of [85, 240, 400, 560, 715]) {
          ctx.fillStyle = '#4a250e';
          ctx.fillRect(bx - 12, 22, 24, FLOOR_TOP - 22);
          ctx.strokeRect(bx - 12, 22, 24, FLOOR_TOP - 22);
          // Timber highlight strip
          ctx.fillStyle = '#783f1a';
          ctx.fillRect(bx - 7, 24, 5, FLOOR_TOP - 26);
          // Diagonal timber braces
          ctx.beginPath();
          ctx.moveTo(bx - 12, 54); ctx.lineTo(bx - 42, 24); ctx.lineTo(bx - 28, 24); ctx.lineTo(bx - 12, 40);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(bx + 12, 54); ctx.lineTo(bx + 42, 24); ctx.lineTo(bx + 28, 24); ctx.lineTo(bx + 12, 40);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        }

        // Blue-white Bavarian lozenge/diamond ceiling ribbons & bunting
        const ribbonY = 24;
        for (let rx = 0; rx < CW; rx += 32) {
          ctx.fillStyle = Math.floor(rx / 32) % 2 === 0 ? '#0284c7' : '#f8fafc';
          ctx.beginPath();
          ctx.moveTo(rx, ribbonY);
          ctx.lineTo(rx + 16, ribbonY + 26 + Math.sin(now / 520 + rx * 0.03) * 2.5);
          ctx.lineTo(rx + 32, ribbonY);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#090d16'; ctx.lineWidth = 1.6; ctx.stroke();
        }

        // Stage spotlight cones cutting down across tent backdrop
        for (const sx of [165, 400, 635]) {
          const beam = ctx.createLinearGradient(sx, 26, sx, FLOOR_TOP + 40);
          beam.addColorStop(0, 'rgba(254,240,138,0.24)');
          beam.addColorStop(1, 'rgba(254,240,138,0)');
          ctx.fillStyle = beam;
          ctx.beginPath();
          ctx.moveTo(sx - 18, 24); ctx.lineTo(sx - 135, FLOOR_TOP + 40); ctx.lineTo(sx + 135, FLOOR_TOP + 40); ctx.lineTo(sx + 18, 24);
          ctx.closePath(); ctx.fill();
        }

        // Draped warm festival string bulbs
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2;
        for (const seg of [[0, 260], [260, 540], [540, CW]]) {
          const [x0, x1] = seg;
          ctx.beginPath();
          ctx.moveTo(x0, 38);
          ctx.quadraticCurveTo((x0 + x1) / 2, 78, x1, 38);
          ctx.stroke();
          for (let i = 1; i <= 5; i++) {
            const t = i / 6;
            const lx = x0 + (x1 - x0) * t;
            const ly = (1 - t) * (1 - t) * 38 + 2 * (1 - t) * t * 78 + t * t * 38;
            const glow = 0.72 + Math.sin(now / 320 + lx * 0.08) * 0.25;
            ctx.fillStyle = `rgba(253,224,71,${glow * 0.35})`;
            ctx.beginPath(); ctx.arc(lx, ly + 4, 11, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#fef08a';
            ctx.strokeStyle = '#090d16'; ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.arc(lx, ly + 4, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          }
        }

        // Wooden Festzelt banner sign
        ctx.save();
        const mqX = CW / 2 - 142, mqY = 74, mqW = 284, mqH = 42;
        ctx.fillStyle = '#090d16';
        ctx.beginPath(); ctx.roundRect(mqX + 3, mqY + 3, mqW, mqH, 8); ctx.fill();
        ctx.fillStyle = '#0284c7';
        ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(mqX, mqY, mqW, mqH, 8); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.font = '900 21px Bangers, Impact, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('★ WIESN-FESTZELT · 2.5D ★', CW / 2, mqY + mqH / 2 + 1);
        ctx.restore();

        // Background wooden beer benches & Biergarten tables with cheering guests
        ctx.fillStyle = '#2d180a';
        ctx.fillRect(0, FLOOR_TOP - 88, CW, 88);
        for (let tx = 20; tx < CW; tx += 156) {
          // Guest silhouettes behind table
          for (let gx = tx + 16; gx < tx + 124; gx += 30) {
            const bob = Math.sin(now / 260 + gx * 0.25) * 2.5;
            ctx.fillStyle = gx % 60 < 30 ? '#1e3a8a' : '#7f1d1d';
            ctx.beginPath(); ctx.roundRect(gx - 9, FLOOR_TOP - 60 + bob, 18, 28, 4); ctx.fill();
            ctx.fillStyle = '#f5cba7';
            ctx.beginPath(); ctx.arc(gx, FLOOR_TOP - 68 + bob, 8, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#090d16'; ctx.lineWidth = 1.6; ctx.stroke();
          }
          // Wooden beer table
          ctx.fillStyle = '#d97706'; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.roundRect(tx, FLOOR_TOP - 38, 128, 10, 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#92400e';
          ctx.fillRect(tx + 12, FLOOR_TOP - 28, 10, 26);
          ctx.fillRect(tx + 106, FLOOR_TOP - 28, 10, 26);
          // Front beer bench
          ctx.fillStyle = '#b45309';
          ctx.beginPath(); ctx.roundRect(tx - 6, FLOOR_TOP - 18, 140, 8, 2); ctx.fill(); ctx.stroke();
          // Tiny table mugs
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(tx + 34, FLOOR_TOP - 46, 6, 8);
          ctx.fillRect(tx + 82, FLOOR_TOP - 46, 6, 8);
        }

        // Planked Festzelt timber floor
        const fl = ctx.createLinearGradient(0, FLOOR_TOP, 0, CH);
        fl.addColorStop(0, '#a16207');
        fl.addColorStop(0.55, '#78350f');
        fl.addColorStop(1, '#451a03');
        ctx.fillStyle = fl;
        ctx.fillRect(0, FLOOR_TOP, CW, CH - FLOOR_TOP);
        ctx.strokeStyle = 'rgba(9,13,22,0.28)';
        ctx.lineWidth = 2;
        for (let z = FLOOR_TOP + 26; z < CH; z += 30) {
          ctx.beginPath(); ctx.moveTo(0, z); ctx.lineTo(CW, z); ctx.stroke();
          for (let px = (z % 60) * 1.4; px < CW; px += 110) {
            ctx.beginPath(); ctx.moveTo(px, z); ctx.lineTo(px - 10, z + 30); ctx.stroke();
          }
        }
        // Brass apron edge trim
        ctx.fillStyle = '#090d16'; ctx.fillRect(0, FLOOR_TOP, CW, 6);
        ctx.fillStyle = '#eab308'; ctx.fillRect(0, FLOOR_TOP + 6, CW, 4);
        // Bavarian diamond floor emblem
        ctx.save();
        ctx.strokeStyle = 'rgba(254,240,138,0.34)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(CW / 2, (FLOOR_TOP + FLOOR_BOT) / 2, 118, 42, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(2,132,199,0.22)'; ctx.fill();
        ctx.fillStyle = 'rgba(254,240,138,0.32)';
        ctx.font = '900 26px Bangers, Impact, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('WIESN · FIGHT', CW / 2, (FLOOR_TOP + FLOOR_BOT) / 2 + 1);
        ctx.restore();
        // Foreground trim
        ctx.fillStyle = '#0284c7'; ctx.fillRect(0, FLOOR_BOT + 12, CW, 6);
        ctx.fillStyle = '#090d16'; ctx.fillRect(0, FLOOR_BOT + 18, CW, CH - FLOOR_BOT - 18);
      } else if (arenaTheme === 'street') {
        // ===== HAFEN / HINTERHOF / STREET BACKDROP =====
        const bg = ctx.createLinearGradient(0, 0, 0, FLOOR_TOP);
        bg.addColorStop(0, '#0b1021');
        bg.addColorStop(0.55, '#1e3a5f');
        bg.addColorStop(1, '#c2410c');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, CW, FLOOR_TOP);

        // Harbor crane silhouette in background
        ctx.save();
        ctx.strokeStyle = '#090d16';
        ctx.fillStyle = '#0f172a';
        ctx.lineWidth = 3;
        // Crane tower
        ctx.fillRect(495, 52, 22, 168);
        ctx.fillRect(535, 52, 14, 168);
        // Boom arm
        ctx.beginPath();
        ctx.moveTo(270, 56); ctx.lineTo(665, 34); ctx.lineTo(665, 48); ctx.lineTo(270, 70);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2;
        for (let cx = 290; cx < 650; cx += 28) {
          ctx.beginPath(); ctx.moveTo(cx, 66); ctx.lineTo(cx + 14, 42); ctx.lineTo(cx + 28, 62); ctx.stroke();
        }
        // Hanging hoist cable
        ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(335, 65); ctx.lineTo(335, 138); ctx.stroke();
        ctx.fillStyle = '#ea580c';
        ctx.fillRect(318, 136, 34, 22);
        ctx.strokeRect(318, 136, 34, 22);
        ctx.restore();

        // Brick masonry walls left & right wings
        const drawBrickWall = (wx, ww, wy, wh) => {
          ctx.fillStyle = '#7c2d12';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 2.6;
          ctx.fillRect(wx, wy, ww, wh);
          ctx.strokeRect(wx, wy, ww, wh);
          ctx.strokeStyle = 'rgba(15,23,42,0.55)';
          ctx.lineWidth = 1.4;
          for (let by = wy + 12; by < wy + wh; by += 14) {
            ctx.beginPath(); ctx.moveTo(wx, by); ctx.lineTo(wx + ww, by); ctx.stroke();
            const off = Math.floor((by - wy) / 14) % 2 === 0 ? 0 : 14;
            for (let bx = wx + off; bx < wx + ww; bx += 28) {
              ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, Math.min(wy + wh, by + 14)); ctx.stroke();
            }
          }
          // Coping cap
          ctx.fillStyle = '#475569';
          ctx.fillRect(wx - 2, wy - 6, ww + 4, 8);
          ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2;
          ctx.strokeRect(wx - 2, wy - 6, ww + 4, 8);
        };
        drawBrickWall(0, 210, 74, FLOOR_TOP - 74);
        drawBrickWall(CW - 220, 220, 82, FLOOR_TOP - 82);
        // Roll-up shutter door on left brick wall
        ctx.fillStyle = '#334155'; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2.2;
        ctx.fillRect(46, 134, 108, FLOOR_TOP - 134);
        ctx.strokeRect(46, 134, 108, FLOOR_TOP - 134);
        for (let sy = 148; sy < FLOOR_TOP; sy += 12) {
          ctx.beginPath(); ctx.moveTo(46, sy); ctx.lineTo(154, sy); ctx.stroke();
        }

        // Low concrete quay wall across center
        ctx.fillStyle = '#334155'; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2.4;
        ctx.fillRect(210, FLOOR_TOP - 54, CW - 430, 54);
        ctx.strokeRect(210, FLOOR_TOP - 54, CW - 430, 54);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(210, FLOOR_TOP - 54, CW - 430, 8);

        // Warm streetlight poles & glowing pools
        for (const lx of [225, 575]) {
          const glow = ctx.createRadialGradient(lx, 104, 6, lx, 145, 135);
          glow.addColorStop(0, 'rgba(254,240,138,0.45)');
          glow.addColorStop(0.45, 'rgba(251,146,60,0.18)');
          glow.addColorStop(1, 'rgba(251,146,60,0)');
          ctx.fillStyle = glow;
          ctx.beginPath(); ctx.arc(lx, 145, 135, 0, Math.PI * 2); ctx.fill();

          ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2;
          ctx.fillRect(lx - 4, 88, 8, FLOOR_TOP - 88);
          ctx.strokeRect(lx - 4, 88, 8, FLOOR_TOP - 88);
          ctx.beginPath(); ctx.roundRect(lx - 18, 78, 36, 12, 4); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(lx - 12, 88, 24, 5);
        }

        // Harbor sign marquee
        ctx.save();
        const mqX = CW / 2 - 134, mqY = 66, mqW = 268, mqH = 40;
        ctx.fillStyle = '#090d16';
        ctx.beginPath(); ctx.roundRect(mqX + 3, mqY + 3, mqW, mqH, 7); ctx.fill();
        ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(mqX, mqY, mqW, mqH, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fed7aa';
        ctx.font = '900 20px Bangers, Impact, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('★ HAFEN · HINTERHOF 2.5D ★', CW / 2, mqY + mqH / 2 + 1);
        ctx.restore();

        // Asphalt / cobble street deck
        const fl = ctx.createLinearGradient(0, FLOOR_TOP, 0, CH);
        fl.addColorStop(0, '#334155');
        fl.addColorStop(0.6, '#1f2937');
        fl.addColorStop(1, '#0f172a');
        ctx.fillStyle = fl;
        ctx.fillRect(0, FLOOR_TOP, CW, CH - FLOOR_TOP);
        // Subtle cobblestone top strip
        ctx.strokeStyle = 'rgba(148,163,184,0.18)'; ctx.lineWidth = 1.6;
        for (let cx = 0; cx < CW; cx += 42) {
          ctx.beginPath(); ctx.roundRect(cx + 2, FLOOR_TOP + 12, 36, 16, 3); ctx.stroke();
        }
        // Streetlight pools on asphalt
        for (const lx of [225, 575]) {
          const pool = ctx.createRadialGradient(lx, FLOOR_TOP + 80, 12, lx, FLOOR_TOP + 80, 140);
          pool.addColorStop(0, 'rgba(253,224,71,0.18)');
          pool.addColorStop(1, 'rgba(253,224,71,0)');
          ctx.fillStyle = pool;
          ctx.beginPath(); ctx.ellipse(lx, FLOOR_TOP + 85, 140, 46, 0, 0, Math.PI * 2); ctx.fill();
        }
        // Yellow painted road dashes & manhole cover
        ctx.fillStyle = 'rgba(250,204,21,0.52)';
        for (let dx = 28; dx < CW; dx += 96) {
          ctx.fillRect(dx, (FLOOR_TOP + FLOOR_BOT) / 2, 48, 6);
        }
        ctx.fillStyle = '#334155'; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(155, FLOOR_BOT - 24, 24, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Painted yellow curb edge
        ctx.fillStyle = '#090d16'; ctx.fillRect(0, FLOOR_TOP, CW, 6);
        ctx.fillStyle = '#facc15'; ctx.fillRect(0, FLOOR_TOP + 6, CW, 4);
        ctx.fillStyle = '#ea580c'; ctx.fillRect(0, FLOOR_BOT + 12, CW, 6);
        ctx.fillStyle = '#090d16'; ctx.fillRect(0, FLOOR_BOT + 18, CW, CH - FLOOR_BOT - 18);
      } else {
        // ===== McFIT GYM ARENA BACKDROP =====
        const bg = ctx.createLinearGradient(0, 0, 0, FLOOR_TOP);
        bg.addColorStop(0, '#060a14');
        bg.addColorStop(0.55, '#111a30');
        bg.addColorStop(1, '#1e293b');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, CW, FLOOR_TOP);

        // Angled mirror wall panels with diagonal crisp glass reflections
        for (let mx = 16; mx < CW - 16; mx += 128) {
          ctx.fillStyle = '#17253d';
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 2.6;
          ctx.fillRect(mx, 88, 114, FLOOR_TOP - 90);
          ctx.strokeRect(mx, 88, 114, FLOOR_TOP - 90);
          // Glass reflection sheen diagonals
          ctx.save();
          ctx.beginPath(); ctx.rect(mx + 2, 90, 110, FLOOR_TOP - 94); ctx.clip();
          ctx.fillStyle = 'rgba(186,230,253,0.12)';
          ctx.beginPath();
          ctx.moveTo(mx - 10, 175); ctx.lineTo(mx + 42, 85); ctx.lineTo(mx + 72, 85); ctx.lineTo(mx + 20, 175);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(56,189,248,0.08)';
          ctx.beginPath();
          ctx.moveTo(mx + 50, 240); ctx.lineTo(mx + 108, 120); ctx.lineTo(mx + 124, 120); ctx.lineTo(mx + 66, 240);
          ctx.closePath(); ctx.fill();
          ctx.restore();
          // Recessed metallic mirror frame highlight
          ctx.strokeStyle = '#475569'; ctx.lineWidth = 1.4;
          ctx.strokeRect(mx + 3, 91, 108, FLOOR_TOP - 96);
        }

        // Squat rack silhouettes with barbells & plate trees (left & right)
        const drawSquatRack = (rx) => {
          ctx.save();
          ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2.2;
          ctx.fillRect(rx, 134, 10, FLOOR_TOP - 134); ctx.strokeRect(rx, 134, 10, FLOOR_TOP - 134);
          ctx.fillRect(rx + 64, 134, 10, FLOOR_TOP - 134); ctx.strokeRect(rx + 64, 134, 10, FLOOR_TOP - 134);
          ctx.fillRect(rx, 134, 74, 8); ctx.strokeRect(rx, 134, 74, 8);
          // Racked barbell & plates
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(rx - 18, 174, 110, 5);
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(rx - 16, 158, 9, 36); ctx.strokeRect(rx - 16, 158, 9, 36);
          ctx.fillRect(rx + 81, 158, 9, 36); ctx.strokeRect(rx + 81, 158, 9, 36);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(rx - 14, 162, 3, 28);
          ctx.fillRect(rx + 83, 162, 3, 28);
          ctx.restore();
        };
        drawSquatRack(72);
        drawSquatRack(CW - 146);

        // Overhead lighting truss & spot fixtures
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 14, CW, 12);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2;
        for (let tx = 0; tx < CW; tx += 36) {
          ctx.beginPath(); ctx.moveTo(tx, 14); ctx.lineTo(tx + 18, 26); ctx.lineTo(tx + 36, 14); ctx.stroke();
        }
        // Hanging gym weight banners
        for (const [bx, lbl, col] of [[186, '20 KG', '#facc15'], [566, 'IRON CLUB', '#38bdf8']]) {
          ctx.fillStyle = '#090d16'; ctx.strokeStyle = col; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.roundRect(bx, 28, 68, 48, 4); ctx.fill(); ctx.stroke();
          ctx.fillStyle = col;
          ctx.font = '900 13px Bangers, Impact, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(lbl, bx + 34, 52);
        }

        const spotXs = [150, 310, 490, 650];
        for (const sx of spotXs) {
          const beam = ctx.createLinearGradient(sx, 26, sx, FLOOR_TOP + 35);
          beam.addColorStop(0, 'rgba(254,240,138,0.2)');
          beam.addColorStop(1, 'rgba(254,240,138,0.0)');
          ctx.fillStyle = beam;
          ctx.beginPath();
          ctx.moveTo(sx - 12, 26); ctx.lineTo(sx - 118, FLOOR_TOP + 35); ctx.lineTo(sx + 118, FLOOR_TOP + 35); ctx.lineTo(sx + 12, 26);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.roundRect(sx - 12, 20, 24, 12, 3); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(sx - 8, 29, 16, 4);
        }

        // Glowing McFIT ARENA marquee sign in center backdrop
        ctx.save();
        const mqX = CW / 2 - 128, mqY = 58, mqW = 256, mqH = 44;
        ctx.fillStyle = '#090d16';
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(mqX, mqY, mqW, mqH, 8); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(251,191,36,0.12)';
        ctx.fillRect(mqX + 4, mqY + 4, mqW - 8, mqH - 8);
        for (let bx = mqX + 10; bx <= mqX + mqW - 10; bx += 22) {
          const pulse = Math.sin(now / 160 + bx * 0.1) > 0;
          ctx.fillStyle = pulse ? '#fef08a' : '#f59e0b';
          ctx.beginPath(); ctx.arc(bx, mqY + 5, 2.2, 0, Math.PI * 2); ctx.arc(bx, mqY + mqH - 5, 2.2, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#fde047';
        ctx.font = '900 22px Bangers, Impact, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★ McFIT ARENA · 2.5D ★', CW / 2, mqY + mqH / 2 + 1);
        ctx.restore();

        // Neon accent trim along top of rubber gym floor
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, FLOOR_TOP - 10, CW, 10);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(0, FLOOR_TOP - 5, CW, 2.5);

        // Textured rubber gym floor tiles with staggered bevel grid & neon trim
        const fl = ctx.createLinearGradient(0, FLOOR_TOP, 0, CH);
        fl.addColorStop(0, '#2a3444');
        fl.addColorStop(0.65, '#1b2434');
        fl.addColorStop(1, '#0d1421');
        ctx.fillStyle = fl;
        ctx.fillRect(0, FLOOR_TOP, CW, CH - FLOOR_TOP);
        ctx.strokeStyle = 'rgba(248,250,252,0.09)';
        ctx.lineWidth = 1.6;
        for (let z = FLOOR_TOP + 34; z < CH; z += 40) {
          ctx.beginPath(); ctx.moveTo(0, z); ctx.lineTo(CW, z); ctx.stroke();
          const off = Math.floor((z - FLOOR_TOP) / 40) % 2 === 0 ? 0 : 40;
          for (let tx = off; tx < CW; tx += 80) {
            ctx.beginPath(); ctx.moveTo(tx, z); ctx.lineTo(tx, Math.min(CH, z + 40)); ctx.stroke();
          }
        }
        // Subtle rubber fleck highlights
        ctx.fillStyle = 'rgba(248,250,252,0.07)';
        for (let fx = 22; fx < CW; fx += 54) {
          ctx.fillRect(fx, FLOOR_TOP + 18 + (fx % 32), 2.5, 2);
          ctx.fillRect(fx + 26, FLOOR_TOP + 92 + (fx % 44), 2.5, 2);
        }
        // Neon amber/cyan apron rim border
        ctx.fillStyle = '#090d16'; ctx.fillRect(0, FLOOR_TOP, CW, 5);
        ctx.fillStyle = '#f59e0b'; ctx.fillRect(0, FLOOR_TOP + 5, CW, 3.5);
        // Center ring emblem
        ctx.save();
        ctx.strokeStyle = 'rgba(251,191,36,0.34)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(CW / 2, (FLOOR_TOP + FLOOR_BOT) / 2, 118, 42, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(251,191,36,0.08)'; ctx.fill();
        ctx.fillStyle = 'rgba(251,191,36,0.28)';
        ctx.font = '900 28px Bangers, Impact, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('LF2 · FIGHT', CW / 2, (FLOOR_TOP + FLOOR_BOT) / 2 + 1);
        ctx.restore();
        // Foreground neon mat edge
        ctx.fillStyle = '#dc2626'; ctx.fillRect(0, FLOOR_BOT + 12, CW, 6);
        ctx.fillStyle = '#38bdf8'; ctx.fillRect(0, FLOOR_BOT + 10, CW, 2);
        ctx.fillStyle = '#090d16'; ctx.fillRect(0, FLOOR_BOT + 18, CW, CH - FLOOR_BOT - 18);

        // Steel corner turnbuckle posts (back corners)
        const drawPost = (px, colorTop, colorBot) => {
          ctx.fillStyle = '#64748b'; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.roundRect(px - 8, FLOOR_TOP - 84, 16, 88, 3); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(px - 4, FLOOR_TOP - 82, 4, 84);
          const padColors = [colorTop, '#f8fafc', colorBot];
          for (let i = 0; i < 3; i++) {
            ctx.fillStyle = padColors[i];
            ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.roundRect(px + (px < CW / 2 ? 6 : -22), FLOOR_TOP - 66 + i * 20, 16, 13, 3); ctx.fill(); ctx.stroke();
          }
        };
        drawPost(24, '#ef4444', '#3b82f6');
        drawPost(CW - 24, '#ef4444', '#3b82f6');

        // Taut ring ropes with Pop-Art highlight
        for (let i = 0; i < 3; i++) {
          const ry = FLOOR_TOP - 60 + i * 20;
          ctx.strokeStyle = '#090d16'; ctx.lineWidth = 8;
          ctx.beginPath(); ctx.moveTo(30, ry); ctx.lineTo(CW - 30, ry); ctx.stroke();
          ctx.strokeStyle = i === 1 ? '#f8fafc' : i === 0 ? '#ef4444' : '#3b82f6';
          ctx.lineWidth = 4.5;
          ctx.beginPath(); ctx.moveTo(30, ry); ctx.lineTo(CW - 30, ry); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(30, ry - 1.5); ctx.lineTo(CW - 30, ry - 1.5); ctx.stroke();
        }
      }

      // Draw detailed Retro Pop-Art arena items (Holzstuhl, Bierfass, Kurzhantel, Bierkrug, Bat, Milch, Energy)
      for (const it of items) {
        const bob = Math.sin(now / 200 + it.x) * 3.5;
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.beginPath(); ctx.ellipse(it.x, it.z + 10, 18, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle =
          it.kind === 'milk' || it.kind === 'mug'
            ? 'rgba(74,222,128,0.58)'
            : it.kind === 'energy'
              ? 'rgba(56,189,248,0.58)'
              : 'rgba(253,224,71,0.58)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(it.x, it.z + 10, 22 + Math.sin(now / 180) * 2.5, 7.5, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        drawDetailedItem(it.kind, it.x, it.z - 8 + bob, 1.05, it.kind === 'bat' ? -0.35 : 0);
      }

      // Depth-sort fighters (Z order!)
      [p1, p2].sort((a, b) => a.z - b.z).forEach(drawFighter);

      // Active Pokémon-Assist flash beside P1
      if (pokeFlash) {
        const k = Math.max(0, Math.min(1, pokeFlash.timer / pokeFlash.total));
        const px = pokeFlash.x;
        const py = pokeFlash.z - pokeFlash.y - 26;
        ctx.save();
        ctx.globalAlpha = Math.min(1, k * 2.2);
        ctx.fillStyle = `${pokeFlash.color}44`;
        ctx.strokeStyle = pokeFlash.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(pokeFlash.x, pokeFlash.z + 2, 30 + (1 - k) * 18, 12 + (1 - k) * 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drawPokemonSprite(ctx, pokeFlash.pokeId, px, py, 56, now / 1000);
        ctx.restore();
      }

      // Multi-layered plasma fireballs
      for (const pr of projectiles) {
        ctx.save();
        const dir = Math.sign(pr.vx);
        const py = pr.z - pr.y;
        // Energy tail
        const tail = ctx.createLinearGradient(pr.x - dir * 38, py, pr.x, py);
        tail.addColorStop(0, 'rgba(254,240,138,0)');
        tail.addColorStop(1, pr.color);
        ctx.fillStyle = tail;
        ctx.beginPath();
        ctx.moveTo(pr.x, py - 12);
        ctx.lineTo(pr.x - dir * 42, py);
        ctx.lineTo(pr.x, py + 12);
        ctx.closePath();
        ctx.fill();
        // Outer glow
        const glow = ctx.createRadialGradient(pr.x, py, 2, pr.x, py, 22);
        glow.addColorStop(0, '#fef9c3');
        glow.addColorStop(0.5, pr.color);
        glow.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(pr.x, py, 22, 0, Math.PI * 2); ctx.fill();
        // Inked core ring
        ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(pr.x, py, 11, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#fefce8';
        ctx.beginPath(); ctx.arc(pr.x + dir * 3, py, 6, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // Particles
      for (const pt of particles) {
        ctx.globalAlpha = Math.max(0, pt.life * 2.5);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      drawHudBar(p1, 16, false);
      drawHudBar(p2, CW - 346, true);

      if (bannerTimer > 0) {
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 6;
        ctx.font = '900 44px Bangers, Impact, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText(bannerText, CW / 2, 195);
        ctx.fillText(bannerText, CW / 2, 195);
      }

      rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);

    function cleanup() {
      if (cleanedUp) return;
      cleanedUp = true;
      readyOverlay?.destroy();
      resultOverlay?.destroy();
      resultOverlay = null;
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      shell.destroy();
    }

    window.__PLF_LF_STATE__ = () => ({
      finished,
      readyWaiting: Boolean(readyOverlay?.isWaiting()),
      hasExitBtn: Boolean(container.querySelector('#lf-exit-btn')),
      hasPokeAssist: activePokeIds.length > 0,
      pokeUsesLeft: pokeUses,
      pokeCooldown: Math.max(0, Number(pokeCd.toFixed(1))),
      forceFinish: (w = true) => finishMatch(w),
    });

    return cleanup;
  }

  return () => {
    destroyed = true;
    closeBrief?.();
    innerCleanup?.();
  };
}
