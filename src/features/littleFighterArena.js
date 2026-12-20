// Project Love Fighter v1.4 – Little Fighter 2 Inspired 2.5D Belt-Action Brawler Arena
// Replaces the old RPS boxing game (ring_showdown) at McFit / Park-Arena
// Customizable P1/P2 controls (Defaults: P1 8456 + - . , m | P2 tfgh + q a y e/q+a)

import { getGameBindings, normalizeKey, formatKeyLabel, openKeybindingsModal, isRebindingOpen } from './keybindings.js';

const CW = 800;
const CH = 460;
const FLOOR_TOP = 240;
const FLOOR_BOT = 420;
const GRAVITY = 1150;

export function launchLittleFighterArena(container, options, deps, onFinish) {
  const { showBriefing, portraits, sound } = deps;
  let twoPlayer = Boolean(options?.twoPlayer);
  let destroyed = false;
  let innerCleanup = null;

  const kbInit = getGameBindings('little_fighter');
  showBriefing(
    container,
    {
      title: '🥋 LITTLE FIGHTER 2.5D-ARENA (McFit-Ring)',
      subtitle: twoPlayer ? '2P Couch-Duell: Tobi vs. Mausi!' : '1P vs. Gym-Champion · Echte 2.5D-Action!',
      icon: '🥋',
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
    let items = [];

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
      twoPlayer ? (options?.p2Name || 'Mausi (Anni)') : 'Gym-Boss „Bizeps-Benni“',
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
          <span style="font-size:26px;">🥋</span>
          <div>
            <h2 style="font-size:21px; color:#fbbf24; margin:0;">LITTLE FIGHTER 2.5D-ARENA (${twoPlayer ? '2P COUCH-DUELL' : '1P VS. CHAMPION'})</h2>
            <span id="lf-kb-sub" style="font-size:12px; color:var(--text-secondary);"></span>
          </div>
        </div>
        <div style="display:flex; gap:6px; align-items:center;">
          <button id="lf-keys-btn" class="btn" style="padding:4px 10px; font-size:12px;">⌨️ Steuerung</button>
          <button id="lf-mode-btn" class="btn" style="padding:4px 10px; font-size:12px;">👥 ${twoPlayer ? '2P Duell' : '1P vs KI'}</button>
          <span class="action-tag" id="lf-timer">⏱️ 60s</span>
        </div>
      </div>
      <div class="modal-body" style="padding:10px 14px; gap:8px;">
        <canvas id="lf-canvas" class="minigame-canvas" width="${CW}" height="${CH}" style="aspect-ratio:${CW} / ${CH};"></canvas>
        <div style="display:flex; gap:6px; flex-wrap:wrap; justify-content:center; align-items:center;">
          <button class="btn" id="lf-btn-atk" style="padding:6px 11px; font-size:12.5px;">🥊 Kombo</button>
          <button class="btn" id="lf-btn-jmp" style="padding:6px 11px; font-size:12.5px;">🦘 Sprung</button>
          <button class="btn" id="lf-btn-blk" style="padding:6px 11px; font-size:12.5px;">🛡️ Block</button>
          <button class="btn btn-amber" id="lf-btn-spc" style="padding:6px 11px; font-size:12.5px;">🔥 Feuerball (35 MP)</button>
        </div>
      </div>
    `;

    const canvas = container.querySelector('#lf-canvas');
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(CW * dpr);
    canvas.height = Math.round(CH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const elTimer = container.querySelector('#lf-timer');
    const elMode = container.querySelector('#lf-mode-btn');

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

    function finishMatch(p1Won) {
      if (finished) return;
      finished = true;
      bannerText = p1Won ? `🏆 ${p1.name.toUpperCase()} SIEGT!!` : `💥 ${p2.name.toUpperCase()} SIEGT!!`;
      bannerTimer = 2.0;
      p1Won ? sound?.loveFanfare?.() : sound?.bump?.();
      setTimeout(() => {
        if (!destroyed) {
          cleanup();
          onFinish({
            won: p1Won,
            winnerName: p1Won ? p1.name : p2.name,
            summary: p1Won ? 'K.O.-Sieg in der Little Fighter 2.5D-Arena!' : 'Niederlage in der Little Fighter 2.5D-Arena!',
          });
        }
      }, 1250);
    }

    const elKbSub = container.querySelector('#lf-kb-sub');
    const elBtnAtk = container.querySelector('#lf-btn-atk');
    const elBtnJmp = container.querySelector('#lf-btn-jmp');
    const elBtnBlk = container.querySelector('#lf-btn-blk');
    const elBtnSpc = container.querySelector('#lf-btn-spc');
    const syncLfLabels = () => {
      const kb = getGameBindings('little_fighter');
      if (elKbSub) {
        elKbSub.textContent = `P1: ${formatKeyLabel(kb.p1.up)}${formatKeyLabel(kb.p1.left)}${formatKeyLabel(kb.p1.down)}${formatKeyLabel(kb.p1.right)} + ${formatKeyLabel(kb.p1.attack)}/${formatKeyLabel(kb.p1.jump)}/${formatKeyLabel(kb.p1.block)}/${formatKeyLabel(kb.p1.special)} · P2: ${formatKeyLabel(kb.p2.up)}${formatKeyLabel(kb.p2.left)}${formatKeyLabel(kb.p2.down)}${formatKeyLabel(kb.p2.right)} + ${formatKeyLabel(kb.p2.attack)}/${formatKeyLabel(kb.p2.jump)}/${formatKeyLabel(kb.p2.block)}/${formatKeyLabel(kb.p2.special)}`;
      }
      if (elBtnAtk) elBtnAtk.textContent = `🥊 Kombo [${formatKeyLabel(kb.p1.attack)}]`;
      if (elBtnJmp) elBtnJmp.textContent = `🦘 Sprung [${formatKeyLabel(kb.p1.jump)}]`;
      if (elBtnBlk) elBtnBlk.textContent = `🛡️ Block [${formatKeyLabel(kb.p1.block)}]`;
      if (elBtnSpc) elBtnSpc.textContent = `🔥 Spezial [${formatKeyLabel(kb.p1.special)}]`;
    };
    syncLfLabels();

    const onKeyDown = (e) => {
      if (isRebindingOpen()) return;
      const k = normalizeKey(e);
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (e.code === 'F2') {
        e.preventDefault();
        elMode?.click();
        return;
      }
      if (e.repeat) return;
      keys.add(k);
      const kb = getGameBindings('little_fighter');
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
    elMode?.addEventListener('click', () => {
      twoPlayer = !twoPlayer;
      p2.isAi = !twoPlayer;
      p2.name = twoPlayer ? (options?.p2Name || 'Mausi (Anni)') : 'Gym-Boss „Bizeps-Benni“';
      elMode.textContent = `👥 ${twoPlayer ? '2P Duell' : '1P vs KI'}`;
    });
    elBtnAtk?.addEventListener('click', () => doAttack(p1));
    elBtnJmp?.addEventListener('click', () => doJump(p1));
    elBtnBlk?.addEventListener('pointerdown', () => keys.add(getGameBindings('little_fighter').p1.block));
    elBtnBlk?.addEventListener('pointerup', () => keys.delete(getGameBindings('little_fighter').p1.block));
    elBtnBlk?.addEventListener('pointerleave', () => keys.delete(getGameBindings('little_fighter').p1.block));
    elBtnSpc?.addEventListener('click', () => doSpecial(p1));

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

    function drawFighter(f) {
      ctx.save();
      // Ground shadow
      const shScale = Math.max(0.55, 1 - f.y / 220);
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(f.x, f.z + 4, 24 * shScale, 9 * shScale, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(f.x, f.z - f.y);
      ctx.scale(f.facing, 1);

      const stride = f.state === 'walk' ? Math.sin(f.walkPhase) * 9 : 0;
      const lean = f.state === 'attack' ? 0.22 : f.state === 'hurt' ? -0.26 : f.state === 'special' ? 0.18 : 0;
      ctx.rotate(lean);

      const ink = '#090d16';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3;

      // Legs
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(-12 + stride * 0.6, -24, 10, 24, 4);
      ctx.roundRect(2 - stride * 0.6, -24, 10, 24, 4);
      ctx.fill();
      ctx.stroke();

      // Torso (gi / gym tank)
      ctx.fillStyle = f.state === 'hurt' ? '#ef4444' : f.shirt;
      ctx.beginPath();
      ctx.roundRect(-14, -56, 28, 34, 7);
      ctx.fill();
      ctx.stroke();

      // Belt / sash
      ctx.fillStyle = f.color;
      ctx.fillRect(-14, -32, 28, 6);
      ctx.strokeRect(-14, -32, 28, 6);

      // Head
      ctx.fillStyle = '#f5cba7';
      ctx.beginPath();
      ctx.arc(0, -68, 13.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Hair / headband
      ctx.fillStyle = f.id === 'p1' ? '#451a03' : '#f97316';
      ctx.beginPath();
      ctx.arc(0, -72, 13.5, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = f.color;
      ctx.fillRect(-14, -74, 28, 4.5);
      // Eyes
      ctx.fillStyle = ink;
      ctx.fillRect(4, -69, 3, 4);

      // Arms / punch / block / weapon
      const armX = f.state === 'attack' || f.state === 'special' ? 28 : f.state === 'block' ? 10 : 12;
      const armY = f.state === 'block' ? -52 : -44;
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.roundRect(2, armY - 6, armX, 12, 5);
      ctx.fill();
      ctx.stroke();

      if (f.state === 'block') {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(16, -46, 22, -Math.PI * 0.4, Math.PI * 0.4);
        ctx.stroke();
      }
      if (f.weapon === 'chair') {
        ctx.fillStyle = '#94a3b8';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.5;
        ctx.fillRect(armX - 4, armY - 20, 16, 22);
        ctx.strokeRect(armX - 4, armY - 20, 16, 22);
      } else if (f.weapon === 'bat') {
        ctx.fillStyle = '#fde68a';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.5;
        ctx.fillRect(armX - 2, armY - 10, 26, 7);
        ctx.strokeRect(armX - 2, armY - 10, 26, 7);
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
        if (!finished) {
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
      }

      // ===== RENDER =====
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Gym arena sky & spotlights
      const bg = ctx.createLinearGradient(0, 0, 0, FLOOR_TOP);
      bg.addColorStop(0, '#0f172a');
      bg.addColorStop(1, '#1e293b');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, CW, FLOOR_TOP);

      // Spotlight cones
      ctx.fillStyle = 'rgba(254,240,138,0.08)';
      ctx.beginPath(); ctx.moveTo(160, 0); ctx.lineTo(40, FLOOR_TOP); ctx.lineTo(310, FLOOR_TOP); ctx.fill();
      ctx.beginPath(); ctx.moveTo(640, 0); ctx.lineTo(490, FLOOR_TOP); ctx.lineTo(760, FLOOR_TOP); ctx.fill();

      // Crowd silhouettes
      ctx.fillStyle = '#0b1120';
      for (let x = 18; x < CW; x += 28) {
        ctx.beginPath();
        ctx.arc(x, FLOOR_TOP - 28 + Math.sin(now / 260 + x) * 2.5, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(x - 10, FLOOR_TOP - 18, 20, 20);
      }

      // Ring floor (2.5D mat)
      const fl = ctx.createLinearGradient(0, FLOOR_TOP, 0, CH);
      fl.addColorStop(0, '#334155');
      fl.addColorStop(1, '#1e293b');
      ctx.fillStyle = fl;
      ctx.fillRect(0, FLOOR_TOP, CW, CH - FLOOR_TOP);
      ctx.strokeStyle = 'rgba(248,250,252,0.12)';
      ctx.lineWidth = 2;
      for (let z = FLOOR_TOP + 35; z < CH; z += 45) {
        ctx.beginPath(); ctx.moveTo(0, z); ctx.lineTo(CW, z); ctx.stroke();
      }
      // Ropes
      for (let i = 0; i < 3; i++) {
        ctx.strokeStyle = i === 1 ? '#f8fafc' : '#ef4444';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, FLOOR_TOP - 54 + i * 20);
        ctx.lineTo(CW, FLOOR_TOP - 54 + i * 20);
        ctx.stroke();
      }

      // Draw items
      for (const it of items) {
        ctx.font = '24px sans-serif';
        ctx.textAlign = 'center';
        const em = it.kind === 'milk' ? '🥛' : it.kind === 'energy' ? '⚡' : it.kind === 'chair' ? '🪑' : '🏏';
        ctx.fillText(em, it.x, it.z + Math.sin(now / 200) * 3);
      }

      // Depth-sort fighters (Z order!)
      [p1, p2].sort((a, b) => a.z - b.z).forEach(drawFighter);

      // Fireballs
      for (const pr of projectiles) {
        ctx.save();
        ctx.fillStyle = pr.color;
        ctx.beginPath();
        ctx.arc(pr.x, pr.z - pr.y, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(pr.x + Math.sign(pr.vx) * 4, pr.z - pr.y, 7, 0, Math.PI * 2);
        ctx.fill();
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

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }

  return () => {
    destroyed = true;
    innerCleanup?.();
  };
}
