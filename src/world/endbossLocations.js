// Project Love Fighter V2 – Endboss Locations (Helmuts Polarlicht-Hütte & Werners Satelliten-Hof)

export const ENDBOSS_THRESHOLD = 80;

export const ENDBOSS_BUILDINGS = [
  {
    id: 'helmut_huette',
    name: 'IKEA-Filiale',
    shortLabel: 'IKEA-Filiale',
    emoji: '🛋️',
    district: 'Nordwest-Plateau',
    archRegion: 'munich',
    tileX: 3,
    tileY: 2,
    roofColor: '#0058a3',
    wallColor: '#0058a3',
    accentColor: '#ffdb00',
    npcName: 'Helmut',
    npcPortrait: 'helmut',
    introProllo: '„Ab zwei Fähigkeiten auf 80 wartet Helmut draußen vor dem Eingang: Zeit für nen IKEA Einkauf!“',
    introMausi: '„Helmut winkt schon vor dem gelb-blauen Eingang – bereit für das große IKEA-Abenteuer?“',
  },
  {
    id: 'werner_hof',
    name: 'Werners Hof',
    shortLabel: 'Werners Hof',
    emoji: '📡',
    district: 'Allhartsmais',
    archRegion: 'forest',
    tileX: 35,
    tileY: 3,
    roofColor: '#78350f',
    wallColor: '#fef3c7',
    accentColor: '#38bdf8',
    npcName: 'Werner',
    npcPortrait: 'werner',
    introProllo: '„Aluhut sitzt, Werner schlurft durchs Haus – Zeit für einen Streich in Allhartsmais!“',
    introMausi: '„Beobachten, schleichen, Streiche kombinieren – bring Werner in seinem Haus zur Weißglut!“',
  },
];

export function isEndbossBuilding(buildingId) {
  return buildingId === 'helmut_huette' || buildingId === 'werner_hof';
}

export function getEndbossUnlockStatus(player) {
  const stats = player?.stats || {};
  const details = [
    {
      key: 'kraft',
      label: 'Kraft',
      icon: '💪',
      value: Math.round(stats.kraft || 0),
      met: (stats.kraft || 0) >= ENDBOSS_THRESHOLD,
      trainBuildingId: 'mcfit',
      trainLabel: 'McFit',
    },
    {
      key: 'hirn',
      label: 'Hirn',
      icon: '🧠',
      value: Math.round(stats.hirn || 0),
      met: (stats.hirn || 0) >= ENDBOSS_THRESHOLD,
      trainBuildingId: 'tum',
      trainLabel: 'TUM',
    },
    {
      key: 'charme',
      label: 'Charme',
      icon: '✨',
      value: Math.round(stats.charme || 0),
      met: (stats.charme || 0) >= ENDBOSS_THRESHOLD,
      trainBuildingId: 'ayahuasca',
      trainLabel: 'Retreat',
    },
  ];
  const qualifiedCount = details.filter((d) => d.met).length;
  const unlocked = qualifiedCount >= 2;
  const missing = Math.max(0, 2 - qualifiedCount);
  const statusText = unlocked
    ? `👑 Freigeschaltet! (${qualifiedCount}/3 Werte ≥ ${ENDBOSS_THRESHOLD})`
    : `🔒 Noch ${missing} Wert${missing === 1 ? '' : 'e'} auf ${ENDBOSS_THRESHOLD} bringen (${qualifiedCount}/2 erreicht)`;

  return {
    unlocked,
    qualifiedCount,
    threshold: ENDBOSS_THRESHOLD,
    details,
    statusText,
  };
}

export function getEndbossPillLabel(buildingId, player) {
  const { unlocked } = getEndbossUnlockStatus(player);
  if (buildingId === 'helmut_huette') {
    return unlocked ? '🛋️ IKEA · Helmut!' : '🔒 IKEA · 2×80';
  }
  if (buildingId === 'werner_hof') {
    return unlocked ? '👑 Werners Hof!' : '🔒 Werners Hof · 2×80';
  }
  return unlocked ? '👑 Finale FREI!' : '🔒 Finale · 2×80';
}

function drawRoundedRect(ctx, roundRectFn, x, y, w, h, r) {
  if (typeof roundRectFn === 'function') {
    roundRectFn(ctx, x, y, w, h, r);
  } else {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }
}

export function drawEndbossGround(ctx, x, y, buildingId, ink, roundRectFn) {
  const stroke = ink || '#0f172a';
  const cx = x + 70;
  const cy = y + 70;
  ctx.save();

  if (buildingId === 'helmut_huette') {
    // Crisp snowy summit clearing with subtle aurora tint
    ctx.fillStyle = '#dbeafe';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.6;
    drawRoundedRect(ctx, roundRectFn, x + 6, y + 8, 128, 124, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 56, 48, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle snow-cleared stone path
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.6;
    for (const [sx, sy, rx, ry] of [
      [cx - 4, y + 108, 10, 5.5],
      [cx + 6, y + 119, 9, 5],
      [cx - 2, y + 128, 8, 4.5],
    ]) {
      ctx.beginPath();
      ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    // Bavarian forest courtyard with gravel drive
    ctx.fillStyle = '#84cc16';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.6;
    drawRoundedRect(ctx, roundRectFn, x + 6, y + 8, 128, 124, 20);
    ctx.fill();
    ctx.stroke();

    // Warm cobblestone yard
    ctx.fillStyle = '#e7e5e4';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, roundRectFn, x + 18, y + 26, 104, 92, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#d6d3d1';
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 5; c++) {
        ctx.fillRect(x + 26 + c * 18 + (r % 2) * 6, y + 86 + r * 10, 10, 5);
      }
    }
  }

  ctx.restore();
}

export function drawEndbossBuilding(ctx, x, y, buildingId, ink, roundRectFn, t = 0) {
  const stroke = ink || '#0f172a';
  const time = Number.isFinite(t) ? t : 0;
  const cx = x + 70;
  ctx.save();

  if (buildingId === 'helmut_huette') {
    // Aurora ribbon behind cabin roof
    const wave = Math.sin(time * 0.0025 + time * 1.4) * 5;
    ctx.save();
    const aur = ctx.createLinearGradient(x + 12, y + 10, x + 128, y + 40);
    aur.addColorStop(0, 'rgba(52, 211, 153, 0.55)');
    aur.addColorStop(0.5, 'rgba(56, 189, 248, 0.5)');
    aur.addColorStop(1, 'rgba(167, 139, 250, 0.45)');
    ctx.fillStyle = aur;
    ctx.beginPath();
    ctx.moveTo(x + 14, y + 36);
    ctx.quadraticCurveTo(x + 48, y + 6 + wave, x + 78, y + 24 - wave * 0.5);
    ctx.quadraticCurveTo(x + 108, y + 38 + wave, x + 126, y + 16);
    ctx.lineTo(x + 126, y + 44);
    ctx.lineTo(x + 14, y + 44);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Little snowy pines
    for (const [px, py] of [
      [x + 22, y + 92],
      [x + 118, y + 90],
    ]) {
      ctx.fillStyle = '#065f46';
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, py - 24);
      ctx.lineTo(px + 12, py);
      ctx.lineTo(px - 12, py);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(px, py - 24);
      ctx.lineTo(px + 6, py - 12);
      ctx.lineTo(px - 6, py - 12);
      ctx.closePath();
      ctx.fill();
    }

    // Drop shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
    drawRoundedRect(ctx, roundRectFn, x + 32, y + 58, 82, 46, 8);
    ctx.fill();

    // Timber log cabin base
    ctx.fillStyle = '#92400e';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.8;
    drawRoundedRect(ctx, roundRectFn, x + 28, y + 56, 84, 46, 6);
    ctx.fill();
    ctx.stroke();

    // Horizontal log lines
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 1.6;
    for (let ly = 64; ly <= 96; ly += 8) {
      ctx.beginPath();
      ctx.moveTo(x + 29, y + ly);
      ctx.lineTo(x + 111, y + ly);
      ctx.stroke();
    }

    // Heavy wooden door
    ctx.fillStyle = '#78350f';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.2;
    drawRoundedRect(ctx, roundRectFn, cx - 10, y + 74, 20, 28, 4);
    ctx.fill();
    ctx.stroke();

    // Warm fireplace windows
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.fillRect(x + 38, y + 70, 14, 14);
    ctx.strokeRect(x + 38, y + 70, 14, 14);
    ctx.fillRect(x + 88, y + 70, 14, 14);
    ctx.strokeRect(x + 88, y + 70, 14, 14);

    // Chimney
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.2;
    ctx.fillRect(x + 92, y + 26, 12, 22);
    ctx.strokeRect(x + 92, y + 26, 12, 22);

    // Snowy deep-blue pitched roof
    ctx.fillStyle = '#1e3a8a';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, y + 22);
    ctx.lineTo(x + 118, y + 60);
    ctx.lineTo(x + 22, y + 60);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Snow cap on roof
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(cx, y + 24);
    ctx.lineTo(x + 96, y + 46);
    ctx.quadraticCurveTo(cx, y + 52, x + 44, y + 46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing golden lantern above door
    const glow = 0.65 + 0.35 * Math.sin(time * 0.006 + time * 3.0);
    ctx.fillStyle = `rgba(251, 191, 36, ${glow.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(cx, y + 66, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, y + 66, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Drop shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
    drawRoundedRect(ctx, roundRectFn, x + 28, y + 54, 88, 50, 8);
    ctx.fill();

    // Cream Bavarian farmstead walls
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.8;
    drawRoundedRect(ctx, roundRectFn, x + 24, y + 52, 92, 50, 6);
    ctx.fill();
    ctx.stroke();

    // Timber cross-beam accent
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x + 25, y + 74);
    ctx.lineTo(x + 115, y + 74);
    ctx.stroke();

    // Blue-and-white Bavarian diamond emblem on gable
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.6;
    ctx.fillRect(x + 34, y + 60, 14, 10);
    ctx.strokeRect(x + 34, y + 60, 14, 10);
    ctx.fillRect(x + 92, y + 60, 14, 10);
    ctx.strokeRect(x + 92, y + 60, 14, 10);

    // Barn double door
    ctx.fillStyle = '#92400e';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.4;
    drawRoundedRect(ctx, roundRectFn, cx - 14, y + 76, 28, 26, 4);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, y + 76);
    ctx.lineTo(cx, y + 102);
    ctx.stroke();

    // Windows
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(x + 34, y + 81, 14, 12);
    ctx.strokeRect(x + 34, y + 81, 14, 12);
    ctx.fillRect(x + 92, y + 81, 14, 12);
    ctx.strokeRect(x + 92, y + 81, 14, 12);

    // Warm brown shingled roof
    ctx.fillStyle = '#78350f';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, y + 26);
    ctx.lineTo(x + 124, y + 58);
    ctx.lineTo(x + 16, y + 58);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Animated glowing satellite dish on rooftop!
    const dishAngle = Math.sin(time * 0.002 + time * 1.5) * 0.32;
    ctx.save();
    ctx.translate(x + 92, y + 36);
    // Mounting mast
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.fillRect(-3, -2, 6, 16);
    ctx.strokeRect(-3, -2, 6, 16);

    ctx.rotate(dishAngle);
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, -6, 17, Math.PI * 0.9, Math.PI * 2.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Signal horn
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(0, -21, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pulsing signal arcs
    const pulse = (Math.sin(time * 0.007 + time * 3.5) + 1) * 0.5;
    ctx.strokeStyle = `rgba(56, 189, 248, ${(0.4 + pulse * 0.6).toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -21, 8 + pulse * 6, -Math.PI * 0.8, -Math.PI * 0.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -21, 14 + pulse * 6, -Math.PI * 0.8, -Math.PI * 0.2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

export function buildEndbossModalHtml(buildingId, player, portraits = {}) {
  const bDef =
    ENDBOSS_BUILDINGS.find((b) => b.id === buildingId) || ENDBOSS_BUILDINGS[0];
  const status = getEndbossUnlockStatus(player);
  const portraitSrc = portraits?.[bDef.npcPortrait] || '';
  const accent = bDef.accentColor || '#fbbf24';
  const isHelmut = bDef.id === 'helmut_huette';
  const headerBg = isHelmut
    ? 'linear-gradient(90deg, #0c1445, #1e3a8a)'
    : 'linear-gradient(90deg, #431407, #78350f)';

  const rowsHtml = status.details
    .map((d) => {
      const pct = Math.min(100, Math.round((d.value / status.threshold) * 100));
      const barColor = d.met ? '#22c55e' : '#f59e0b';
      const badge = d.met
        ? `<span style="color:#4ade80; font-weight:800;">✅ ${d.value}/${status.threshold}</span>`
        : `<span style="color:#fde68a; font-weight:800;">${d.value}/${status.threshold}</span>`;
      return `
        <div style="display:flex; align-items:center; gap:10px; background:rgba(15,23,42,0.85); border:2px solid ${d.met ? '#22c55e' : '#334155'}; border-radius:10px; padding:10px 12px;">
          <div style="font-size:20px; width:28px; text-align:center;">${d.icon}</div>
          <div style="flex:1; min-width:0;">
            <div style="display:flex; justify-content:space-between; font-size:13.5px; margin-bottom:5px; color:#f8fafc;">
              <strong>${d.label}</strong>
              ${badge}
            </div>
            <div style="height:9px; background:#020617; border-radius:99px; overflow:hidden; border:1px solid #334155;">
              <div style="height:100%; width:${pct}%; background:${barColor}; transition:width 0.2s;"></div>
            </div>
          </div>
          <button type="button" class="btn" data-endboss-gps="${d.trainBuildingId}" style="padding:6px 10px; font-size:12px; white-space:nowrap;">
            📍 ${d.trainLabel}
          </button>
        </div>
      `;
    })
    .join('');

  return `
    <div class="modal-header" style="padding:12px 16px; background:${headerBg}; border-bottom:3px solid ${accent};">
      <div style="display:flex; align-items:center; gap:12px;">
        ${
          portraitSrc
            ? `<img src="${portraitSrc}" alt="${bDef.npcName}" style="width:52px; height:52px; border-radius:50%; border:3px solid ${accent}; object-fit:cover;" />`
            : `<div style="font-size:34px;">${bDef.emoji}</div>`
        }
        <div>
          <h2 style="font-size:21px; color:${accent}; margin:0;">${bDef.emoji} ${bDef.name}</h2>
          <div style="font-size:12.5px; color:#e2e8f0;">${bDef.district} · ${status.statusText}</div>
        </div>
      </div>
      <span class="action-tag" style="background:${status.unlocked ? '#22c55e' : accent}; color:#0f172a;">
        ${status.unlocked ? 'BEREIT' : 'GESPERRT'}
      </span>
    </div>
    <div class="modal-body" style="padding:16px; gap:12px; background:#0f172a; color:#f8fafc;">
      <div style="background:rgba(30,41,59,0.85); border-left:4px solid ${accent}; padding:10px 14px; border-radius:8px; font-size:14px; line-height:1.45; color:#f1f5f9;">
        ${bDef.introProllo}
      </div>
      <div style="font-size:13px; color:#94a3b8; font-weight:700; text-transform:uppercase; letter-spacing:0.5px;">
        Voraussetzung: Mindestens 2 von 3 Werten auf ${status.threshold}+
      </div>
      <div style="display:flex; flex-direction:column; gap:8px;">
        ${rowsHtml}
      </div>
      <div style="display:flex; gap:10px; flex-wrap:wrap; justify-content:space-between; align-items:center; margin-top:6px;">
        ${
          status.unlocked
            ? `<button type="button" id="endboss-start-btn" class="btn btn-amber" style="padding:11px 20px; font-size:15px; font-weight:800;">🏆 Finale starten! (+2.500 ❤️)</button>`
            : `<button type="button" id="endboss-start-btn" class="btn" disabled style="padding:11px 20px; font-size:14px; opacity:0.55; cursor:not-allowed;">🔒 Noch gesperrt (2× ${status.threshold} nötig)</button>`
        }
        <button type="button" id="endboss-exit-btn" data-plf-finish-exit="1" class="btn" style="padding:10px 16px; font-size:14px;">🚪 EXIT / Zurück [ESC]</button>
      </div>
      <div style="font-size:11.5px; color:#94a3b8; font-weight:700; text-align:center;">
        ⌨️ Pfeiltasten / WASD / TAB: Wählen · [1/2/3]: GPS direkt · [ENTER / SPACE]: Ausführen · [ESC]: Schließen
      </div>
    </div>
  `;
}

export function bindEndbossModalEvents(
  container,
  buildingId,
  player,
  { onStartFinale, onSetGps, onClose } = {}
) {
  if (!container) return () => {};
  const { unlocked } = getEndbossUnlockStatus(player);

  const startBtn = container.querySelector('#endboss-start-btn');
  const exitBtn = container.querySelector('#endboss-exit-btn');
  const gpsButtons = Array.from(container.querySelectorAll('[data-endboss-gps]'));

  const btns = [];
  if (startBtn && !startBtn.disabled) btns.push(startBtn);
  for (const gb of gpsButtons) {
    if (!gb.disabled) btns.push(gb);
  }
  if (exitBtn && !exitBtn.disabled) btns.push(exitBtn);

  let idx = 0;
  const syncFocus = (shouldScroll = false) => {
    btns.forEach((b, i) => {
      const focused = i === idx;
      b.classList.toggle('kb-focus', focused);
      if (focused) {
        b.style.outline = '3px solid #fbbf24';
        b.style.boxShadow = '0 0 0 2px #090d16, 0 0 14px rgba(251,191,36,0.55)';
        if (shouldScroll) {
          try {
            b.scrollIntoView({ block: 'nearest' });
          } catch {
            // Ignore scroll errors
          }
        }
      } else {
        b.style.outline = '';
        b.style.boxShadow = '';
      }
    });
  };

  if (btns.length > 0) syncFocus(false);

  const kbHook = () => ({
    focusedId: btns[idx]?.id || btns[idx]?.getAttribute('data-endboss-gps') || null,
    count: btns.length,
  });
  if (typeof window !== 'undefined') {
    window.__PLF_ENDBOSS_KB__ = kbHook;
  }

  const handleStart = () => {
    if (!unlocked) return;
    if (typeof onStartFinale === 'function') onStartFinale(buildingId);
  };
  const handleClose = () => {
    if (typeof onClose === 'function') onClose();
  };
  const gpsListeners = gpsButtons.map((btn) => {
    const targetId = btn.getAttribute('data-endboss-gps');
    const fn = () => {
      if (typeof onSetGps === 'function') onSetGps(targetId);
    };
    btn.addEventListener('click', fn);
    return [btn, fn];
  });
  const onKeyDown = (e) => {
    const k = e.key.toLowerCase();
    if (e.key === 'Escape') {
      e.preventDefault();
      handleClose();
      return;
    }
    if (k === '1' || k === '2' || k === '3') {
      const gpsIdx = Number(k) - 1;
      const targetBtn = gpsButtons[gpsIdx];
      if (targetBtn && !targetBtn.disabled) {
        e.preventDefault();
        targetBtn.click();
      }
      return;
    }
    if (btns.length === 0) return;
    if (
      e.key === 'ArrowDown' ||
      e.key === 'ArrowRight' ||
      k === 's' ||
      k === 'd' ||
      (e.key === 'Tab' && !e.shiftKey)
    ) {
      e.preventDefault();
      idx = (idx + 1) % btns.length;
      syncFocus(true);
      return;
    }
    if (
      e.key === 'ArrowUp' ||
      e.key === 'ArrowLeft' ||
      k === 'w' ||
      k === 'a' ||
      (e.key === 'Tab' && e.shiftKey)
    ) {
      e.preventDefault();
      idx = (idx - 1 + btns.length) % btns.length;
      syncFocus(true);
      return;
    }
    if (e.key === 'Enter' || e.key === ' ' || e.code === 'Space') {
      e.preventDefault();
      btns[idx]?.click();
    }
  };

  startBtn?.addEventListener('click', handleStart);
  exitBtn?.addEventListener('click', handleClose);
  window.addEventListener('keydown', onKeyDown);

  return () => {
    startBtn?.removeEventListener('click', handleStart);
    exitBtn?.removeEventListener('click', handleClose);
    window.removeEventListener('keydown', onKeyDown);
    for (const [btn, fn] of gpsListeners) {
      btn.removeEventListener('click', fn);
    }
    if (typeof window !== 'undefined' && window.__PLF_ENDBOSS_KB__ === kbHook) {
      delete window.__PLF_ENDBOSS_KB__;
    }
  };
}
