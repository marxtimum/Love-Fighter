// Project Love Fighter v1.6 – Complex 3-Stage Car Hijacking Mini-Challenge
// Phase 1: Cutaway Brass Lock Cylinder (Pins & Shear Line)
// Phase 2: Steering Column Ignition Wires (4-Color Spark Code Sequence)
// Phase 3: Counter-Rotating Chrome Tachometer (Moving Sweet-Spot + Red Lockout Zone)

import { mountComicStageShell } from '../ui/comicStageShell.js';
import { mountReadyOverlay } from '../ui/readyOverlay.js';
import { showCenteredResultOverlay } from '../ui/centeredResultOverlay.js';

const LUXURY_IDS = new Set([
  'ford_mustang', 'porsche_911', 'ferrari_f40', 'mercedes_amg',
  'bmw_m3', 'lamborghini', 'lamborghini_diablo', 'dodge_challenger',
  'jaguar_ftype', 'audi_etron_gt_rs', 'lotus_esprit_v8',
]);
const MID_IDS = new Set([
  'vw_eos', 'audi_a4', 'bmw_e36', 'golf_gti', 'mercedes_190e',
  'jeep_wrangler', 'transporter', 'jaguar_xe', 'opel_corsa_b',
]);

export function getHijackTier(vehicleId) {
  if (LUXURY_IDS.has(vehicleId)) {
    return {
      label: 'LUXUS / SPORTWAGEN',
      pins: 5,
      wires: 5,
      pulses: 2,
      timeLimit: 18,
      pinTol: 0.145,
      arcSize: 0.44,
      speed: 3.45,
      alarmChance: 0.35,
      wantedAdd: 2,
    };
  }
  if (MID_IDS.has(vehicleId)) {
    return {
      label: 'MITTELKLASSE / SUV',
      pins: 4,
      wires: 4,
      pulses: 1,
      timeLimit: 20,
      pinTol: 0.18,
      arcSize: 0.54,
      speed: 2.95,
      alarmChance: 0.2,
      wantedAdd: 1,
    };
  }
  return {
    label: 'KLEINWAGEN / STADTMOBIL',
    pins: 3,
    wires: 3,
    pulses: 1,
    timeLimit: 22,
    pinTol: 0.22,
    arcSize: 0.64,
    speed: 2.45,
    alarmChance: 0.1,
    wantedAdd: 1,
  };
}

const WIRES = [
  { id: 1, name: 'GELB', color: '#facc15', dark: '#a16207' },
  { id: 2, name: 'BLAU', color: '#38bdf8', dark: '#0369a1' },
  { id: 3, name: 'GRÜN', color: '#4ade80', dark: '#15803d' },
  { id: 4, name: 'VIOLETT', color: '#c084fc', dark: '#6b21a8' },
];

export function launchCarHijackMini(container, player, vehicleDef, deps, onFinish) {
  const { sound, weaponsCatalog } = deps;
  const tier = getHijackTier(vehicleDef?.id);
  const gang = Array.isArray(player?.gangMembers) ? player.gangMembers : [];
  const hasZoran = gang.includes('fluchtfahrer');
  const hasBA = gang.includes('ba_baracus');
  const proBonus = hasZoran || hasBA;
  const hirn = player?.stats?.hirn ?? 50;
  const kraft = player?.stats?.kraft ?? 50;
  const wpnPower = weaponsCatalog?.[player?.equippedWeapon]?.combatPower ?? 10;

  const tolMult = 1 + (proBonus ? 0.22 : 0) + Math.max(0, hirn - 45) * 0.004;
  const pinTol = Math.min(0.32, tier.pinTol * tolMult);
  const arcSize = Math.min(1.15, tier.arcSize * tolMult);
  const resistReduction = Math.min(0.45, (kraft - 30) * 0.003 + (wpnPower >= 35 ? 0.18 : 0));

  const maxStrikes = proBonus ? 3 : 2;
  let strikesLeft = maxStrikes;
  let timer = tier.timeLimit + (proBonus ? 4 : 0);
  let phase = 1; // 1 = lock pins, 2 = ignition wires, 3 = tachometer start

  // Phase 1 state: brass lock pins
  const pinStates = Array.from({ length: tier.pins }, (_, i) => ({
    locked: false,
    y: 0,
    speed: 2.3 + i * 0.42 + Math.random() * 0.35,
    offset: Math.random() * Math.PI * 2,
    notchOffset: (Math.random() - 0.5) * 0.18,
  }));
  let pinIdx = 0;

  // Phase 2 state: wire sequence
  const wireSeq = [];
  for (let i = 0; i < tier.wires; i++) {
    let nxt = 1 + Math.floor(Math.random() * 4);
    if (i > 0 && nxt === wireSeq[i - 1]) nxt = (nxt % 4) + 1;
    wireSeq.push(nxt);
  }
  let wireIdx = 0;
  let sparkWire = 0;
  let sparkTimer = 0;

  // Phase 3 state: moving tachometer
  let pulseIdx = 0;
  let needleAng = -Math.PI / 2;
  let dir = 1;
  let targetStart = Math.random() * Math.PI * 2;
  let driftDir = 1;
  let lockoutStart = (targetStart + Math.PI) % (Math.PI * 2);

  let finished = false;
  let rafId = 0;
  let lastT = performance.now();
  let pinAnimNow = lastT;
  let flash = 0;
  let shake = 0;
  let phaseReady = null;
  let phaseReadyCount = 0;
  let statusMsg = 'Phase 1/3: Stift an der grünen Scherlinie setzen! [SPACE / ENTER / F]';

  const CW = 540;
  const CH = 330;
  const isDealershipHeist = Boolean(deps?.isDealershipHeist);
  const hasHostAbortBar = () => Boolean(container.closest('.modal-card')?.querySelector('.minigame-abort-bar'));
  const headerTitle = isDealershipHeist
    ? `🏎️ AUTOHAUS-COUP: ${vehicleDef?.shortName || 'Wagen'}`
    : `🚗 AUTO KNACKEN: ${(vehicleDef?.name || 'WAGEN').toUpperCase()}`;

  const hasHostAbort = hasHostAbortBar();
  const getBadges = () => [
    { icon: phase === 1 ? '🔓' : phase === 2 ? '⚡' : '🔥', label: `Phase ${phase}/3`, tone: 'amber' },
    { icon: '🔒', label: `${strikesLeft}/${maxStrikes}`, tone: strikesLeft <= 1 ? 'coral' : 'emerald' },
    { icon: '⏱️', label: `${timer.toFixed(1)}s`, tone: timer <= 5 ? 'coral' : 'dark' },
  ];

  container.innerHTML = '';
  const shell = mountComicStageShell(container, {
    title: headerTitle,
    subtitle: `${tier.label} · 3 Phasen (${tier.pins} Stifte → ${tier.wires} Kabel → ${tier.pulses}× Zündung)${proBonus ? ` · 🔧 ${hasZoran ? 'Zoran' : 'B.A.'}-Bonus!` : ''}`,
    badges: getBadges(),
    controlsHint: 'Phase 1: SPACE/F an Scherlinie · Phase 2: [1–4] Kabel brücken · Phase 3: SPACE/F im grünen Feld',
    accent: '#f59e0b',
    hasHostAbort,
    onAbort: () => {
      finished = true;
      completeOnce(makePayload(false, false, '', true));
    },
  });

  const abortBtn = shell.headerEl.querySelector('[data-plf-abort="1"]');
  if (!hasHostAbort && abortBtn) abortBtn.id = 'hj-cancel-btn';

  shell.stageEl.id = 'hj-modal-body';
  shell.stageEl.style.cssText = 'position:relative; display:flex; flex-direction:column; align-items:center; gap:10px; padding:14px; background:#0b1120;';
  shell.stageEl.innerHTML = `
    <span id="hj-strikes-tag" style="display:none;">🔒 ${strikesLeft}/${maxStrikes}</span>
    <span id="hj-timer-tag" style="display:none;">⏱️ ${timer.toFixed(1)}s</span>
    <div style="display:flex; gap:8px; width:100%; max-width:${CW}px; justify-content:space-between; font-size:12px; font-weight:800;">
      <span id="hj-p1" style="flex:1; text-align:center; padding:4px 8px; border-radius:6px; background:#f59e0b; color:#090d16;">1. 🔓 Türschloss</span>
      <span id="hj-p2" style="flex:1; text-align:center; padding:4px 8px; border-radius:6px; background:#1e293b; color:#94a3b8;">2. ⚡ Zündkabel</span>
      <span id="hj-p3" style="flex:1; text-align:center; padding:4px 8px; border-radius:6px; background:#1e293b; color:#94a3b8;">3. 🔥 Zündung</span>
    </div>
    <div id="hj-stage" style="position:relative; width:100%; max-width:540px; display:flex; justify-content:center;">
      <canvas id="hj-canvas" width="${CW}" height="${CH}" style="width:100%; max-width:${CW}px; border-radius:12px; border:3px solid #090d16; background:#0b1120; cursor:pointer;"></canvas>
    </div>
    <div id="hj-status" style="font-size:14px; font-weight:800; color:#fef08a; text-align:center; min-height:20px;">${statusMsg}</div>
    <div id="hj-controls" style="display:flex; gap:8px; flex-wrap:wrap; justify-content:center;">
      <button id="hj-hit-btn" class="btn btn-amber" style="padding:9px 22px; font-size:15px;">🔓 STIFT SETZEN [SPACE / F]</button>
      <div id="hj-wire-btns" style="display:none; gap:6px;">
        ${WIRES.map((w) => `<button class="btn hj-wire-btn" data-wire="${w.id}" style="padding:8px 14px; font-size:13.5px; border-color:${w.color}; color:${w.color};">[${w.id}] ${w.name}</button>`).join('')}
      </div>
    </div>
  `;

  const elModalBody = shell.stageEl;
  const stageEl = shell.stageEl.querySelector('#hj-stage');
  const canvas = shell.stageEl.querySelector('#hj-canvas');
  const ctx = canvas.getContext('2d');
  const elStrikes = shell.stageEl.querySelector('#hj-strikes-tag');
  const elTimer = shell.stageEl.querySelector('#hj-timer-tag');
  const elStatus = shell.stageEl.querySelector('#hj-status');
  const elHitBtn = shell.stageEl.querySelector('#hj-hit-btn');
  const elWireBtns = shell.stageEl.querySelector('#hj-wire-btns');
  const elP1 = shell.stageEl.querySelector('#hj-p1');
  const elP2 = shell.stageEl.querySelector('#hj-p2');
  const elP3 = shell.stageEl.querySelector('#hj-p3');

  let lastHijackBadgeKey = '';
  function syncTimerUi() {
    const tStr = timer.toFixed(1);
    if (elTimer) elTimer.textContent = `⏱️ ${tStr}s`;
    const key = `${phase}:${strikesLeft}:${tStr}`;
    if (key !== lastHijackBadgeKey) {
      lastHijackBadgeKey = key;
      shell.setBadges(getBadges());
    }
  }

  function showPhaseReady(phaseNum) {
    if (phaseReady) {
      phaseReady.destroy();
      phaseReady = null;
    }
    phaseReadyCount++;
    const configs = {
      1: {
        title: 'Türschloss knacken',
        badge: 'PHASE 1 / 3 · TÜRSCHLOSS',
        playerColor: '#f59e0b',
        playerLabel: 'Stifte an der grünen Scherlinie einrasten',
        controls: ['[SPACE / ENTER / F] wenn Stift grün leuchtet', 'Klick aufs Schloss möglich'],
        accentColor: '#f59e0b',
      },
      2: {
        title: 'Zündkabel überbrücken',
        badge: 'PHASE 2 / 3 · ZÜNDKABEL (+4,5s Bonus)',
        playerColor: '#38bdf8',
        playerLabel: 'Kabel in der oberen Farb-Reihenfolge brücken',
        controls: ['Tasten [1] [2] [3] [4] oder Kabel anklicken', 'Leuchtender Pfeil zeigt das nächste Kabel'],
        accentColor: '#38bdf8',
      },
      3: {
        title: 'Motor zünden!',
        badge: 'PHASE 3 / 3 · ZÜNDUNG (+4,0s Bonus)',
        playerColor: '#4ade80',
        playerLabel: 'Gelbe Nadel im GRÜNEN Feld stoppen!',
        controls: ['[SPACE / ENTER / F] bei grünem Feld drücken', '⚠️ Rote Sperrzone meiden!'],
        accentColor: '#4ade80',
      },
    };
    const cfg = configs[phaseNum];
    if (!cfg || !stageEl) return;
    phaseReady = mountReadyOverlay(stageEl, {
      ...cfg,
      onStart: () => {
        lastT = performance.now();
      },
    });
  }

  function syncPhaseUi() {
    elP1.style.background = phase === 1 ? '#f59e0b' : '#15803d';
    elP1.style.color = phase === 1 ? '#090d16' : '#f8fafc';
    elP2.style.background = phase === 2 ? '#38bdf8' : phase > 2 ? '#15803d' : '#1e293b';
    elP2.style.color = phase === 2 ? '#090d16' : phase > 2 ? '#f8fafc' : '#94a3b8';
    elP3.style.background = phase === 3 ? '#ef4444' : '#1e293b';
    elP3.style.color = phase === 3 ? '#fef08a' : '#94a3b8';
    elStrikes.textContent = `🔒 ${strikesLeft}/${maxStrikes}`;
    syncTimerUi();
    const cancelBtn = container.querySelector('#hj-cancel-btn');
    if (cancelBtn) cancelBtn.style.display = hasHostAbortBar() ? 'none' : 'inline-flex';
    const targetWire = phase === 2 && wireIdx < tier.wires ? wireSeq[wireIdx] : null;
    container.querySelectorAll('.hj-wire-btn').forEach((btn) => {
      const wid = Number(btn.dataset.wire);
      const w = WIRES[wid - 1];
      const isNext = wid === targetWire;
      btn.classList.toggle('kb-focus', isNext);
      if (isNext && w) {
        btn.style.borderColor = w.color;
        btn.style.boxShadow = `0 0 12px ${w.color}, 0 0 4px #fde047`;
        btn.style.background = 'rgba(15, 23, 42, 0.96)';
      } else {
        btn.style.borderColor = w ? w.color : '';
        btn.style.boxShadow = '';
        btn.style.background = '';
      }
    });
    if (phase === 1) {
      elHitBtn.style.display = 'inline-flex';
      elHitBtn.textContent = `🔓 STIFT ${pinIdx + 1}/${tier.pins} SETZEN [SPACE / F]`;
      elWireBtns.style.display = 'none';
    } else if (phase === 2) {
      elHitBtn.style.display = 'none';
      elWireBtns.style.display = 'flex';
    } else {
      elHitBtn.style.display = 'inline-flex';
      elHitBtn.textContent = `🔥 ZÜNDEN! (${pulseIdx + 1}/${tier.pulses}) [SPACE / F]`;
      elWireBtns.style.display = 'none';
    }
  }

  function inArc(ang, start, size) {
    const norm = (a) => ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    return norm(norm(ang) - norm(start)) <= size;
  }

  let exitDispatched = false;
  let finishPayload = null;
  let resultOverlay = null;
  let cleanedUp = false;

  function makePayload(success, triggerChase = false, reason = '', cancelled = false) {
    return {
      success,
      won: success,
      cancelled,
      reason,
      reasonIfCaught: reason,
      alarmTriggered: Boolean(triggerChase),
      triggerChase: Boolean(triggerChase),
      wantedAdd: tier.wantedAdd,
    };
  }

  function completeOnce(override = null) {
    if (exitDispatched) return;
    exitDispatched = true;
    const p = override || finishPayload || makePayload(false, false, '', true);
    cleanup();
    onFinish(p);
  }

  function finish(success, triggerChase = false, reason = '') {
    if (finished) return;
    finished = true;
    if (phaseReady) {
      phaseReady.destroy();
      phaseReady = null;
    }
    finishPayload = makePayload(success, triggerChase, reason, false);
    success ? sound?.lockPinSet?.() : sound?.siren?.();
    elStatus.textContent = reason;
    resultOverlay = showCenteredResultOverlay(elModalBody || stageEl || container, {
      won: success,
      stampText: success ? 'GEKNACKT!' : 'ALARM!',
      summaryHtml: reason || (success ? 'Fahrzeug erfolgreich geknackt!' : 'Der Alarm wurde ausgelöst!'),
      exitBtnId: 'hj-exit-btn',
      onExit: () => completeOnce(),
    });
  }

  function registerMistake(msg, penaltySec = 2.2) {
    strikesLeft = Math.max(0, strikesLeft - 1);
    timer = Math.max(0, timer - penaltySec);
    shake = 0.28;
    sound?.bump?.();
    elStatus.textContent = msg;
    syncPhaseUi();
    if (strikesLeft <= 0 || timer <= 0) {
      const foughtBack = Math.random() < Math.max(0.22, 0.55 - resistReduction);
      finish(
        false,
        tier.pins >= 5 && Math.random() < 0.5,
        foughtBack
          ? '💥 Der Fahrer wehrt sich und gibt Vollgas! (-12 Energie)'
          : '🚨 Wegfahrsperre ausgelöst – Alarm heult los! (+1 ⭐)'
      );
    }
  }

  function attemptPin() {
    if (finished || phaseReady?.isWaiting() || phase !== 1) return;
    const pin = pinStates[pinIdx];
    const aligned = Math.abs(pin.y - pin.notchOffset) <= pinTol;
    if (aligned) {
      pin.locked = true;
      pinIdx++;
      flash = 0.22;
      sound?.lockPinSet?.();
      if (pinIdx >= tier.pins) {
        phase = 2;
        timer += 4.5;
        elStatus.textContent = `Phase 2/3: Zündkabel-Sequenz [1–4] in Reihenfolge brücken! (+4,5s Bonus)`;
        syncPhaseUi();
        showPhaseReady(2);
        return;
      } else {
        elStatus.textContent = `✅ Stift ${pinIdx}/${tier.pins} eingerastet! Nächster Stift!`;
      }
      syncPhaseUi();
    } else {
      if (pinIdx > 0) {
        pinIdx--;
        pinStates[pinIdx].locked = false;
      }
      registerMistake(`❌ Verfehlt! Ein Stift rutscht zurück (-${2.2}s Alarm)!`, 2.2);
    }
  }

  function attemptWire(wireId) {
    if (finished || phaseReady?.isWaiting() || phase !== 2) return;
    sparkWire = wireId;
    sparkTimer = 0.26;
    if (wireSeq[wireIdx] === wireId) {
      wireIdx++;
      flash = 0.18;
      sound?.tone?.(420 + wireIdx * 110, 0.06, 'triangle', 0.09);
      if (wireIdx >= tier.wires) {
        phase = 3;
        timer += 4.0;
        needleAng = -Math.PI / 2;
        targetStart = Math.random() * Math.PI * 2;
        lockoutStart = (targetStart + Math.PI) % (Math.PI * 2);
        elStatus.textContent = `Phase 3/3: Im grünen Feld zünden – rote Sperrzone meiden! (+4,0s Bonus)`;
        syncPhaseUi();
        showPhaseReady(3);
        return;
      } else {
        elStatus.textContent = `⚡ Kabel ${wireIdx}/${tier.wires} gebrückt! Weiter!`;
      }
      syncPhaseUi();
    } else {
      registerMistake(`⚡ KURZSCHLUSS! Falsches Kabel! (-2.5s Alarm)`, 2.5);
    }
  }

  function attemptTach() {
    if (finished || phaseReady?.isWaiting() || phase !== 3) return;
    if (inArc(needleAng, targetStart, arcSize)) {
      pulseIdx++;
      flash = 0.28;
      sound?.cashRegister?.();
      if (pulseIdx >= tier.pulses) {
        const chase = Math.random() < Math.max(0.06, tier.alarmChance - resistReduction * 0.5);
        finish(
          true,
          chase,
          chase
            ? `✅ ${vehicleDef?.shortName || 'Wagen'} gestartet – 🚨 Alarmanlage heult los!`
            : `✅ ${vehicleDef?.shortName || 'Wagen'} blitzsauber geknackt & gestartet!`
        );
      } else {
        dir *= -1;
        targetStart = (targetStart + 2.2) % (Math.PI * 2);
        lockoutStart = (targetStart + Math.PI) % (Math.PI * 2);
        elStatus.textContent = `🔥 Erster Zündfunke sitzt! Noch ${tier.pulses - pulseIdx}× sauber treffen!`;
        syncPhaseUi();
      }
    } else {
      const hitLockout = inArc(needleAng, lockoutStart, 0.52);
      registerMistake(
        hitLockout ? '🛑 SPERRZONE getroffen! Motor blockiert! (-3.2s)' : '💨 Knapp daneben – Drehzahl verfehlt! (-2.5s)',
        hitLockout ? 3.2 : 2.5
      );
    }
  }

  function primaryAction() {
    if (phaseReady?.isWaiting()) return;
    if (phase === 1) attemptPin();
    else if (phase === 3) attemptTach();
  }

  const openAt = performance.now();
  const onKeyDown = (e) => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (finished) {
      if (e.key === 'Escape' && hasHostAbortBar()) return;
      if (e.key === 'Escape' || e.key === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        completeOnce();
      }
      return;
    }
    if (e.key === 'Escape') {
      if (hasHostAbortBar()) return;
      e.preventDefault();
      e.stopPropagation();
      finished = true;
      completeOnce(makePayload(false, false, '', true));
      return;
    }
    if (phaseReady?.isWaiting()) return;
    if (performance.now() - openAt < 180) return;
    if (phase === 2 && ['1', '2', '3', '4'].includes(k)) {
      e.preventDefault();
      e.stopPropagation();
      attemptWire(Number(k));
    } else if (e.code === 'Space' || e.key === 'Enter' || k === 'f') {
      e.preventDefault();
      e.stopPropagation();
      primaryAction();
    }
  };
  window.addEventListener('keydown', onKeyDown, true);
  elHitBtn?.addEventListener('click', primaryAction);
  container.querySelectorAll('.hj-wire-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (phaseReady?.isWaiting()) return;
      attemptWire(Number(btn.dataset.wire));
    });
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (phaseReady?.isWaiting()) return;
    if (phase !== 2) { primaryAction(); return; }
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * CW;
    const idx = Math.floor(((x - 52) / 114));
    if (idx >= 0 && idx < 4) attemptWire(idx + 1);
  });

  function drawPhase1(now) {
    // Detailed cutaway brass lock cylinder
    const cylX = 56, cylY = 64, cylW = CW - 112, cylH = 212;
    const brass = ctx.createLinearGradient(cylX, cylY, cylX, cylY + cylH);
    brass.addColorStop(0, '#fde68a');
    brass.addColorStop(0.5, '#d97706');
    brass.addColorStop(1, '#78350f');
    ctx.fillStyle = brass;
    ctx.strokeStyle = '#090d16'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(cylX, cylY, cylW, cylH, 16); ctx.fill(); ctx.stroke();

    // Inner steel plug housing
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.roundRect(cylX + 22, cylY + 18, cylW - 44, cylH - 36, 10); ctx.fill(); ctx.stroke();

    // Glowing green shear line band
    const shearY = cylY + cylH / 2 + 8;
    ctx.fillStyle = 'rgba(34,197,94,0.22)';
    ctx.fillRect(cylX + 24, shearY - 12, cylW - 48, 24);
    ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(cylX + 22, shearY); ctx.lineTo(cylX + cylW - 22, shearY); ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#4ade80'; ctx.font = 'bold 11px "JetBrains Mono", monospace'; ctx.textAlign = 'left';
    ctx.fillText('SCHERLINIE', cylX + 28, shearY - 16);

    // Draw pins
    const spacing = (cylW - 104) / Math.max(1, tier.pins);
    for (let i = 0; i < tier.pins; i++) {
      const p = pinStates[i];
      if (!p.locked && i === pinIdx) {
        p.y = Math.sin(now * 0.001 * p.speed + p.offset) * 0.72;
      } else if (!p.locked) {
        p.y = 0.55;
      }
      const px = cylX + 52 + i * spacing + spacing / 2;
      const pyOffset = (p.locked ? 0 : (p.y - p.notchOffset)) * 58;
      const isActive = i === pinIdx && !p.locked;
      const aligned = isActive && Math.abs(p.y - p.notchOffset) <= pinTol;

      // Pin shaft
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(px - 18, cylY + 24, 36, cylH - 48);

      // Coil spring at top
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let s = 0; s < 5; s++) {
        ctx.lineTo(px + (s % 2 === 0 ? -10 : 10), cylY + 28 + s * 8);
      }
      ctx.stroke();

      // Upper driver pin
      ctx.fillStyle = p.locked ? '#22c55e' : aligned ? '#86efac' : '#94a3b8';
      ctx.strokeStyle = '#090d16'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.roundRect(px - 13, shearY - 52 + pyOffset, 26, 48, 4); ctx.fill(); ctx.stroke();

      // Lower brass key pin
      ctx.fillStyle = p.locked ? '#4ade80' : isActive ? (aligned ? '#fde047' : '#f59e0b') : '#b45309';
      ctx.beginPath(); ctx.roundRect(px - 13, shearY + 4 + pyOffset, 26, 54, 4); ctx.fill(); ctx.stroke();

      // Alignment indicator LED below
      ctx.fillStyle = p.locked ? '#22c55e' : aligned ? '#fde047' : isActive ? '#ef4444' : '#334155';
      ctx.beginPath(); ctx.arc(px, cylY + cylH + 18, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    ctx.fillStyle = '#fde047'; ctx.font = '900 18px Bangers, Impact, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`🔓 STIFT ${Math.min(tier.pins, pinIdx + 1)} / ${tier.pins} – BEI GRÜNEM LICHT EINRASTEN!`, CW / 2, 34);
  }

  function drawPhase2(now) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Steering column interior + target spark code bar
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(38, 14, CW - 76, 56, 10); ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#94a3b8'; ctx.font = 'bold 11px "JetBrains Mono", monospace';
    ctx.fillText('ZÜND-SEQUENZ (TASTEN 1–4 ODER KABEL KLICKEN):', CW / 2, 28);

    const startX = CW / 2 - (tier.wires * 48) / 2;
    const pulse = 0.5 + 0.5 * Math.sin(now * 0.01);
    for (let i = 0; i < tier.wires; i++) {
      const wid = wireSeq[i];
      const w = WIRES[wid - 1];
      const done = i < wireIdx;
      const cur = i === wireIdx;
      const bx = startX + i * 48;
      const by = cur ? 35 : 38;
      ctx.save();
      if (cur) {
        ctx.shadowColor = '#fde047';
        ctx.shadowBlur = 8 + pulse * 8;
      }
      ctx.fillStyle = done ? '#15803d' : w.color;
      ctx.strokeStyle = cur ? '#fde047' : '#090d16';
      ctx.lineWidth = cur ? 3.5 : 2;
      ctx.beginPath(); ctx.roundRect(bx, by, 38, 25, 6); ctx.fill(); ctx.stroke();
      ctx.restore();

      ctx.fillStyle = done ? '#f8fafc' : '#090d16';
      ctx.font = '900 14px "JetBrains Mono", monospace';
      ctx.fillText(done ? '✓' : String(wid), bx + 19, by + 13);
    }

    const targetWid = wireIdx < tier.wires ? wireSeq[wireIdx] : null;
    const tyTop = 140;
    const tyBot = 294;

    // 4 thick insulated ignition wires
    for (let i = 0; i < 4; i++) {
      const w = WIRES[i];
      const wx = 108 + i * 108;
      const isSpark = sparkTimer > 0 && sparkWire === w.id;
      const isTarget = w.id === targetWid;

      // Cable shadow
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 22; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(wx + 4, tyTop + 4); ctx.bezierCurveTo(wx - 16, 200, wx + 22, 238, wx + 4, tyBot + 4); ctx.stroke();
      // Comic ink outline
      ctx.strokeStyle = '#090d16'; ctx.lineWidth = 20;
      ctx.beginPath(); ctx.moveTo(wx, tyTop); ctx.bezierCurveTo(wx - 20, 196, wx + 18, 234, wx, tyBot); ctx.stroke();
      // Colored insulation (glows when active target)
      ctx.save();
      if (isTarget) {
        ctx.shadowColor = w.color;
        ctx.shadowBlur = 10 + pulse * 8;
      }
      ctx.strokeStyle = isSpark ? '#fef08a' : w.color; ctx.lineWidth = 13;
      ctx.beginPath(); ctx.moveTo(wx, tyTop); ctx.bezierCurveTo(wx - 20, 196, wx + 18, 234, wx, tyBot); ctx.stroke();
      ctx.restore();

      // Terminal connector blocks
      for (const ty of [tyTop, tyBot]) {
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = isTarget ? '#fde047' : '#090d16';
        ctx.lineWidth = isTarget ? 3 : 2.5;
        ctx.beginPath(); ctx.roundRect(wx - 24, ty - 14, 48, 28, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = w.color;
        ctx.font = '900 13px "JetBrains Mono", monospace';
        ctx.fillText(ty === tyTop ? `[${w.id}]` : w.name.slice(0, 4), wx, ty + 1);
      }

      // Animated golden downward arrow + [WID] badge directly above active target wire
      if (isTarget) {
        const bob = Math.sin(now * 0.008) * 2.5;
        const badgeY = 85 + bob;
        ctx.save();
        ctx.shadowColor = '#fde047';
        ctx.shadowBlur = 10 + pulse * 6;
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(wx - 21, badgeY - 11, 42, 22, 7);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(wx - 6, badgeY + 11);
        ctx.lineTo(wx + 6, badgeY + 11);
        ctx.lineTo(wx + 6, badgeY + 20);
        ctx.lineTo(wx + 14, badgeY + 20);
        ctx.lineTo(wx, badgeY + 36);
        ctx.lineTo(wx - 14, badgeY + 20);
        ctx.lineTo(wx - 6, badgeY + 20);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = '#090d16';
        ctx.font = '900 13px "JetBrains Mono", monospace';
        ctx.fillText(`[${w.id}]`, wx, badgeY + 0.5);
      }

      if (isSpark) {
        for (let s = 0; s < 7; s++) {
          const sa = now * 0.02 + s * 0.9;
          ctx.fillStyle = s % 2 === 0 ? '#fef08a' : '#ef4444';
          ctx.beginPath(); ctx.arc(wx + Math.cos(sa) * 24, 217 + Math.sin(sa) * 24, 4, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  function drawPhase3(dt) {
    // Slowly drifting sweet-spot & red lockout zone!
    const driftSpeed = tier.pulses >= 2 ? 0.85 : 0.45;
    targetStart += driftDir * driftSpeed * dt;
    lockoutStart = (targetStart + Math.PI) % (Math.PI * 2);
    needleAng += dir * (tier.speed + pulseIdx * 0.55) * dt;

    const cx = CW / 2, cy = CH / 2 + 8, R = 104;

    const bezel = ctx.createLinearGradient(cx - R - 18, cy - R - 18, cx + R + 18, cy + R + 18);
    bezel.addColorStop(0, '#e2e8f0'); bezel.addColorStop(0.5, '#475569'); bezel.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = bezel; ctx.strokeStyle = '#090d16'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(cx, cy, R + 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 28;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 22;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();

    // Red immobilizer lockout zone
    ctx.save();
    ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 20;
    ctx.beginPath(); ctx.arc(cx, cy, R, lockoutStart, lockoutStart + 0.52); ctx.stroke();
    ctx.restore();

    // Glowing green moving sweet-spot arc
    ctx.save();
    ctx.shadowColor = '#22c55e'; ctx.shadowBlur = 12;
    ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 20;
    ctx.beginPath(); ctx.arc(cx, cy, R, targetStart, targetStart + arcSize); ctx.stroke();
    ctx.restore();

    // Needle
    const nx = cx + Math.cos(needleAng) * (R + 16), ny = cy + Math.sin(needleAng) * (R + 16);
    ctx.strokeStyle = '#090d16'; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(nx, ny); ctx.stroke();
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(nx, ny); ctx.stroke();

    // Center badge
    ctx.fillStyle = '#0f172a'; ctx.strokeStyle = flash > 0 ? '#4ade80' : '#fbbf24'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, 62, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.font = '34px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(vehicleDef?.emoji || '🚗', cx, cy - 10);
    ctx.fillStyle = '#fde047'; ctx.font = 'bold 12px "JetBrains Mono", monospace';
    ctx.fillText(`ZÜND ${pulseIdx + 1}/${tier.pulses}`, cx, cy + 28);

    ctx.fillStyle = '#fde047'; ctx.font = '900 18px Bangers, Impact, sans-serif';
    ctx.fillText('🔥 GRÜN TREFFEN – ROT MEIDEN!', CW / 2, 26);
  }

  function render(now) {
    if (finished) return;
    const waiting = Boolean(phaseReady?.isWaiting());
    const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000));
    lastT = now;

    if (!waiting) {
      pinAnimNow += dt * 1000;
      timer = Math.max(0, timer - dt);
      syncTimerUi();
      if (timer <= 0) {
        finish(false, tier.pins >= 5, '🚨 Zeit abgelaufen – Sirene heult los! (+1 ⭐)');
        return;
      }
      if (flash > 0) flash = Math.max(0, flash - dt);
      if (shake > 0) shake = Math.max(0, shake - dt);
      if (sparkTimer > 0) sparkTimer = Math.max(0, sparkTimer - dt);
    }

    ctx.save();
    if (!waiting && shake > 0) {
      ctx.translate((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 7);
    }
    const bg = ctx.createRadialGradient(CW / 2, CH / 2, 20, CW / 2, CH / 2, 280);
    bg.addColorStop(0, flash > 0 ? '#14532d' : '#1e293b');
    bg.addColorStop(1, '#070b14');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CW, CH);

    ctx.fillStyle = 'rgba(148,163,184,0.09)';
    for (let gx = 16; gx < CW; gx += 24) {
      for (let gy = 16; gy < CH; gy += 24) ctx.fillRect(gx, gy, 2, 2);
    }

    if (phase === 1) drawPhase1(pinAnimNow);
    else if (phase === 2) drawPhase2(now);
    else drawPhase3(waiting ? 0 : dt);
    ctx.restore();

    rafId = requestAnimationFrame(render);
  }

  const forceFinish = (ok = true) => finish(ok, false, ok ? 'Test-Knack erfolgreich!' : 'Test-Alarm!');

  window.__PLF_HIJACK_STATE__ = () => ({
    vehicleId: vehicleDef?.id,
    phase,
    timer: Number(timer.toFixed(1)),
    strikesLeft,
    maxStrikes,
    pinIdx,
    pinsTotal: tier.pins,
    wireIdx,
    wiresTotal: tier.wires,
    nextWire: wireSeq[wireIdx] ?? null,
    pulseIdx,
    pulsesTotal: tier.pulses,
    tier: tier.label,
    isDealershipHeist,
    finished,
    hasExitBtn: Boolean(container.querySelector('#hj-exit-btn')),
    readyWaiting: Boolean(phaseReady?.isWaiting()),
    phaseReadyCount,
    forceFinish,
  });
  window.__PLF_HIJACK_FORCE_END__ = forceFinish;

  syncPhaseUi();
  showPhaseReady(1);
  render(performance.now());

  function cleanup() {
    if (cleanedUp) return;
    cleanedUp = true;
    if (phaseReady) {
      phaseReady.destroy();
      phaseReady = null;
    }
    if (resultOverlay) {
      resultOverlay.destroy();
      resultOverlay = null;
    }
    cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown, true);
    if (document.activeElement && container.contains(document.activeElement) && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
    shell.destroy();
  }
  return cleanup;
}
