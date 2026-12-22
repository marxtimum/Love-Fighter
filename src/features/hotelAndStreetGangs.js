// Project Love Fighter v1.6 – Hotel Mechanics (Gang-Lazarett & Moral-Buff + Undercover-Kostümwechsel) & 4 Roaming Street Gangs

import { STREET_GANG_PORTRAITS } from '../assets/streetGangPortraits.js';

export const DISGUISE_CATALOG = {
  bauarbeiter: {
    id: 'bauarbeiter',
    label: '👷 Bauarbeiter-Warnweste & Helm',
    shortLabel: 'Bauarbeiter',
    cost: 55,
    turns: 3,
    desc: '50 % Chance, dass Polizei-Kontrollen & Ordnungsamt dich direkt durchwinken!',
    vestColor: '#f97316',
    hatColor: '#facc15',
  },
  vip_gala: {
    id: 'vip_gala',
    label: '🕶️ VIP-Gala-Anzug & Sonnenbrille',
    shortLabel: 'VIP-Gala',
    cost: 75,
    turns: 3,
    desc: '+12 ✨ Charme in Verhandlungen & -20 % Schmiergeld-Kosten!',
    vestColor: '#0f172a',
    hatColor: '#fbbf24',
  },
  touri: {
    id: 'touri',
    label: '🌺 Touri-Camouflage (Sonnenhut & Hawaiihemd)',
    shortLabel: 'Touri',
    cost: 60,
    turns: 3,
    desc: 'Extra -1 ⭐ Fahndungs-Abkühlung am Rundenende & entspanntere Spielplatz-Omas!',
    vestColor: '#06b6d4',
    hatColor: '#fde68a',
  },
};

export function getHotelGangBuff(player) {
  const rented = Array.isArray(player?.rentedAccommodations) ? player.rentedAccommodations : [];
  let tier = 0;
  let label = '';
  let hpMult = 1;
  let accBonus = 0;
  let dmgMult = 1;

  if (rented.includes('airbnb_sued')) {
    tier = 4; label = 'Strand-Villa Lazarett'; hpMult = 1.25; accBonus = 15; dmgMult = 1.15;
  } else if (rented.includes('hotel')) {
    tier = 3; label = 'VIP-Suite Lazarett'; hpMult = 1.22; accBonus = 12; dmgMult = 1.12;
  } else if (rented.includes('airbnb_glockenbach')) {
    tier = 2; label = 'Glockenbach Lazarett'; hpMult = 1.18; accBonus = 10; dmgMult = 1.08;
  } else if (rented.includes('absteige_ost')) {
    tier = 1; label = 'Ostbahnhof Lazarett'; hpMult = 1.15; accBonus = 8; dmgMult = 1.05;
  }

  const moraleTurns = player?.gangMoraleBuffTurns || 0;
  if (moraleTurns > 0) {
    accBonus += 8;
    dmgMult += 0.1;
    hpMult += 0.08;
    label = label ? `${label} + Top-Moral (${moraleTurns} Rd.)` : `Crew Top-Moral (${moraleTurns} Rd.)`;
  }

  return {
    active: tier > 0 || moraleTurns > 0,
    tier,
    label,
    hpMult,
    accBonus,
    dmgMult,
    moraleTurns,
  };
}

export function buildHotelExtraChoices(player, accId, priceMult = 1) {
  const buff = getHotelGangBuff(player);
  const healCost = Math.round(70 * priceMult);
  const activeDisguise = player?.activeDisguise ? DISGUISE_CATALOG[player.activeDisguise] : null;
  const dTurns = player?.disguiseTurns || 0;

  const disguiseChoices = Object.values(DISGUISE_CATALOG).map((d) => {
    const cost = Math.round(d.cost * priceMult);
    const isOn = player?.activeDisguise === d.id && dTurns > 0;
    return {
      id: `hotel_disguise_${d.id}`,
      title: isOn ? `✅ Aktiv: ${d.label} (${dTurns} Rd.)` : d.label,
      desc: d.desc,
      tag: isOn ? 'AKTIV' : `${cost} € · 3 RD.`,
      badges: [
        { text: isOn ? `${dTurns} Rd. übrig` : `-${cost} €`, tone: isOn ? 'emerald' : 'amber' },
        { text: '🥸 Tarnung', tone: 'ocean' },
      ],
      disabled: isOn || (player.cleanMoney + player.hotMoney < cost),
    };
  });
  if (activeDisguise && dTurns > 0) {
    disguiseChoices.push({
      id: 'hotel_disguise_off',
      title: '👕 Tarn-Kostüm ablegen',
      desc: 'Wieder im normalen Pop-Art-Outfit auf die Straße gehen.',
      tag: 'GRATIS',
      badges: [{ text: 'Normal-Look', tone: 'neutral' }],
    });
  }

  return [
    {
      id: `hotel_lazarett_${accId}`,
      title: '🚑 Gang-Lazarett & Moral-Buff (Sofort-Pflege)',
      desc: buff.active
        ? `Aktiv: ${buff.label} · +30 ⚡ Energie & +3 Rd. Extra-Moral (+10 % Dmg / +8 % Treffer)!`
        : 'Päppelt deine gesamte Crew auf (+30 ⚡ Energie & +3 Rd. Moral-Buff im Bandenkampf)!',
      tag: `${healCost} € · BUFF`,
      badges: [
        { text: `-${healCost} €`, tone: 'amber' },
        { text: '❤️ +HP & +10 % Dmg', tone: 'emerald' },
        { text: '⚡ +30 En.', tone: 'ocean' },
      ],
      disabled: player.cleanMoney + player.hotMoney < healCost,
    },
    {
      id: `submenu_disguise_${accId}`,
      title: activeDisguise && dTurns > 0
        ? `🥸 Undercover-Schrank (Aktiv: ${activeDisguise.shortLabel}, ${dTurns} Rd.)`
        : '🥸 Undercover-Kostümwechsel (Kleiderschrank)',
      desc: 'Schlüpfe in Bauarbeiter-, VIP-Gala- oder Touri-Tarnung für 3 Runden!',
      tag: 'TARNUNG ▸',
      badges: [
        { text: activeDisguise && dTurns > 0 ? `✅ ${activeDisguise.shortLabel}` : '3 Outfits', tone: activeDisguise && dTurns > 0 ? 'emerald' : 'ocean' },
      ],
      submenuTitle: '🥸 Undercover-Kleiderschrank (3 Runden aktiv)',
      submenuChoices: disguiseChoices,
    },
  ];
}

export function drawPlayerDisguiseOverlay(ctx, x, y, heading, disguiseId, scale = 1) {
  if (!disguiseId || !DISGUISE_CATALOG[disguiseId]) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading || 0);
  ctx.scale(scale, scale);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  if (disguiseId === 'bauarbeiter') {
    // Orange safety vest rim + yellow hard hat
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(0, 0, 12.5, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(1, 0, 8.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillRect(6, -5, 4.5, 10); ctx.strokeRect(6, -5, 4.5, 10);
  } else if (disguiseId === 'touri') {
    // Wide straw sunhat + red band
    ctx.fillStyle = '#fde68a';
    ctx.beginPath(); ctx.arc(0, 0, 13.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, Math.PI * 2); ctx.stroke();
  } else if (disguiseId === 'vip_gala') {
    // Sleek dark blazer outline + golden crown/glint
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

export const STREET_GANG_DEFS = {
  street_afd: {
    id: 'street_afd',
    isStreetGang: true,
    faction: 'afd_gang',
    name: 'AfD-Wutbürger-Trupp',
    shortName: 'Wutbürger',
    emoji: '🔵',
    color: '#0284c7',
    x: 16,
    y: 5,
    rewardCash: 490,
    loveBonus: 140,
    taunt: '„Das wird man ja wohl noch sagen dürfen! Raus auf den Gehweg – Diskussion per Klappstuhl!“',
    bubbles: ['„Früher war alles besser!“', '„Skandal!!“', '„MEGAFON AN!“'],
    spriteStyle: { shirt: '#0284c7', pants: '#1e293b', skin: '#f1c27d', hair: '#475569', accessory: 'megaphone' },
  },
  street_nazi: {
    id: 'street_nazi',
    isStreetGang: true,
    faction: 'nazi_gang',
    name: 'Braune Glatzen-Horde',
    shortName: 'Glatzen-Horde',
    emoji: '🥾',
    color: '#92400e',
    x: 24,
    y: 7,
    rewardCash: 530,
    loveBonus: 160,
    taunt: '„Ey, was glotzt du so schief über die Kreuzung?! Zeit für Backenfutter!“',
    bubbles: ['„Ey, Stress?!“', '„Unser Pflaster!“', '„Auf die Nase!“'],
    spriteStyle: { shirt: '#78350f', pants: '#1f2937', skin: '#eab676', hair: '#d4a373', accessory: 'bat' },
  },
  street_trump: {
    id: 'street_trump',
    isStreetGang: true,
    faction: 'trump_gang',
    name: 'Donald Trump & Entourage',
    shortName: 'Trump-Crew',
    emoji: '🟧',
    color: '#f97316',
    x: 14,
    y: 9,
    rewardCash: 760,
    loveBonus: 210,
    taunt: '„This is the greatest street fight, tremendous people! Make München pay the toll!“',
    bubbles: ['„TREMENDOUS!“', '„Fake News!“', '„BIGLY WIN!“'],
    spriteStyle: { shirt: '#1e3a8a', pants: '#0f172a', skin: '#fb923c', hair: '#fde047', accessory: 'red_tie' },
  },
  street_bloods: {
    id: 'street_bloods',
    isStreetGang: true,
    faction: 'bloods_gang',
    name: 'Bloods Street-Crew',
    shortName: 'Bloods',
    emoji: '🟥',
    color: '#dc2626',
    x: 8,
    y: 12,
    rewardCash: 680,
    loveBonus: 185,
    taunt: '„Falsches Viertel, falsche Farbe, Homie! Zeig, was deine Crew draufhat!“',
    bubbles: ['„B-SIDE BABY!“', '„Zoll raus!“', '„Keep it red!“'],
    spriteStyle: { shirt: '#dc2626', pants: '#111827', skin: '#8d5524', hair: '#0f172a', accessory: 'bandana' },
  },
};

export const STREET_GANG_IDS = Object.keys(STREET_GANG_DEFS);

export function ensureStreetGangsInState(state) {
  if (!state || !Array.isArray(state.rivals)) return;
  for (const def of Object.values(STREET_GANG_DEFS)) {
    if (!state.rivals.some((r) => r.id === def.id)) {
      state.rivals.push({
        id: def.id,
        isStreetGang: true,
        faction: def.faction,
        name: def.name,
        emoji: def.emoji,
        color: def.color,
        x: def.x,
        y: def.y,
        taunt: def.taunt,
      });
    }
  }
}

export function resolveArenaForPosition(player, buildingId = null, faction = null) {
  if (faction === 'oma') return 'playground';
  if (buildingId === 'hafenpub') return 'harbor';
  if (buildingId === 'strand_waffen' || buildingId === 'schmuggel_bucht' || buildingId === 'airbnb_sued' || buildingId === 'airport_sued') return 'beach_barranco';
  if (buildingId === 'spielplatz_westpark' || buildingId === 'spielplatz_bogenhausen' || buildingId === 'spielplatz_sued' || buildingId === 'oktoberfest' || buildingId === 'mcfit') return 'playground';
  if (buildingId === 'hunding' || buildingId === 'airport_ost') return 'forest_east';
  if (buildingId === 'bank' || buildingId === 'juwelier' || buildingId === 'mediamarkt' || buildingId === 'autohaus' || buildingId === 'hotel' || buildingId === 'kredithai' || buildingId === 'pfandhaus') return 'storefront';

  const px = player?.wx ?? player?.x ?? 10;
  const py = player?.wy ?? player?.y ?? 7;
  if (py >= 16) return 'beach_barranco';
  if (px >= 28 && py <= 11) return 'forest_east';
  if (px >= 6 && px <= 11 && py >= 12 && py <= 14) return 'harbor';
  if ((px <= 4 && py >= 5 && py <= 11) || (px >= 29 && py >= 7 && py <= 9)) return 'playground';
  if (faction === 'trump_gang') return 'storefront';
  if (faction === 'bloods_gang') return 'harbor';
  return 'munich_street';
}

export function openStreetGangEncounterModal(container, rival, player, callbacks) {
  const def = STREET_GANG_DEFS[rival?.id] || Object.values(STREET_GANG_DEFS)[0];
  const portrait = STREET_GANG_PORTRAITS[def.id] || '';
  const toll = 110;
  const canPayToll = (player.cleanMoney + player.hotMoney) >= toll;

  container.innerHTML = `
    <div class="modal-header" style="border-bottom:3px solid ${def.color}; padding:12px 18px;">
      <div>
        <h2 style="font-size:24px; color:#fef08a; margin:0;">${def.emoji} STRASSEN-ÜBERFALL: ${def.name.toUpperCase()}!</h2>
        <span style="font-size:13px; color:#cbd5e1;">Eine feindliche Gang stellt sich dir direkt auf der Straße in den Weg!</span>
      </div>
      <span class="action-tag" style="border-color:${def.color}; color:#fef08a;">⚔️ KONFLIKT</span>
    </div>
    <div class="modal-body" style="padding:18px; gap:16px;">
      <div style="display:flex; gap:18px; align-items:center; flex-wrap:wrap; background:var(--bg-elevated); padding:16px; border-radius:14px; border:3px solid ${def.color}; box-shadow:5px 5px 0 #090d16;">
        ${portrait ? `<img src="${portrait}" alt="${def.name}" style="width:144px; height:144px; border-radius:12px; object-fit:cover; border:3px solid #090d16; box-shadow:4px 4px 0 #090d16; flex-shrink:0;" />` : `<div style="font-size:64px;">${def.emoji}</div>`}
        <div style="flex:1; min-width:220px;">
          <div style="font-size:13px; font-weight:800; color:${def.color}; text-transform:uppercase; letter-spacing:0.06em;">${def.name} blockiert die Straße</div>
          <div style="font-size:18px; font-weight:800; margin-top:6px; line-height:1.4; color:#f8fafc;">${def.taunt}</div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:12px;">
            <span class="badge-pill" style="background:#0f172a; border:1.5px solid #fbbf24; color:#fde047; padding:4px 10px; border-radius:999px; font-size:12.5px; font-weight:700;">💰 Beute: +${def.rewardCash} € 🔥</span>
            <span class="badge-pill" style="background:#0f172a; border:1.5px solid #34d399; color:#6ee7b7; padding:4px 10px; border-radius:999px; font-size:12.5px; font-weight:700;">❤️ Respekt: +${def.loveBonus}</span>
          </div>
        </div>
      </div>
      <div style="display:flex; gap:12px; flex-wrap:wrap; justify-content:center;">
        <button id="sg-fight-btn" class="btn btn-coral kb-focus" style="padding:13px 26px; font-size:17px;">⚔️ Bandenkampf aufnehmen! [1 / ENTER]</button>
        <button id="sg-dodge-btn" class="btn" style="padding:13px 22px; font-size:15.5px;">💨 ${canPayToll ? `Wegzoll zahlen (-${toll} € · Gang zieht ab!)` : 'Ausweichen (-10 ⚡ · Gang zieht ab!)'} [2 / ESC]</button>
      </div>
      <div style="font-size:12px; color:#cbd5e1; text-align:center; font-weight:700;">
        ⌨️ Pfeiltasten / WASD / TAB: Wählen · [ENTER / SPACE]: Ausführen · [1]: Kampf · [2 / ESC]: Ausweichen
      </div>
    </div>
  `;

  const fightBtn = container.querySelector('#sg-fight-btn');
  const dodgeBtn = container.querySelector('#sg-dodge-btn');
  const buttons = [fightBtn, dodgeBtn];
  let focusIdx = 0;

  const syncFocus = () => {
    buttons.forEach((btn, i) => {
      if (!btn) return;
      const focused = i === focusIdx;
      btn.classList.toggle('kb-focus', focused);
      if (focused) {
        btn.style.outline = '3px solid #fbbf24';
        btn.style.boxShadow = '0 0 0 2px #090d16, 0 0 14px rgba(251,191,36,0.55)';
      } else {
        btn.style.outline = '';
        btn.style.boxShadow = '';
      }
    });
  };
  syncFocus();

  const fight = () => {
    cleanup();
    callbacks.onFight?.(def);
  };
  const dodge = () => {
    cleanup();
    callbacks.onDodge?.(def, canPayToll ? toll : 0);
  };
  const onKey = (e) => {
    const k = e.key.toLowerCase();
    if (
      e.key === 'ArrowLeft' ||
      e.key === 'ArrowRight' ||
      e.key === 'ArrowUp' ||
      e.key === 'ArrowDown' ||
      e.key === 'Tab' ||
      k === 'w' ||
      k === 'a' ||
      k === 's' ||
      k === 'd'
    ) {
      e.preventDefault();
      focusIdx = focusIdx === 0 ? 1 : 0;
      syncFocus();
    } else if (k === '1') {
      e.preventDefault();
      fight();
    } else if (k === '2' || e.key === 'Escape') {
      e.preventDefault();
      dodge();
    } else if (e.key === 'Enter' || e.key === ' ' || e.code === 'Space') {
      e.preventDefault();
      if (focusIdx === 0) fight();
      else dodge();
    }
  };
  window.addEventListener('keydown', onKey);
  fightBtn?.addEventListener('click', fight);
  dodgeBtn?.addEventListener('click', dodge);

  function cleanup() {
    window.removeEventListener('keydown', onKey);
  }
  return cleanup;
}

export { STREET_GANG_PORTRAITS };
