// Project Love Fighter v1.3 – Tiered Car Hijacking Mini-Challenge (Crime-Fighter meets GTA)

const LUXURY_IDS = new Set(['ford_mustang', 'porsche_911', 'ferrari_f40', 'mercedes_amg', 'bmw_m3', 'lamborghini']);
const MID_IDS = new Set(['vw_eos', 'audi_a4', 'bmw_e36', 'golf_gti', 'mercedes_190e', 'jeep_wrangler', 'transporter']);

export function getHijackTier(vehicleId) {
  if (LUXURY_IDS.has(vehicleId)) {
    return { rings: 3, label: 'LUXUS / SPORTWAGEN', speed: 3.1, baseArc: 0.68, alarmChance: 0.35, wantedAdd: 2 };
  }
  if (MID_IDS.has(vehicleId)) {
    return { rings: 2, label: 'MITTELKLASSE / SUV', speed: 2.55, baseArc: 0.84, alarmChance: 0.2, wantedAdd: 1 };
  }
  return { rings: 1, label: 'KLEINWAGEN / STADTMOBIL', speed: 2.1, baseArc: 1.02, alarmChance: 0.1, wantedAdd: 1 };
}

export function launchCarHijackMini(container, player, vehicleDef, deps, onFinish) {
  const { sound, weaponsCatalog } = deps;
  const tier = getHijackTier(vehicleDef?.id);
  const hasZoran = Array.isArray(player?.gangMembers) && player.gangMembers.includes('fluchtfahrer');
  const hirn = player?.stats?.hirn ?? 50;
  const kraft = player?.stats?.kraft ?? 50;
  const wpnPower = weaponsCatalog?.[player?.equippedWeapon]?.combatPower ?? 10;

  // Higher Hirn or Zoran widens the green sweet-spot arc significantly!
  const arcSize = Math.min(1.65, tier.baseArc + (hasZoran ? 0.36 : 0) + Math.max(0, hirn - 40) * 0.0055);
  const resistReduction = Math.min(0.45, (kraft - 30) * 0.003 + (wpnPower >= 35 ? 0.18 : 0));

  let step = 0;
  let needleAng = -Math.PI / 2;
  let dir = 1;
  let targetStart = Math.random() * Math.PI * 2;
  let finished = false;
  let rafId = 0;
  let lastT = performance.now();
  let statusMsg = `Stufe 1/${tier.rings}: ${tier.rings === 1 ? 'Tür aufreißen & starten!' : 'Fahrer überrumpeln!'}`;
  let flash = 0;

  const CW = 440;
  const CH = 290;

  container.innerHTML = `
    <div class="modal-header" style="padding:10px 16px; border-bottom:3px solid #f59e0b;">
      <div>
        <h2 style="font-size:21px; color:#fbbf24; margin:0;">🚗 AUTO KAPERN: ${(vehicleDef?.name || 'WAGEN').toUpperCase()}</h2>
        <span style="font-size:12px; color:#cbd5e1;">${tier.label} · ${tier.rings} Timing-Ring${tier.rings > 1 ? 'e' : ''}${hasZoran ? ' · 🔧 Zoran-Bonus aktiv!' : ''}</span>
      </div>
      <span class="action-tag" id="hj-step-tag">1 / ${tier.rings}</span>
    </div>
    <div class="modal-body" style="align-items:center; gap:10px; padding:14px;">
      <canvas id="hj-canvas" width="${CW}" height="${CH}" style="width:100%; max-width:${CW}px; border-radius:12px; border:3px solid #0f172a; background:#0b1120;"></canvas>
      <div id="hj-status" style="font-size:14.5px; font-weight:800; color:#fef08a; text-align:center;">${statusMsg}</div>
      <div style="display:flex; gap:10px;">
        <button id="hj-hit-btn" class="btn btn-amber" style="padding:10px 26px; font-size:16px;">⚡ ZUGRIFF! [SPACE / ENTER / F]</button>
        <button id="hj-cancel-btn" class="btn" style="padding:10px 16px; font-size:14px;">✕ Abbrechen [ESC]</button>
      </div>
    </div>
  `;

  const canvas = container.querySelector('#hj-canvas');
  const ctx = canvas.getContext('2d');
  const elStep = container.querySelector('#hj-step-tag');
  const elStatus = container.querySelector('#hj-status');

  function inArc(ang, start, size) {
    const norm = (a) => ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const a = norm(ang);
    const s = norm(start);
    const diff = norm(a - s);
    return diff <= size;
  }

  function finish(success, triggerChase = false, reason = '') {
    if (finished) return;
    finished = true;
    success ? sound?.lockPinSet?.() : sound?.siren?.();
    elStatus.textContent = reason;
    setTimeout(() => {
      cleanup();
      onFinish({ success, triggerChase, wantedAdd: tier.wantedAdd, reason });
    }, 680);
  }

  function attemptHit() {
    if (finished) return;
    if (inArc(needleAng, targetStart, arcSize)) {
      step++;
      flash = 0.25;
      sound?.cashRegister?.();
      if (step >= tier.rings) {
        // Small dynamic check whether alarm triggers a chase anyway on luxury cars
        const resistRoll = Math.random();
        const chase = resistRoll < Math.max(0.05, tier.alarmChance - resistReduction * 0.5);
        finish(
          true,
          chase,
          chase
            ? `✅ ${vehicleDef?.shortName || 'Wagen'} gekapert – 🚨 Alarmanlage heult los!`
            : `✅ ${vehicleDef?.shortName || 'Wagen'} blitzsauber gekapert!`
        );
      } else {
        dir *= -1;
        targetStart = Math.random() * Math.PI * 2;
        elStep.textContent = `${step + 1} / ${tier.rings}`;
        statusMsg = step === 1 ? `Stufe ${step + 1}/${tier.rings}: Wegfahrsperre kurzschließen!` : `Stufe ${step + 1}/${tier.rings}: Alarmanlage überbrücken!`;
        elStatus.textContent = statusMsg;
      }
    } else {
      sound?.bump?.();
      const foughtBack = Math.random() < Math.max(0.2, 0.55 - resistReduction);
      finish(
        false,
        tier.rings >= 3 && Math.random() < 0.45,
        foughtBack
          ? '💥 Der Fahrer wehrt sich und gibt Vollgas! (-12 Energie)'
          : '🚨 Alarm ausgelöst – der Wagen ist entwischt! (+1 ⭐)'
      );
    }
  }

  const openAt = performance.now();
  const onKeyDown = (e) => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (e.code === 'Space' || e.key === 'Enter' || k === 'f') {
      e.preventDefault();
      e.stopPropagation();
      if (performance.now() - openAt < 180) return;
      attemptHit();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (!finished) {
        finished = true;
        cleanup();
        onFinish({ cancelled: true, success: false });
      }
    }
  };
  window.addEventListener('keydown', onKeyDown, true);
  container.querySelector('#hj-hit-btn')?.addEventListener('click', attemptHit);
  container.querySelector('#hj-cancel-btn')?.addEventListener('click', () => {
    if (!finished) {
      finished = true;
      cleanup();
      onFinish({ cancelled: true, success: false });
    }
  });

  function render(now) {
    if (finished) return;
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    const spd = tier.speed + step * 0.65;
    needleAng += dir * spd * dt;
    if (flash > 0) flash -= dt;

    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, CW, CH);

    const cx = CW / 2;
    const cy = CH / 2;
    const R = 92;

    // Outer glow ring
    ctx.strokeStyle = flash > 0 ? '#4ade80' : '#1e293b';
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();

    // Green sweet-spot arc
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.arc(cx, cy, R, targetStart, targetStart + arcSize);
    ctx.stroke();

    // Moving needle
    const nx = cx + Math.cos(needleAng) * (R + 18);
    const ny = cy + Math.sin(needleAng) * (R + 18);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(needleAng) * (R - 24), cy + Math.sin(needleAng) * (R - 24));
    ctx.lineTo(nx, ny);
    ctx.stroke();

    // Center badge
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(cx, cy, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(vehicleDef?.emoji || '🚗', cx, cy - 8);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px "JetBrains Mono", monospace';
    ctx.fillText(`Ring ${step + 1}/${tier.rings}`, cx, cy + 28);

    // Step dots
    for (let i = 0; i < tier.rings; i++) {
      ctx.fillStyle = i < step ? '#22c55e' : '#334155';
      ctx.beginPath();
      ctx.arc(cx + (i - (tier.rings - 1) / 2) * 28, CH - 24, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    rafId = requestAnimationFrame(render);
  }
  rafId = requestAnimationFrame(render);

  function cleanup() {
    cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown, true);
  }

  return cleanup;
}
