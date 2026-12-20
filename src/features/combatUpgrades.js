// Project Love Fighter v1.1 – Shared Combat, HUD, Shop & Gang Tab Helpers

import {
  GANG_CATALOG,
  ensureGangRoster,
  getActiveSquad,
  getGangPortrait,
  getAllLocationRotations,
  equipGangMemberWeapon,
  toggleSquadMember,
} from './gangCatalog.js';
import { computeHitAndSpread } from './enemyArsenal.js';
import { tierBadgeHtml } from './weaponsCatalog.js';

export function createWeaponShots({ weapon, x, y, baseAngle = -Math.PI / 2, fromPlayer = true, attackerHirn = 55 }) {
  const style = weapon?.fireStyle || 'pistol';
  const { spreadRadians } = computeHitAndSpread(attackerHirn, weapon, 2, false);
  const randSpread = (mult = 1) => (Math.random() - 0.5) * spreadRadians * 2 * mult;
  const shots = [];
  const push = (ang, speed, dmg, color, extra = {}) => {
    shots.push({
      x,
      y,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      curveX: extra.curveX || 0,
      dmg: Math.max(6, Math.round(dmg)),
      fromPlayer,
      color,
      maxRange: extra.maxRange || 0,
      traveled: 0,
      isPaint: !!extra.isPaint,
      isStun: !!extra.isStun,
      isBurn: !!extra.isBurn,
      isAoe: !!extra.isAoe,
      isPierce: !!extra.isPierce,
      radius: extra.radius || 4.4,
    });
  };
  const baseDmg = weapon?.combatPower || 20;

  switch (style) {
    case 'melee':
    case 'handbag':
    case 'club':
      push(baseAngle + randSpread(0.3), 360, baseDmg * 1.05, style === 'handbag' ? '#f472b6' : '#fbbf24', { maxRange: weapon?.range === 2 ? 320 : 285, radius: 6.5 });
      return { cooldown: weapon?.cooldown || 0.35, shots };
    case 'chair':
    case 'mallet':
      push(baseAngle + randSpread(0.3), 340, baseDmg * 1.1, '#fb923c', { maxRange: 295, isStun: true, radius: 7.5 });
      return { cooldown: weapon?.cooldown || 0.42, shots };
    case 'katana':
      for (const off of [-0.09, 0, 0.09]) {
        push(baseAngle + off, 540, baseDmg * 0.62, '#f8fafc', { maxRange: 330, radius: 5.2 });
      }
      return { cooldown: weapon?.cooldown || 0.28, shots };
    case 'paint':
      push(baseAngle + randSpread(0.8), 440, 22, '#a3e635', { isPaint: true, radius: 6.2 });
      return { cooldown: weapon?.cooldown || 0.24, shots };
    case 'taser':
      push(baseAngle + randSpread(0.6), 520, Math.max(24, baseDmg * 0.85), '#38bdf8', { isStun: true, isPaint: true, radius: 5.4 });
      return { cooldown: weapon?.cooldown || 0.38, shots };
    case 'bent':
      for (const off of [-0.08, 0, 0.08]) {
        push(baseAngle + off + randSpread(0.6), 390, 20, '#f97316', { curveX: 235 });
      }
      return { cooldown: weapon?.cooldown || 0.48, shots };
    case 'pistol':
    case 'tactical_pistol':
      push(baseAngle + randSpread(style === 'tactical_pistol' ? 0.3 : 0.7), style === 'tactical_pistol' ? 680 : 540, style === 'tactical_pistol' ? 52 : 34, style === 'tactical_pistol' ? '#fbbf24' : '#fde047');
      return { cooldown: weapon?.cooldown || 0.26, shots };
    case 'dual_pistol':
      push(baseAngle - 0.06 + randSpread(0.7), 560, 31, '#fde047');
      push(baseAngle + 0.06 + randSpread(0.7), 560, 31, '#e2e8f0');
      return { cooldown: weapon?.cooldown || 0.26, shots };
    case 'pump_shotgun':
    case 'double_shotgun': {
      const count = style === 'double_shotgun' ? 7 : 5;
      for (let i = 0; i < count; i++) {
        const off = (i - (count - 1) / 2) * 0.085 + randSpread(0.5);
        push(baseAngle + off, 480, 19, '#fb923c');
      }
      return { cooldown: weapon?.cooldown || 0.48, shots };
    }
    case 'uzi':
    case 'tommy':
      for (let i = 0; i < (style === 'tommy' ? 2 : 1); i++) {
        push(baseAngle + randSpread(1.2), 620, style === 'tommy' ? 26 : 24, '#c084fc');
      }
      return { cooldown: weapon?.cooldown || 0.12, shots };
    case 'assault':
      push(baseAngle + randSpread(0.8), 620, 29, '#38bdf8');
      return { cooldown: weapon?.cooldown || 0.15, shots };
    case 'flamethrower':
      for (const off of [-0.14, 0, 0.14]) {
        push(baseAngle + off + randSpread(0.7), 330, 18, '#f97316', { maxRange: 300, isBurn: true, isAoe: true, radius: 7.5 });
      }
      return { cooldown: weapon?.cooldown || 0.18, shots };
    case 'minigun':
      for (let i = 0; i < 3; i++) {
        push(baseAngle + randSpread(1.6), 660, 19, '#fde047', { radius: 3.8 });
      }
      return { cooldown: weapon?.cooldown || 0.09, shots };
    case 'railgun':
      push(baseAngle + randSpread(0.15), 980, 96, '#22d3ee', { isPierce: true, radius: 6 });
      return { cooldown: weapon?.cooldown || 0.56, shots };
    case 'rpg':
      push(baseAngle + randSpread(0.9), 440, 88, '#ef4444', { isAoe: true, radius: 7.8 });
      return { cooldown: weapon?.cooldown || 0.68, shots };
    case 'sniper':
    default:
      push(baseAngle + randSpread(0.15), 840, 78, '#f43f5e');
      return { cooldown: weapon?.cooldown || 0.52, shots };
  }
}

export function renderCockpitGangStrip(player, weaponsCatalog, portraits) {
  ensureGangRoster(player);
  const wpn = weaponsCatalog?.[player.equippedWeapon] || { emoji: '👊', shortName: 'Faust' };
  const squad = getActiveSquad(player, 4);
  const avatars = squad
    .map((m) => {
      const src = getGangPortrait(m.id, portraits);
      return `<img src="${src}" alt="${m.shortName}" title="${m.name} (${weaponsCatalog?.[m.weaponId]?.shortName || 'Faust'})" class="plf-gang-mini-avatar" />`;
    })
    .join('');
  return `
    <button id="hud-open-gang" class="plf-cockpit-gang-btn" title="Gang & Crew verwalten (Waffen & Aufstellung)">
      <span>${wpn.emoji} ${wpn.shortName}</span>
      <span style="opacity:0.45;">|</span>
      <span class="plf-gang-avatars">${avatars || '👥'}</span>
      <span>${player.gangMembers.length} Crew</span>
    </button>
  `;
}

export function renderGangCrewTabHtml(player, weaponsCatalog, weaponImages, portraits, roundMonth = 1) {
  ensureGangRoster(player);
  const ownedWeapons = Array.isArray(player.weapons) ? player.weapons : ['faust'];
  const activeCount = player.gangMembers.filter((id) => player.gangRoster[id]?.activeSquad).length;
  const rotations = getAllLocationRotations(roundMonth, player);

  const cards = player.gangMembers.length === 0
    ? `<div style="padding:18px; background:rgba(15,23,42,0.8); border:2px dashed #64748b; border-radius:12px; color:#cbd5e1; font-size:15px;">
         Noch keine Gangmitglieder angeheuert! Schau unten bei der <strong>Monats-Rotation</strong>, welche Legenden (Harley Quinn, John Wick, John Cena, Cyber-Arnie u.v.m.) gerade in München &amp; Praia do Barranco warten!
       </div>`
    : `<div class="plf-crew-grid">
        ${player.gangMembers.map((id) => {
          const def = GANG_CATALOG[id];
          if (!def) return '';
          const entry = player.gangRoster[id];
          const curWpn = weaponsCatalog[entry.weaponId] || weaponsCatalog.faust;
          const portraitSrc = getGangPortrait(id, portraits);
          const optionsHtml = ownedWeapons.map((wId) => {
            const w = weaponsCatalog[wId];
            if (!w) return '';
            const locked = entry.hirn < w.minHirn;
            const sel = entry.weaponId === wId ? 'selected' : '';
            return `<option value="${wId}" ${sel} ${locked ? 'disabled' : ''}>${w.emoji} ${w.shortName} (+${w.combatPower} · R:${w.range || 1}${locked ? ` · 🔒 Hirn ${w.minHirn}` : ''})</option>`;
          }).join('');
          return `
            <div class="plf-crew-card ${entry.activeSquad ? 'in-squad' : ''}">
              <div class="plf-crew-header">
                <img src="${portraitSrc}" alt="${def.name}" class="plf-crew-portrait" />
                <div style="min-width:0; flex:1;">
                  <div style="font-size:16px; font-weight:900; color:#fef08a;">${def.emoji} ${def.name}</div>
                  <div style="font-size:12px; color:#94a3b8; margin-top:2px;">${def.ability}</div>
                  <div class="plf-crew-stats-row" style="margin-top:6px;">
                    <span class="plf-stat-pill">🔥 ${entry.kraft}</span>
                    <span class="plf-stat-pill">🧠 ${entry.hirn}</span>
                    <span class="plf-stat-pill">💗 ${entry.charme}</span>
                    <span class="plf-stat-pill">❤️ ${entry.maxHp}</span>
                    <span class="plf-stat-pill">💀 ${entry.kills || 0}</span>
                  </div>
                </div>
              </div>
              <div class="plf-weapon-row">
                <img src="${weaponImages[entry.weaponId] || ''}" alt="${curWpn.shortName}" />
                <select class="plf-weapon-select" data-gang-wpn-member="${id}">
                  ${optionsHtml}
                </select>
                ${tierBadgeHtml(curWpn.tier)}
              </div>
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <button class="btn ${entry.activeSquad ? 'btn-emerald' : ''}" data-gang-toggle-squad="${id}" style="padding:6px 12px; font-size:12.5px; flex:1;">
                  ${entry.activeSquad ? '✅ Aktiv im Kampf-Trupp' : '➕ In Kampf-Trupp holen'}
                </button>
              </div>
            </div>
          `;
        }).join('')}
      </div>`;

  const rotationHtml = rotations.map((rot) => `
    <div class="plf-rotation-box">
      <div style="font-size:13.5px; font-weight:900; color:#38bdf8; margin-bottom:6px;">${rot.label}</div>
      <div style="display:flex; flex-direction:column; gap:5px;">
        ${rot.recruits.map((r) => `
          <div style="display:flex; align-items:center; gap:7px; font-size:12px; color:${r.owned ? '#4ade80' : '#f8fafc'};">
            <img src="${getGangPortrait(r.id, portraits)}" alt="" style="width:26px; height:26px; border-radius:6px; border:1.5px solid #0f172a; object-fit:cover;" />
            <span style="flex:1; font-weight:700;">${r.shortName} (${r.price} €)</span>
            <span>${r.owned ? '✅' : `🧠${r.hirn}`}</span>
          </div>
        `).join('')}
      </div>
    </div>
  `).join('');

  return `
    <div style="background:var(--bg-elevated); padding:16px 20px; border-radius:var(--radius-md); border:3px solid var(--ink-dark); box-shadow:5px 5px 0 var(--ink-dark); display:flex; flex-direction:column; gap:14px;">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <div>
          <strong style="font-size:20px; color:var(--accent-amber);">👥 Deine Gang &amp; Crew (${player.gangMembers.length} angeheuert · ${activeCount}/4 aktiv im Kampf)</strong>
          <div style="font-size:13.5px; color:var(--text-secondary); margin-top:2px;">
            Training vor Ort: <strong>🎓 TUM</strong> für <code>Hirn</code> (schaltet stärkere Waffen &amp; Zielgenauigkeit frei) · <strong>💪 McFit / 🌿 Retreat</strong> für <code>Kraft &amp; HP</code> · <strong>🔫 Viktor / 🏝️ Strand-Waffen</strong> zum Kaufen!
          </div>
        </div>
      </div>
      ${cards}
    </div>

    <div style="background:var(--bg-elevated); padding:16px 20px; border-radius:var(--radius-md); border:3px solid var(--ink-dark); box-shadow:5px 5px 0 var(--ink-dark); display:flex; flex-direction:column; gap:12px;">
      <strong style="font-size:18px; color:var(--accent-emerald);">🗺️ Aktuelle Rekrutierungs-Rotation (Monat ${roundMonth} · 6 Orte)</strong>
      <div class="plf-rotation-grid">
        ${rotationHtml}
      </div>
    </div>
  `;
}

export function bindGangCrewTabEvents(root, player, weaponsCatalog, rerender, saveFn, sound) {
  root.querySelectorAll('[data-gang-wpn-member]').forEach((sel) => {
    sel.addEventListener('change', (e) => {
      const memberId = sel.dataset.gangWpnMember;
      const weaponId = e.target.value;
      const res = equipGangMemberWeapon(player, memberId, weaponId, weaponsCatalog);
      if (res.ok) sound?.reload?.();
      else sound?.bump?.();
      saveFn?.();
      rerender(res.msg);
    });
  });
  root.querySelectorAll('[data-gang-toggle-squad]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const memberId = btn.dataset.gangToggleSquad;
      const res = toggleSquadMember(player, memberId, 4);
      if (res.ok) sound?.click?.();
      else sound?.bump?.();
      saveFn?.();
      rerender(res.msg);
    });
  });
}

export function drawBeachWeaponShopGround(ctx, n, r, Z, Q) {
  ctx.fillStyle = '#f4dc9c';
  ctx.strokeStyle = Z;
  ctx.lineWidth = 2.2;
  Q(ctx, n + 6, r + 8, 128, 124, 18);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e5c171';
  Q(ctx, n + 18, r + 20, 104, 100, 12);
  ctx.fill();
}

export function drawBeachWeaponShopBuilding(ctx, n, r, Z, Q) {
  // Timber deck
  ctx.fillStyle = '#92400e';
  ctx.strokeStyle = Z;
  ctx.lineWidth = 2.4;
  Q(ctx, n + 18, r + 38, 104, 72, 6);
  ctx.fill();
  ctx.stroke();
  // Bunker roof (red/gold stripes)
  ctx.fillStyle = '#b91c1c';
  Q(ctx, n + 22, r + 28, 96, 56, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fde047';
  for (let x = n + 30; x < n + 112; x += 20) {
    ctx.fillRect(x, r + 30, 8, 52);
  }
  ctx.strokeRect(n + 22, r + 28, 96, 56);
  // Ammo crates
  ctx.fillStyle = '#4d7c0f';
  ctx.fillRect(n + 24, r + 90, 22, 14);
  ctx.strokeRect(n + 24, r + 90, 22, 14);
  ctx.fillRect(n + 94, r + 90, 22, 14);
  ctx.strokeRect(n + 94, r + 90, 22, 14);
  // Neon ARMS sign
  ctx.fillStyle = '#0f172a';
  Q(ctx, n + 36, r + 42, 68, 22, 5);
  ctx.fill();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fef08a';
  ctx.font = '900 13px Bangers, Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ARMS 🏝️', n + 70, r + 53);
}
