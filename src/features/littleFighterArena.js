// Project Love Fighter v1.4 – Little Fighter 2 Inspired 2.5D Belt-Action Brawler Arena
// Replaces the old RPS boxing game (ring_showdown) at McFit / Park-Arena
// Customizable P1/P2 controls (Defaults: P1 8456 + - . , m | P2 tfgh + q a y e/q+a)

import { getGameBindings, normalizeKey, formatKeyLabel, openKeybindingsModal, isRebindingOpen } from './keybindings.js';
import { POKEMON_CATALOG, drawPokemonSprite } from '../core/pokemonSystem.js';
import { mountReadyOverlay } from '../ui/readyOverlay.js';

const CW = 800;
const CH = 460;
const FLOOR_TOP = 240;
const FLOOR_BOT = 420;
const GRAVITY = 1150;

export function launchLittleFighterArena(container, options, deps, onFinish) {
  const { showBriefing, portraits, sound } = deps;
  const isOktoberfest = options?.variant === 'oktoberfest';
  const arenaTitle = isOktoberfest
    ? '🍺 WIESN-KEILEREI: BESCHÜTZE DEINEN SCHATZ VORM FESTZELT-STÄNKERER!'
    : '🥊 SCHÜTZE DEINEN SCHATZ VOR DEM ROIDRAGE-PUMPER!';
  const aiEnemyName = isOktoberfest
    ? 'Festzelt-Stänkerer „Maßkrug-Wastl“'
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
      icon: isOktoberfest ? '🍺' : '🥊',
      goal: 'Besiege dein Gegenüber im klassischen <strong>Little-Fighter-2.5D-Stil</strong>! Nutze Tiefe (oben/unten), 3-Hit-Kombos, Sprungtritte, aufhebbare <strong>Arena-Items</strong> (Klappstuhl, Milch +HP, Energy +MP) &amp; <strong>🔥 Feuerball-Spezialattacken</strong>!',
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
    let endTimerId = 0;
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
    let items = [
      { kind: 'chair', x: 350, z: 318, life: 24 },
      { kind: 'bat', x: 465, z: 368, life: 24 },
    ];
    const hasHostAbort = Boolean(container.closest('.modal-card')?.querySelector('.minigame-abort-bar'));
    const rawPokeList = options?.activePokemon ?? (typeof window !== 'undefined' ? window.__PLF_ACTIVE_POKEMON__ : null) ?? [];
    const activePokeIds = (Array.isArray(rawPokeList) ? rawPokeList : []).filter((id) => Boolean(POKEMON_CATALOG[id]));
    let pokeUses = 2;
    let pokeCd = 0;
    let pokeUseIdx = 0;
    let pokeFlash = null;
    let readyOverlay = null;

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

    container.innerHTML = `
      <div class="modal-header" style="padding:9px 14px;">
        <div style="display:flex; align-items:center; gap:10px;">
          <span style="font-size:26px;">${isOktoberfest ? '🍺' : '🥊'}</span>
          <div>
            <h2 style="font-size:18px; color:#fbbf24; margin:0;">${isOktoberfest ? 'WIESN-KEILEREI: BESCHÜTZE DEINEN SCHATZ VORM FESTZELT-STÄNKERER!' : 'SCHÜTZE DEINEN SCHATZ VOR DEM ROIDRAGE-PUMPER!'}</h2>
            <span id="lf-kb-sub" style="font-size:12px; color:var(--text-secondary);"></span>
          </div>
        </div>
        <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
          <button id="lf-keys-btn" class="btn" style="padding:4px 10px; font-size:12px;">⌨️ Steuerung</button>
          <button id="lf-mode-btn" class="btn" style="padding:4px 10px; font-size:12px;">👥 ${twoPlayer ? '2P Duell' : '1P vs KI'}</button>
          <span class="action-tag" id="lf-timer">⏱️ 60s</span>
          ${hasHostAbort ? '' : `<button type="button" id="lf-abort-btn" class="btn" style="padding:4px 10px; font-size:12px;">✕ EXIT [ESC]</button>`}
        </div>
      </div>
      <div class="modal-body" style="padding:10px 14px; gap:8px;">
        <div id="lf-stage" style="position:relative; width:100%; display:flex; justify-content:center;">
          <canvas id="lf-canvas" class="minigame-canvas" width="${CW}" height="${CH}" style="aspect-ratio:${CW} / ${CH};"></canvas>
        </div>
        <div id="lf-end-bar" style="display:none; width:100%; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; padding:8px 14px; border-radius:10px; background:rgba(15,23,42,0.95); border:2.5px solid #fbbf24;"></div>
        <div style="display:flex; gap:6px; flex-wrap:wrap; justify-content:center; align-items:center;">
          <button class="btn" id="lf-btn-atk" style="padding:6px 11px; font-size:12.5px;">🥊 Kombo</button>
          <button class="btn" id="lf-btn-jmp" style="padding:6px 11px; font-size:12.5px;">🦘 Sprung</button>
          <button class="btn" id="lf-btn-blk" style="padding:6px 11px; font-size:12.5px;">🛡️ Block</button>
          <button class="btn btn-amber" id="lf-btn-spc" style="padding:6px 11px; font-size:12.5px;">🔥 Feuerball (35 MP)</button>
          ${activePokeIds.length > 0 ? `<button class="btn btn-emerald" id="lf-btn-poke" style="padding:6px 11px; font-size:12.5px; font-weight:800;">⚡ Pokémon-Assist [E] (${pokeUses}/2)</button>` : ''}
        </div>
      </div>
    `;

    const stageEl = container.querySelector('#lf-stage');
    const canvas = container.querySelector('#lf-canvas');
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(CW * dpr);
    canvas.height = Math.round(CH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const elTimer = container.querySelector('#lf-timer');
    const elMode = container.querySelector('#lf-mode-btn');

    readyOverlay = mountReadyOverlay(stageEl, {
      title: isOktoberfest ? 'Wiesn-Keilerei' : 'McFit Arena 2.5D',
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
      const kinds = ['chair', 'milk', 'energy', 'bat'];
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
          if (it.kind === 'milk') {
            f.hp = Math.min(f.maxHp, f.hp + 34);
            spawnParticles(f.x, f.z - 28, '#4ade80', 12);
            sound?.loveFanfare?.();
          } else if (it.kind === 'energy') {
            f.mp = Math.min(f.maxMp, f.mp + 48);
            spawnParticles(f.x, f.z - 28, '#38bdf8', 12);
            sound?.shinySparkle?.();
          } else {
            f.weapon = it.kind;
            f.weaponUses = 5;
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

    const elEndBar = container.querySelector('#lf-end-bar');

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
      if (elEndBar) {
        elEndBar.style.display = 'flex';
        elEndBar.style.borderColor = p1Won ? '#4ade80' : '#ec4899';
        elEndBar.innerHTML = `
          <span style="font-size:14.5px; font-weight:800; color:${p1Won ? '#4ade80' : '#fbcfe8'};">${bannerText} · ${summary}</span>
          <button type="button" id="lf-exit-btn" data-plf-finish-exit="1" class="btn btn-emerald kb-focus" style="padding:8px 22px; font-size:15px; font-weight:900;">🚪 EXIT / Weiter [ENTER]</button>
        `;
        const exitBtn = elEndBar.querySelector('#lf-exit-btn');
        exitBtn?.addEventListener('click', () => completeOnce());
        exitBtn?.focus();
      }
      if (endTimerId) clearTimeout(endTimerId);
      endTimerId = window.setTimeout(() => completeOnce(), 2200);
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

    container.querySelector('#lf-keys-btn')?.addEventListener('click', () => {
      keys.clear();
      openKeybindingsModal('little_fighter', syncLfLabels);
    });
    container.querySelector('#lf-abort-btn')?.addEventListener('click', () => completeOnce());
    elMode?.addEventListener('click', () => {
      twoPlayer = !twoPlayer;
      p2.isAi = !twoPlayer;
      p2.name = twoPlayer ? (options?.p2Name || 'Mausi (Anni)') : aiEnemyName;
      elMode.textContent = `👥 ${twoPlayer ? '2P Duell' : '1P vs KI'}`;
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
        const base = att.weapon === 'chair' ? 24 : att.weapon === 'bat' ? 20 : att.comboStep === 3 ? 19 : 11;
        resolveHit(att, def, base, att.facing * (att.comboStep === 3 ? 280 : 120), att.comboStep === 3 || !!att.weapon);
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
        // Real metallic folding steel wrestling chair (NO plain rectangle!)
        // Back tubular legs
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = '#090d16';
        ctx.beginPath(); ctx.moveTo(-12, -22); ctx.lineTo(-15, 16); ctx.moveTo(12, -22); ctx.lineTo(15, 16); ctx.stroke();
        ctx.lineWidth = 2.4; ctx.strokeStyle = '#cbd5e1'; ctx.stroke();
        // Front crossing legs
        ctx.lineWidth = 4.5; ctx.strokeStyle = '#090d16';
        ctx.beginPath(); ctx.moveTo(-11, -1); ctx.lineTo(12, 16); ctx.moveTo(11, -1); ctx.lineTo(-12, 16); ctx.stroke();
        ctx.lineWidth = 2.4; ctx.strokeStyle = '#94a3b8'; ctx.stroke();
        // Curved backrest
        ctx.fillStyle = '#334155'; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.roundRect(-14, -24, 28, 11, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#64748b';
        ctx.fillRect(-10, -21, 20, 3);
        // Cushioned seat
        ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(-15, -2); ctx.lineTo(15, -2); ctx.lineTo(13, 5); ctx.lineTo(-13, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#475569';
        ctx.fillRect(-10, -1, 20, 2.5);
        // Metallic rivets
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(-10, -18, 1.3, 0, Math.PI * 2); ctx.arc(10, -18, 1.3, 0, Math.PI * 2); ctx.fill();
      } else if (kind === 'bat') {
        // Tapered wooden baseball bat with taped grip
        ctx.fillStyle = '#d97706'; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-20, -2); ctx.lineTo(16, -6); ctx.quadraticCurveTo(23, 0, 16, 6); ctx.lineTo(-20, 2);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fde68a';
        ctx.beginPath(); ctx.moveTo(-6, -1); ctx.lineTo(14, -3.5); ctx.lineTo(14, -1.5); ctx.lineTo(-6, 0.5); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-20, -2.5, 11, 5);
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.arc(-21, 0, 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (kind === 'milk') {
        // Gabled retro milk carton
        ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.roundRect(-10, -8, 20, 22, 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-10, -8); ctx.lineTo(0, -18); ctx.lineTo(10, -8); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-9, 1, 18, 8);
        ctx.fillStyle = '#ef4444';
        ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('❤', 0, -1);
      } else {
        // Neon energy drink can
        ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.roundRect(-9, -13, 18, 26, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(-7, -8, 14, 16);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(-8, -13, 16, 4);
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('⚡', 0, 1);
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
          elTimer.textContent = `⏱️ ${Math.ceil(roundTimer)}s`;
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
      // Gym arena sky & spotlights
      const bg = ctx.createLinearGradient(0, 0, 0, FLOOR_TOP);
      bg.addColorStop(0, '#070b18');
      bg.addColorStop(0.55, '#131d36');
      bg.addColorStop(1, '#1e293b');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, CW, FLOOR_TOP);

      // Overhead lighting truss & spot fixtures
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 14, CW, 12);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      for (let tx = 0; tx < CW; tx += 36) {
        ctx.beginPath(); ctx.moveTo(tx, 14); ctx.lineTo(tx + 18, 26); ctx.lineTo(tx + 36, 14); ctx.stroke();
      }
      const spotXs = [150, 310, 490, 650];
      for (const sx of spotXs) {
        // Light beam cone
        const beam = ctx.createLinearGradient(sx, 26, sx, FLOOR_TOP + 35);
        beam.addColorStop(0, 'rgba(254,240,138,0.22)');
        beam.addColorStop(1, 'rgba(254,240,138,0.0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(sx - 12, 26);
        ctx.lineTo(sx - 120, FLOOR_TOP + 35);
        ctx.lineTo(sx + 120, FLOOR_TOP + 35);
        ctx.lineTo(sx + 12, 26);
        ctx.closePath();
        ctx.fill();
        // Fixture lamp housing
        ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(sx - 12, 20, 24, 12, 3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(sx - 8, 29, 16, 4);
      }

      // Glowing McFIT ARENA marquee sign in center backdrop
      ctx.save();
      const mqX = CW / 2 - 128, mqY = 66, mqW = 256, mqH = 44;
      ctx.fillStyle = '#090d16';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(mqX, mqY, mqW, mqH, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(251,191,36,0.12)';
      ctx.fillRect(mqX + 4, mqY + 4, mqW - 8, mqH - 8);
      // Corner marquee bulbs
      for (let bx = mqX + 10; bx <= mqX + mqW - 10; bx += 22) {
        const pulse = Math.sin(now / 160 + bx * 0.1) > 0;
        ctx.fillStyle = pulse ? '#fef08a' : '#f59e0b';
        ctx.beginPath(); ctx.arc(bx, mqY + 5, 2.2, 0, Math.PI * 2); ctx.arc(bx, mqY + mqH - 5, 2.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#fde047';
      ctx.font = '900 22px Bangers, Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isOktoberfest ? '★ WIESN-FESTZELT · 2.5D ★' : '★ McFIT ARENA · 2.5D ★', CW / 2, mqY + mqH / 2 + 1);
      ctx.restore();

      // Bleacher tiers + animated crowd silhouettes with phone lights
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, FLOOR_TOP - 82, CW, 82);
      ctx.fillStyle = '#090e1c';
      for (let row = 0; row < 2; row++) {
        const baseY = FLOOR_TOP - (row === 0 ? 18 : 42);
        for (let x = 14 + row * 12; x < CW; x += 26) {
          const bounce = Math.sin(now / 240 + x * 0.45 + row * 1.9) * 2.8;
          ctx.fillStyle = row === 0 ? '#090d16' : '#131d33';
          ctx.beginPath(); ctx.arc(x, baseY - 12 + bounce, 9.5, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.roundRect(x - 10, baseY - 4 + bounce, 20, 22, 5); ctx.fill();
          // Occasional camera flash / cheering light stick
          if ((x + row * 7) % 104 === 14 && Math.sin(now / 400 + x) > 0.35) {
            ctx.fillStyle = x % 2 === 0 ? '#38bdf8' : '#ec4899';
            ctx.beginPath(); ctx.arc(x + 9, baseY - 22 + bounce, 2.6, 0, Math.PI * 2); ctx.fill();
          }
        }
      }

      // Ring floor (2.5D wrestling canvas mat with aprons & center logo)
      const fl = ctx.createLinearGradient(0, FLOOR_TOP, 0, CH);
      fl.addColorStop(0, '#334155');
      fl.addColorStop(0.65, '#1e293b');
      fl.addColorStop(1, '#0f172a');
      ctx.fillStyle = fl;
      ctx.fillRect(0, FLOOR_TOP, CW, CH - FLOOR_TOP);
      // Perspective canvas panel seams
      ctx.strokeStyle = 'rgba(248,250,252,0.1)';
      ctx.lineWidth = 2;
      for (let z = FLOOR_TOP + 34; z < CH; z += 44) {
        ctx.beginPath(); ctx.moveTo(0, z); ctx.lineTo(CW, z); ctx.stroke();
      }
      // Ring apron rim border
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, FLOOR_TOP, CW, 6);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(0, FLOOR_TOP + 6, CW, 3);
      // Center ring emblem
      ctx.save();
      ctx.strokeStyle = 'rgba(251,191,36,0.28)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(CW / 2, (FLOOR_TOP + FLOOR_BOT) / 2, 118, 42, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(251,191,36,0.08)';
      ctx.fill();
      ctx.fillStyle = 'rgba(251,191,36,0.24)';
      ctx.font = '900 28px Bangers, Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('LF2 · FIGHT', CW / 2, (FLOOR_TOP + FLOOR_BOT) / 2 + 1);
      ctx.restore();
      // Foreground mat edge
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(0, FLOOR_BOT + 12, CW, 6);
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, FLOOR_BOT + 18, CW, CH - FLOOR_BOT - 18);

      // Steel corner turnbuckle posts (back corners)
      const drawPost = (px, colorTop, colorBot) => {
        ctx.fillStyle = '#64748b'; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.roundRect(px - 8, FLOOR_TOP - 84, 16, 88, 3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(px - 4, FLOOR_TOP - 82, 4, 84);
        // Padded turnbuckle cushions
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
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 8;
        ctx.beginPath(); ctx.moveTo(30, ry); ctx.lineTo(CW - 30, ry); ctx.stroke();
        ctx.strokeStyle = i === 1 ? '#f8fafc' : i === 0 ? '#ef4444' : '#3b82f6';
        ctx.lineWidth = 4.5;
        ctx.beginPath(); ctx.moveTo(30, ry); ctx.lineTo(CW - 30, ry); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(30, ry - 1.5); ctx.lineTo(CW - 30, ry - 1.5); ctx.stroke();
      }

      // Draw detailed Retro Pop-Art arena items (tubular folding steel chair, bat, milk carton, energy can)
      for (const it of items) {
        const bob = Math.sin(now / 200 + it.x) * 3.5;
        ctx.save();
        // Ground contact shadow + subtle pickup halo
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.beginPath(); ctx.ellipse(it.x, it.z + 10, 18, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = it.kind === 'milk' ? 'rgba(74,222,128,0.55)' : it.kind === 'energy' ? 'rgba(56,189,248,0.55)' : 'rgba(253,224,71,0.55)';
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
      cancelAnimationFrame(rafId);
      if (endTimerId) {
        clearTimeout(endTimerId);
        endTimerId = 0;
      }
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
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
