// Project Love Fighter v2.4.0 – Bank Robbery V2 & Tactical Shootout Stage
// Replaces legacy bubble-circle tactical_shootout with a Pop-Art Bank Counter Hall
// and real full-body ink-outlined human characters, gang squad auto-fire, and Pokémon companions.
// Strictly zero comic onomatopoeia words and zero speech bubbles.

import { mountComicStageShell } from '../ui/comicStageShell.js';
import { mountReadyOverlay } from '../ui/readyOverlay.js';

const CANVAS_W = 760;
const CANVAS_H = 420;
const TARGET_KILLS = 6;
const MAX_ACTIVE_ENEMIES = 3;
const INK = '#090d16';

const FALLBACK_THEME = {
  id: 'bank_vault',
  label: 'Schalterhalle & Tresor',
  accent: '#fbbf24',
  bgTop: '#162033',
  bgBottom: '#0b1220',
  rimColor: '#ef4444',
};

const FALLBACK_WEAPON = {
  id: 'pistole',
  name: '9mm-Pistole',
  shortName: 'Pistole',
  emoji: '🔫',
  combatPower: 28,
  fireStyle: 'pistol',
  aoeRadius: 0,
  cooldown: 0.35,
  minHirn: 30,
  spread: 0.06,
  accuracyBonus: 0,
};

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, rad);
    return;
  }
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function resolveWeapon(weaponsCatalog, weaponId) {
  if (weaponsCatalog && weaponId && weaponsCatalog[weaponId]) {
    return weaponsCatalog[weaponId];
  }
  if (weaponsCatalog && weaponsCatalog.pistole) {
    return weaponsCatalog.pistole;
  }
  if (weaponsCatalog && weaponsCatalog.faust) {
    return weaponsCatalog.faust;
  }
  return FALLBACK_WEAPON;
}

function getHpColor(ratio) {
  if (ratio > 0.55) return '#10b981';
  if (ratio > 0.28) return '#f59e0b';
  return '#ef4444';
}

function classifyWeaponVisual(weaponId, fireStyle) {
  const id = String(weaponId || '').toLowerCase();
  const fs = String(fireStyle || '').toLowerCase();
  if (id.includes('minigun') || fs.includes('minigun')) return 'minigun';
  if (id.includes('rpg') || id.includes('bazooka') || id.includes('rocket') || fs.includes('rocket') || fs.includes('rpg')) return 'rpg';
  if (id.includes('verbogen') || fs === 'bent') return 'bent_shotgun';
  if (id.includes('schrot') || fs.includes('shotgun')) return 'shotgun';
  if (id.includes('rail') || fs === 'railgun') return 'railgun';
  if (id.includes('sniper') || fs === 'sniper') return 'sniper';
  if (id.includes('sturm') || id.includes('ak') || id.includes('gewehr') || fs === 'assault') return 'rifle';
  if (id.includes('uzi') || id.includes('tommy') || id.includes('mp') || fs === 'smg') return 'smg';
  if (id.includes('katana') || id.includes('schwert') || fs === 'katana') return 'katana';
  if (id.includes('handtasche') || id.includes('bag')) return 'handbag';
  if (id.includes('baseball') || id.includes('keule') || id.includes('bat') || id.includes('schlagstock')) return 'bat';
  if (id.includes('schlagring') || id.includes('faust') || fs === 'melee') return 'bat';
  if (id.includes('dual')) return 'dual_pistols';
  if (id.includes('paint')) return 'pistol';
  return 'pistol';
}

function resolveEnemyArchetype(loadout, indexRoll) {
  if (loadout?.isOma || loadout?.faction === 'oma') {
    return 'oma';
  }
  const kindStr = `${loadout?.kind || ''} ${loadout?.faction || ''} ${loadout?.name || ''}`.toLowerCase();
  if (/sek|swat|takt|police|polizei|obermeier/.test(kindStr)) {
    return 'sek';
  }
  if (/guard|wach|security/.test(kindStr)) {
    return 'guard';
  }
  if (/bouncer|tür|tuer|boss|og|crimson|bandana|dre/.test(kindStr)) {
    return 'bouncer';
  }
  const cycle = ['guard', 'sek', 'bouncer'];
  return cycle[Math.abs(indexRoll) % cycle.length];
}

function safeRollEnemyLoadout(rollFn, weaponsCatalog, spawnCounter, isBankHall) {
  const wantOma = spawnCounter > 0 && Math.random() < 0.16;
  const faction = wantOma ? 'oma' : isBankHall ? (Math.random() < 0.55 ? 'police' : 'rival_gang') : 'rival_gang';
  const forceJackpot = spawnCounter === 2 && Math.random() < 0.35;

  if (typeof rollFn === 'function') {
    try {
      const rolled = rollFn(faction, 2, weaponsCatalog, forceJackpot);
      if (rolled && typeof rolled === 'object') {
        const isOma = Boolean(rolled.isOma || faction === 'oma' || rolled.faction === 'oma');
        return {
          faction: rolled.faction || faction,
          kind: rolled.kind || (isOma ? 'oma' : faction),
          emoji: rolled.emoji || (isOma ? '👵' : faction === 'police' ? '👮' : '🕶️'),
          name: rolled.name || (isOma ? 'Oma Irmgard' : faction === 'police' ? 'Wachmann' : 'Bank-Türsteher'),
          label: rolled.label || rolled.name || 'Wache',
          weaponId: rolled.weaponId || (isOma && rolled.isJackpot ? 'minigun' : 'pistole'),
          hirn: Number.isFinite(rolled.hirn) ? rolled.hirn : 52,
          isJackpot: Boolean(rolled.isJackpot),
          isOma,
          isBloop: Boolean(rolled.isBloop),
          bonusCash: Number.isFinite(rolled.bonusCash) ? rolled.bonusCash : 0,
        };
      }
    } catch {
      // Fallback below
    }
  }

  if (wantOma) {
    const jp = Math.random() < 0.55;
    return {
      faction: 'oma',
      kind: 'oma',
      emoji: '👵',
      name: 'Oma Irmgard',
      label: jp ? 'JACKPOT-OMA' : 'Oma Irmgard',
      weaponId: jp ? (weaponsCatalog?.minigun ? 'minigun' : 'pistole') : (weaponsCatalog?.verbogene_schrotflinte ? 'verbogene_schrotflinte' : 'pistole'),
      hirn: jp ? 24 : 35,
      isJackpot: jp,
      isOma: true,
      isBloop: !jp,
      bonusCash: jp ? 360 : 0,
    };
  }

  const pickIdx = spawnCounter % 3;
  if (pickIdx === 0) {
    return {
      faction: 'security',
      kind: 'guard',
      emoji: '🛡️',
      name: 'Wachmann Karl',
      label: 'Wachmann Karl',
      weaponId: weaponsCatalog?.pistole ? 'pistole' : 'faust',
      hirn: 52,
      isJackpot: false,
      isOma: false,
      isBloop: false,
      bonusCash: 0,
    };
  }
  if (pickIdx === 1) {
    return {
      faction: 'police',
      kind: 'sek',
      emoji: '🪖',
      name: 'SEK-Einsatzkraft',
      label: 'SEK-Einsatzkraft',
      weaponId: weaponsCatalog?.pump_schrotflinte ? 'pump_schrotflinte' : 'pistole',
      hirn: 64,
      isJackpot: false,
      isOma: false,
      isBloop: false,
      bonusCash: 0,
    };
  }
  return {
    faction: 'rival_gang',
    kind: 'bouncer',
    emoji: '🕶️',
    name: 'Tresor-Rausschmeißer',
    label: 'Tresor-Rausschmeißer',
    weaponId: weaponsCatalog?.sturmgewehr ? 'sturmgewehr' : 'pistole',
    hirn: 58,
    isJackpot: false,
    isOma: false,
    isBloop: false,
    bonusCash: 0,
  };
}

function getSquadSlots(count) {
  if (count <= 0) return [];
  if (count === 1) return [205];
  if (count === 2) return [195, 565];
  if (count === 3) return [120, 232, 565];
  return [102, 212, 548, 658];
}

// =============================================================================
// POP-ART BANK COUNTER HALL BACKDROP
// =============================================================================

function drawHalftoneCornerDots(ctx, w, h, color, alpha = 0.1) {
  ctx.save();
  ctx.fillStyle = color;
  const step = 12;
  const rx = 108;
  const ry = 76;
  const corners = [
    [0, 0, 1, 1],
    [w, 0, -1, 1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    for (let ix = 0; ix < rx; ix += step) {
      for (let iy = 0; iy < ry; iy += step) {
        const d = Math.hypot(ix / rx, iy / ry);
        if (d > 1) continue;
        const radius = (1 - d) * 2.8;
        if (radius < 0.7) continue;
        ctx.globalAlpha = alpha * (1 - d * 0.65);
        ctx.beginPath();
        ctx.arc(cx + dx * (ix + 8), cy + dy * (iy + 8), radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawVaultDoor(ctx, cx, cy, outerR, timeSec) {
  ctx.save();

  // Heavy recessed masonry archway
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR + 18, Math.PI, 0, false);
  ctx.lineTo(cx + outerR + 18, cy + outerR + 8);
  ctx.lineTo(cx - outerR - 18, cy + outerR + 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Steel vault surround ring with soft amber-cyan glow
  const glow = ctx.createRadialGradient(cx, cy, outerR * 0.4, cx, cy, outerR + 30);
  glow.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
  glow.addColorStop(0.55, 'rgba(251, 191, 36, 0.14)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR + 30, 0, Math.PI * 2);
  ctx.fill();

  // Outer door frame steel disc
  const frameGrad = ctx.createLinearGradient(cx - outerR, cy - outerR, cx + outerR, cy + outerR);
  frameGrad.addColorStop(0, '#94a3b8');
  frameGrad.addColorStop(0.5, '#475569');
  frameGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = frameGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Locking bolts around perimeter
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12;
    const bx = cx + Math.cos(a) * (outerR - 6);
    const by = cy + Math.sin(a) * (outerR - 6);
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Inner brushed steel vault plate
  const innerR = outerR * 0.78;
  const plateGrad = ctx.createRadialGradient(cx - innerR * 0.3, cy - innerR * 0.3, 4, cx, cy, innerR);
  plateGrad.addColorStop(0, '#cbd5e1');
  plateGrad.addColorStop(0.45, '#64748b');
  plateGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = plateGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Heavy steel locking bars extending left & right
  ctx.fillStyle = '#94a3b8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  for (const dir of [-1, 1]) {
    roundRectPath(ctx, cx + dir * (innerR * 0.78) - 5, cy - 16, 10, 8, 2);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, cx + dir * (innerR * 0.78) - 5, cy + 8, 10, 8, 2);
    ctx.fill();
    ctx.stroke();
  }

  // Slowly glinting brass spoked wheel
  const wheelRot = Math.sin(timeSec * 0.4) * 0.14 + 0.2;
  const wheelR = innerR * 0.56;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(wheelRot);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7.5;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * wheelR, Math.sin(a) * wheelR);
    ctx.stroke();
  }
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 4;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * wheelR, Math.sin(a) * wheelR);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 3.6;
  ctx.stroke();

  // Wheel center hub
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawBankerDeskLamp(ctx, x, y, timeSec) {
  ctx.save();
  // Warm golden pool on mahogany counter
  const flicker = 0.92 + 0.08 * Math.sin(timeSec * 3.1 + x * 0.07);
  const pool = ctx.createRadialGradient(x, y + 6, 3, x, y + 10, 44);
  pool.addColorStop(0, `rgba(253, 224, 71, ${0.42 * flicker})`);
  pool.addColorStop(0.5, `rgba(16, 185, 129, ${0.14 * flicker})`);
  pool.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.ellipse(x, y + 10, 44, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  // Brass base + stem
  ctx.fillStyle = '#d97706';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  roundRectPath(ctx, x - 8, y - 2, 16, 5, 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y - 2);
  ctx.lineTo(x, y - 15);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Emerald glass shade
  ctx.fillStyle = '#10b981';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x - 12, y - 13);
  ctx.quadraticCurveTo(x, y - 25, x + 12, y - 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Bright highlight strip on glass shade
  ctx.fillStyle = '#a7f3d0';
  ctx.fillRect(x - 6, y - 18, 12, 2.5);
  ctx.restore();
}

function drawTellerCounter(ctx, cx, baseY, width, label, timeSec) {
  const halfW = width / 2;
  const x = cx - halfW;
  const woodTopY = baseY - 38;
  const woodH = 38;
  const glassTopY = woodTopY - 46;
  const glassH = 46;

  ctx.save();

  // Subtle drop shadow behind counter onto floor
  ctx.fillStyle = 'rgba(9, 13, 22, 0.34)';
  ctx.fillRect(x + 4, baseY - 2, width, 10);

  // Open cash drawer / stacked bill bundles behind glass
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  roundRectPath(ctx, cx - 32, woodTopY - 12, 64, 12, 2);
  ctx.fill();
  ctx.stroke();
  for (let b = 0; b < 3; b++) {
    const bx = cx - 26 + b * 19;
    ctx.fillStyle = b === 1 ? '#34d399' : '#22c55e';
    ctx.fillRect(bx, woodTopY - 10, 14, 7);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(bx + 5, woodTopY - 10, 4, 7);
  }

  // Thick translucent bulletproof glass pane
  const glassGrad = ctx.createLinearGradient(x, glassTopY, x + width, woodTopY);
  glassGrad.addColorStop(0, 'rgba(186, 230, 253, 0.28)');
  glassGrad.addColorStop(0.5, 'rgba(224, 242, 254, 0.14)');
  glassGrad.addColorStop(1, 'rgba(125, 211, 252, 0.26)');
  ctx.fillStyle = glassGrad;
  ctx.fillRect(x + 6, glassTopY, width - 12, glassH);

  // Diagonal bulletproof glass reflection streaks
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 6, glassTopY, width - 12, glassH);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  for (const offset of [22, 68, 124]) {
    ctx.beginPath();
    ctx.moveTo(x + offset, glassTopY + glassH);
    ctx.lineTo(x + offset + 12, glassTopY + glassH);
    ctx.lineTo(x + offset + 30, glassTopY);
    ctx.lineTo(x + offset + 18, glassTopY);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Brass service grille bars + rounded speaking aperture
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 2.4;
  for (let gx = x + 18; gx < x + width - 12; gx += 20) {
    if (Math.abs(gx - cx) < 28) continue;
    ctx.beginPath();
    ctx.moveTo(gx, glassTopY + 3);
    ctx.lineTo(gx, woodTopY - 2);
    ctx.stroke();
  }
  // Center speaking arch
  ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(cx, woodTopY - 12, 18, Math.PI, 0, false);
  ctx.lineTo(cx + 18, woodTopY);
  ctx.lineTo(cx - 18, woodTopY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Steel/brass frame around glass
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 5, glassTopY, width - 10, glassH);
  ctx.fillStyle = '#fbbf24';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  roundRectPath(ctx, x, glassTopY - 6, width, 8, 2);
  ctx.fill();
  ctx.stroke();

  // Green banker desk lamp on left edge of counter
  drawBankerDeskLamp(ctx, x + 28, woodTopY + 2, timeSec);

  // Overhead dark-navy + brass counter plaque ("SCHALTER X")
  const signW = 92;
  const signH = 19;
  const signX = cx - signW / 2;
  const signY = glassTopY - 26;
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  roundRectPath(ctx, signX, signY, signW, signH, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fde68a';
  ctx.font = '900 10.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, signY + 13);

  // Dark mahogany counter top slab
  ctx.fillStyle = '#78350f';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  roundRectPath(ctx, x - 4, woodTopY - 2, width + 8, 8, 2);
  ctx.fill();
  ctx.stroke();
  // Specular wood edge highlight
  ctx.fillStyle = 'rgba(253, 230, 138, 0.35)';
  ctx.fillRect(x, woodTopY - 0.5, width, 2);

  // Dark mahogany paneled front
  const frontGrad = ctx.createLinearGradient(x, woodTopY + 6, x, baseY);
  frontGrad.addColorStop(0, '#5c2614');
  frontGrad.addColorStop(1, '#32140c');
  ctx.fillStyle = frontGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.fillRect(x, woodTopY + 6, width, woodH - 6);
  ctx.strokeRect(x, woodTopY + 6, width, woodH - 6);

  // Recessed brass-trimmed mahogany molding panels
  const panelCount = 3;
  const gap = 10;
  const pw = (width - gap * (panelCount + 1)) / panelCount;
  for (let i = 0; i < panelCount; i++) {
    const px = x + gap + i * (pw + gap);
    const py = woodTopY + 12;
    const ph = woodH - 18;
    ctx.fillStyle = '#451a03';
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 1.6;
    roundRectPath(ctx, px, py, pw, ph, 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawVelvetStanchion(ctx, x1, y1, x2, y2) {
  ctx.save();
  // Draped crimson velvet rope
  const midX = (x1 + x2) / 2;
  const midY = Math.max(y1, y2) + 22;
  ctx.beginPath();
  ctx.moveTo(x1, y1 - 24);
  ctx.quadraticCurveTo(midX, midY - 12, x2, y2 - 24);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x1, y1 - 24);
  ctx.quadraticCurveTo(midX, midY - 12, x2, y2 - 24);
  ctx.strokeStyle = '#be123c';
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x1, y1 - 25.5);
  ctx.quadraticCurveTo(midX, midY - 13.5, x2, y2 - 25.5);
  ctx.strokeStyle = '#fb7185';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Brass stanchion posts
  for (const [px, py] of [[x1, y1], [x2, y2]]) {
    ctx.fillStyle = 'rgba(9, 13, 22, 0.38)';
    ctx.beginPath();
    ctx.ellipse(px, py + 2, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#d97706';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(px, py, 9, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(px - 2.6, py - 30, 5.2, 30);
    ctx.strokeRect(px - 2.6, py - 30, 5.2, 30);

    ctx.beginPath();
    ctx.arc(px, py - 32, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawBankCounterHall(ctx, timeSec, flashColor, flashAlpha) {
  ctx.save();

  // 1. Grand Bank Hall Back Wall (rich warm slate & cream marble wainscoting)
  const wallGrad = ctx.createLinearGradient(0, 0, 0, 206);
  wallGrad.addColorStop(0, '#1e293b');
  wallGrad.addColorStop(0.55, '#334155');
  wallGrad.addColorStop(1, '#475569');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, CANVAS_W, 208);

  // Subtle cream decorative wall panels between pilasters
  ctx.fillStyle = 'rgba(241, 245, 249, 0.08)';
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.25)';
  ctx.lineWidth = 1.5;
  for (const [px, pw] of [[32, 172], [228, 304], [556, 172]]) {
    roundRectPath(ctx, px, 28, pw, 152, 4);
    ctx.fill();
    ctx.stroke();
  }

  // Gilded ceiling cornice band + subtle alarm pulse
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, CANVAS_W, 20);
  ctx.fillStyle = '#d97706';
  ctx.fillRect(0, 18, CANVAS_W, 5);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, 23);
  ctx.lineTo(CANVAS_W, 23);
  ctx.stroke();

  // Subtle pulsing crimson heist alarm lights tucked into the cornice
  const alarmPulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(timeSec * 6.5));
  for (const ax of [52, 708]) {
    const aGlow = ctx.createRadialGradient(ax, 14, 2, ax, 14, 62);
    aGlow.addColorStop(0, `rgba(239, 68, 68, ${0.42 * alarmPulse})`);
    aGlow.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = aGlow;
    ctx.beginPath();
    ctx.arc(ax, 14, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(248, 113, 113, ${0.65 + 0.35 * alarmPulse})`;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(ax, 12, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Tall fluted marble pilasters framing the hall
  for (const colX of [6, 204, 530, 728]) {
    const colW = 26;
    const colGrad = ctx.createLinearGradient(colX, 0, colX + colW, 0);
    colGrad.addColorStop(0, '#cbd5e1');
    colGrad.addColorStop(0.45, '#f8fafc');
    colGrad.addColorStop(1, '#94a3b8');
    ctx.fillStyle = colGrad;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.fillRect(colX, 23, colW, 184);
    ctx.strokeRect(colX, 23, colW, 184);
    // Fluting lines
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.32)';
    ctx.lineWidth = 1.2;
    for (const fOff of [7, 13, 19]) {
      ctx.beginPath();
      ctx.moveTo(colX + fOff, 32);
      ctx.lineTo(colX + fOff, 196);
      ctx.stroke();
    }
    // Gold capital
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    roundRectPath(ctx, colX - 4, 22, colW + 8, 10, 2);
    ctx.fill();
    ctx.stroke();
  }

  // Glowing steel Bank Vault Door centered in grand back wall
  drawVaultDoor(ctx, CANVAS_W / 2, 102, 54, timeSec);

  // Subtle corner Pop-Art halftone dots
  drawHalftoneCornerDots(ctx, CANVAS_W, CANVAS_H, '#fbbf24', 0.14);

  // 2. Polished Cream & Slate Marble Floor with Perspective Tile Grid
  const floorTopY = 206;
  const floorGrad = ctx.createLinearGradient(0, floorTopY, 0, CANVAS_H);
  floorGrad.addColorStop(0, '#cbd5e1');
  floorGrad.addColorStop(0.32, '#e2e8f0');
  floorGrad.addColorStop(0.68, '#94a3b8');
  floorGrad.addColorStop(1, '#475569');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, floorTopY, CANVAS_W, CANVAS_H - floorTopY);

  // Perspective marble checkerboard tiles & warm brass inlay lines
  const vpX = CANVAS_W / 2;
  const vpY = 86;
  const cols = 10;
  const rows = 6;
  for (let r = 0; r < rows; r++) {
    const t0 = r / rows;
    const t1 = (r + 1) / rows;
    const y0 = floorTopY + Math.pow(t0, 1.38) * (CANVAS_H - floorTopY);
    const y1 = floorTopY + Math.pow(t1, 1.38) * (CANVAS_H - floorTopY);
    for (let c = -cols / 2; c < cols / 2; c++) {
      const worldX0 = c * 110;
      const worldX1 = (c + 1) * 110;
      const s0 = (y0 - vpY) / (CANVAS_H - vpY);
      const s1 = (y1 - vpY) / (CANVAS_H - vpY);
      const x00 = vpX + worldX0 * s0;
      const x10 = vpX + worldX1 * s0;
      const x01 = vpX + worldX0 * s1;
      const x11 = vpX + worldX1 * s1;
      const isDark = (Math.abs(c) + r) % 2 === 0;
      ctx.fillStyle = isDark ? 'rgba(51, 65, 85, 0.24)' : 'rgba(248, 250, 252, 0.28)';
      ctx.beginPath();
      ctx.moveTo(x00, y0);
      ctx.lineTo(x10, y0);
      ctx.lineTo(x11, y1);
      ctx.lineTo(x01, y1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.24)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  // Warm brass runner inlay border along the teller zone
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, 224);
  ctx.lineTo(CANVAS_W, 224);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 294);
  ctx.lineTo(CANVAS_W, 294);
  ctx.stroke();

  // Floor horizon ink line
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, floorTopY);
  ctx.lineTo(CANVAS_W, floorTopY);
  ctx.stroke();

  // 3. Three Elevated Bank Teller Counters (SCHALTER 1 / 2 / 3)
  drawTellerCounter(ctx, 146, 210, 178, 'SCHALTER 1', timeSec);
  drawTellerCounter(ctx, 380, 210, 194, 'SCHALTER 2', timeSec);
  drawTellerCounter(ctx, 614, 210, 178, 'SCHALTER 3', timeSec);

  // 4. Velvet red stanchion ropes along left & right edges
  drawVelvetStanchion(ctx, 18, 274, 58, 252);
  drawVelvetStanchion(ctx, CANVAS_W - 58, 252, CANVAS_W - 18, 274);

  // Subtle floor vignette near bottom for crisp player/squad readability
  const botGrad = ctx.createLinearGradient(0, 300, 0, CANVAS_H);
  botGrad.addColorStop(0, 'rgba(9, 13, 22, 0)');
  botGrad.addColorStop(0.5, 'rgba(9, 13, 22, 0.34)');
  botGrad.addColorStop(1, 'rgba(9, 13, 22, 0.72)');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, 300, CANVAS_W, CANVAS_H - 300);

  // Optional hit / shot screen flash
  if (flashColor && flashAlpha > 0) {
    ctx.fillStyle = flashColor;
    ctx.globalAlpha = clamp(flashAlpha, 0, 0.45);
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

function drawForegroundBarricades(ctx, theme, isBankHall, coverSlots, drawThemedCoverPropFn) {
  ctx.save();
  // Dark tactical floor strip for player/gang line clarity
  ctx.fillStyle = 'rgba(9, 13, 22, 0.62)';
  ctx.fillRect(28, 336, CANVAS_W - 56, 68);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.strokeRect(28, 336, CANVAS_W - 56, 68);

  if (isBankHall) {
    // Crisp marble & brass bank barricade desks protecting the squad
    for (const slot of coverSlots) {
      const x = slot.x;
      const y = 312;
      const w = slot.w;
      const h = 28;
      // Top bevel marble slab
      ctx.fillStyle = '#f1f5f9';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 6, y - 6);
      ctx.lineTo(x + w + 6, y - 6);
      ctx.lineTo(x + w, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Front marble desk panel
      const mg = ctx.createLinearGradient(x, y, x, y + h);
      mg.addColorStop(0, '#cbd5e1');
      mg.addColorStop(1, '#64748b');
      ctx.fillStyle = mg;
      roundRectPath(ctx, x, y, w, h, 3);
      ctx.fill();
      ctx.stroke();

      // Subtle diagonal marble vein
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x + 12, y + h - 4);
      ctx.lineTo(x + 38, y + 6);
      ctx.stroke();

      // Gold trim bar
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(x + 3, y + 3, w - 6, 4);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x + 3, y + 3, w - 6, 4);
    }
  } else {
    for (const slot of coverSlots) {
      if (typeof drawThemedCoverPropFn === 'function') {
        drawThemedCoverPropFn(ctx, { x: slot.x, y: 310, w: slot.w, h: 28 }, theme);
      } else {
        ctx.fillStyle = '#475569';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.5;
        roundRectPath(ctx, slot.x, 310, slot.w, 28, 3);
        ctx.fill();
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

// =============================================================================
// REAL FULL-BODY HUMAN ENEMY RENDERER (NO BUBBLE CIRCLES!)
// =============================================================================

function drawShoppingTrolley(ctx, x, y, timeSec) {
  ctx.save();
  const sway = Math.sin(timeSec * 2.2 + x * 0.03) * 0.6;
  ctx.translate(x, y + sway);

  // Trolley ground shadow
  ctx.fillStyle = 'rgba(9, 13, 22, 0.36)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 13, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Metal handle frame
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-7, -2);
  ctx.lineTo(-10, -34);
  ctx.lineTo(4, -34);
  ctx.stroke();
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Plaid lilac/red bag body
  ctx.fillStyle = '#a855f7';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  roundRectPath(ctx, -11, -28, 19, 25, 4);
  ctx.fill();
  ctx.stroke();

  // Plaid pattern stripes
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-5, -28);
  ctx.lineTo(-5, -3);
  ctx.moveTo(2, -28);
  ctx.lineTo(2, -3);
  ctx.moveTo(-11, -19);
  ctx.lineTo(8, -19);
  ctx.moveTo(-11, -11);
  ctx.lineTo(8, -11);
  ctx.stroke();

  // Bag top flap
  ctx.fillStyle = '#7e22ce';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  roundRectPath(ctx, -12, -29, 21, 7, 2);
  ctx.fill();
  ctx.stroke();

  // Wheels
  for (const wx of [-8, 6]) {
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(wx, -1, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(wx, -1, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawMuzzleFlashStar(ctx, x, y, radius) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#fef08a';
  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const spikes = 7;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? radius : radius * 0.42;
    const a = (i * Math.PI) / spikes;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWeaponSilhouette(ctx, weaponKind, muzzleStrength, isJackpot) {
  // Draws in local weapon coordinates pointing toward +Y (downward toward player)
  // Returns local muzzle tip coordinates { tx, ty }
  let tx = 0;
  let ty = 22;

  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (weaponKind === 'minigun') {
    const gunScale = isJackpot ? 1.18 : 1;
    ctx.scale(gunScale, gunScale);
    // Heavy drum + receiver
    ctx.fillStyle = '#334155';
    roundRectPath(ctx, -7, -6, 14, 16, 3);
    ctx.fill();
    ctx.stroke();
    // Ammo drum side
    ctx.fillStyle = '#f59e0b';
    roundRectPath(ctx, -12, 0, 7, 10, 2);
    ctx.fill();
    ctx.stroke();
    // Multi-barrels
    for (const bx of [-3.5, 0, 3.5]) {
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(bx - 1.3, 8, 2.6, 20);
      ctx.strokeRect(bx - 1.3, 8, 2.6, 20);
    }
    // Barrel clamp band
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-5.5, 22, 11, 3.5);
    ctx.strokeRect(-5.5, 22, 11, 3.5);
    ty = 31 * gunScale;
  } else if (weaponKind === 'rpg') {
    const gunScale = isJackpot ? 1.15 : 1;
    ctx.scale(gunScale, gunScale);
    // Olive rocket tube
    ctx.fillStyle = '#4d7c0f';
    roundRectPath(ctx, -5, -14, 10, 36, 2);
    ctx.fill();
    ctx.stroke();
    // Brass sight band
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-6, 4, 12, 4);
    ctx.strokeRect(-6, 4, 12, 4);
    // Cone warhead sticking out front
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-6, 22);
    ctx.lineTo(0, 34);
    ctx.lineTo(6, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ty = 35 * gunScale;
  } else if (weaponKind === 'bent_shotgun') {
    // Hilarious curved bent barrel shotgun
    ctx.fillStyle = '#78350f';
    roundRectPath(ctx, -4, -6, 8, 12, 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(0, 5);
    ctx.quadraticCurveTo(10, 16, 4, 26);
    ctx.stroke();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3.6;
    ctx.stroke();
    tx = 4;
    ty = 28;
  } else if (weaponKind === 'shotgun') {
    ctx.fillStyle = '#78350f';
    roundRectPath(ctx, -3.5, -5, 7, 11, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#334155';
    ctx.fillRect(-3.2, 5, 6.4, 22);
    ctx.strokeRect(-3.2, 5, 6.4, 22);
    // Pump forend
    ctx.fillStyle = '#b45309';
    ctx.fillRect(-4.4, 13, 8.8, 6);
    ctx.strokeRect(-4.4, 13, 8.8, 6);
    ty = 29;
  } else if (weaponKind === 'rifle' || weaponKind === 'sniper' || weaponKind === 'railgun') {
    const barrelCol = weaponKind === 'railgun' ? '#22d3ee' : '#475569';
    ctx.fillStyle = weaponKind === 'railgun' ? '#0f172a' : '#1e293b';
    roundRectPath(ctx, -3.5, -6, 7, 18, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = barrelCol;
    const len = weaponKind === 'sniper' ? 20 : 15;
    ctx.fillRect(-2, 10, 4, len);
    ctx.strokeRect(-2, 10, 4, len);
    // Magazine
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(2, 6, 4.2, 6.5);
    ctx.strokeRect(2, 6, 4.2, 6.5);
    ty = 10 + len + 2;
  } else if (weaponKind === 'smg') {
    ctx.fillStyle = '#1e293b';
    roundRectPath(ctx, -4, -4, 8, 15, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#64748b';
    ctx.fillRect(-2, 10, 4, 9);
    ctx.strokeRect(-2, 10, 4, 9);
    ty = 21;
  } else if (weaponKind === 'katana') {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-2.5, -5, 5, 9);
    ctx.strokeRect(-2.5, -5, 5, 9);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-5.5, 3, 11, 3);
    ctx.strokeRect(-5.5, 3, 11, 3);
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(-2.2, 6);
    ctx.lineTo(2.2, 6);
    ctx.lineTo(0, 30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ty = 30;
  } else if (weaponKind === 'bat') {
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.moveTo(-2.2, -4);
    ctx.lineTo(2.2, -4);
    ctx.lineTo(4.6, 22);
    ctx.lineTo(-4.6, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ty = 22;
  } else if (weaponKind === 'handbag') {
    ctx.fillStyle = '#ec4899';
    roundRectPath(ctx, -7, 2, 14, 13, 3);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 2, 4, Math.PI, 0, false);
    ctx.stroke();
    ty = 16;
  } else {
    // Crisp pistol
    ctx.fillStyle = '#334155';
    roundRectPath(ctx, -3, -2, 6, 17, 1.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-1.8, 12, 3.6, 5);
    ctx.strokeRect(-1.8, 12, 3.6, 5);
    ty = 19;
  }

  if (muzzleStrength > 0) {
    drawMuzzleFlashStar(ctx, tx, ty, 11 + muzzleStrength * 10);
  }

  ctx.restore();
  return { tx, ty };
}

function drawShootoutEnemyCharacter(ctx, en, slotIndex, weaponsCatalog, isTargeted, nowMs) {
  const timeSec = nowMs / 1000;
  const archetype = en.archetype || 'guard';
  const ew = resolveWeapon(weaponsCatalog, en.weaponId);
  const weaponKind = classifyWeaponVisual(en.weaponId, ew?.fireStyle);
  const breathe = Math.sin(timeSec * 3.8 + en.bobPhase) * 1.8;
  const strafeTilt = clamp(en.vx / 180, -0.1, 0.1);
  const recoilOffset = en.recoil > 0 ? -en.recoil * 14 : 0;
  const isWarning = en.attackTimer > 0 && en.attackTimer < 0.72;
  const warnRatio = isWarning ? clamp(1 - en.attackTimer / 0.72, 0, 1) : 0;
  const hitFlashActive = en.hitFlash > 0;
  const scale = archetype === 'bouncer' ? 1.08 : archetype === 'oma' ? 0.96 : 1.0;

  ctx.save();
  // Ground position: en.y is center of torso; feet sit at en.y + 30
  const feetY = en.y + 30;

  // Shopping trolley next to Jackpot / regular Oma
  if (archetype === 'oma') {
    drawShoppingTrolley(ctx, en.x - 29, feetY, timeSec);
  }

  // Elliptical ground shadow
  ctx.fillStyle = 'rgba(9, 13, 22, 0.42)';
  ctx.beginPath();
  ctx.ellipse(en.x, feetY + 1, 20 * scale, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Optional golden jackpot aura ring on the marble floor
  if (en.isJackpot) {
    ctx.strokeStyle = `rgba(250, 204, 21, ${0.55 + 0.35 * Math.sin(timeSec * 7)})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(en.x, feetY + 1, 24 * scale, 8.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subtle target ring on floor when hovered/targeted
  if (isTargeted) {
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(en.x, feetY + 2, 23 * scale, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.translate(en.x, en.y + breathe + recoilOffset);
  ctx.rotate(strafeTilt);
  ctx.scale(scale, scale);

  // Palette per archetype
  let legColor = '#1e3a8a';
  let bootColor = '#0f172a';
  let torsoColor = '#1e40af';
  let skinColor = '#f5cba7';
  let trimColor = '#e2e8f0';

  if (archetype === 'sek') {
    legColor = '#1f2937';
    torsoColor = '#111827';
    trimColor = '#38bdf8';
  } else if (archetype === 'bouncer') {
    legColor = '#18181b';
    torsoColor = '#27272a';
    trimColor = '#ef4444';
  } else if (archetype === 'oma') {
    legColor = '#6b21a8';
    torsoColor = '#c084fc';
    bootColor = '#581c87';
    skinColor = '#f8d5b8';
    trimColor = '#fde047';
  }

  // Subtle shoulder warning glow (NOT a bubble circle!) when about to shoot
  if (isWarning) {
    ctx.save();
    ctx.strokeStyle = warnRatio > 0.65 ? '#ef4444' : '#f59e0b';
    ctx.lineWidth = 3.2;
    ctx.globalAlpha = 0.35 + warnRatio * 0.5;
    ctx.beginPath();
    ctx.ellipse(0, -4, 21, 28, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';

  // Walking stride bob
  const stride = Math.sin(timeSec * 6.4 + en.bobPhase) * 2.5;

  // 1. Legs / Skirt & Boots
  if (archetype === 'oma') {
    // Knitted floral skirt
    ctx.fillStyle = hitFlashActive ? '#ef4444' : legColor;
    ctx.beginPath();
    ctx.moveTo(-12, 8);
    ctx.lineTo(12, 8);
    ctx.lineTo(16, 23);
    ctx.lineTo(-16, 23);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Little boots
    for (const [lx, sy] of [[-7, stride], [7, -stride]]) {
      ctx.fillStyle = bootColor;
      roundRectPath(ctx, lx - 4, 22 + sy * 0.5, 8, 7, 2);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    for (const [lx, sy] of [[-8, stride], [8, -stride]]) {
      ctx.fillStyle = hitFlashActive ? '#ef4444' : legColor;
      roundRectPath(ctx, lx - 5.2, 8, 10.4, 16 + sy * 0.6, 3);
      ctx.fill();
      ctx.stroke();
      // Knee pads for SEK
      if (archetype === 'sek' && !hitFlashActive) {
        ctx.fillStyle = '#374151';
        roundRectPath(ctx, lx - 4, 14 + sy * 0.3, 8, 5, 1.5);
        ctx.fill();
        ctx.stroke();
      }
      // Heavy boots
      ctx.fillStyle = bootColor;
      roundRectPath(ctx, lx - 5.6, 23 + sy * 0.6, 11.2, 7, 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // 2. Torso / Uniform / Vest / Suit / Cardigan
  const torsoHalfW = archetype === 'bouncer' ? 16 : 13.5;
  ctx.fillStyle = hitFlashActive ? '#ef4444' : torsoColor;
  roundRectPath(ctx, -torsoHalfW, -16, torsoHalfW * 2, 26, 5);
  ctx.fill();
  ctx.stroke();

  if (!hitFlashActive) {
    if (archetype === 'guard') {
      // Security uniform shirt collar, dark tie, belt & silver badge
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(-5, -16);
      ctx.lineTo(5, -16);
      ctx.lineTo(0, -6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-1.8, -12, 3.6, 16);
      // Belt + brass buckle
      ctx.fillStyle = '#090d16';
      ctx.fillRect(-torsoHalfW + 1, 5, torsoHalfW * 2 - 2, 4);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-4, 4.5, 8, 5);
      // Silver shield badge
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(6.5, -7, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (archetype === 'sek') {
      // Tactical armored plate carrier & mag pouches
      ctx.fillStyle = '#374151';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      roundRectPath(ctx, -10.5, -13, 21, 18, 3);
      ctx.fill();
      ctx.stroke();
      for (const mx of [-8, -2, 4]) {
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(mx, -3, 5, 7);
        ctx.strokeRect(mx, -3, 5, 7);
      }
      // Subtle cyan tactical chest strip
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-8, -11, 16, 2.5);
    } else if (archetype === 'bouncer') {
      // Crisp white shirt V + crimson red tie + suit lapels
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(-6, -16);
      ctx.lineTo(6, -16);
      ctx.lineTo(0, -1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(-2, -14);
      ctx.lineTo(2, -14);
      ctx.lineTo(3, 1);
      ctx.lineTo(0, 4);
      ctx.lineTo(-3, 1);
      ctx.closePath();
      ctx.fill();
      // Shoulder belt highlight
      ctx.strokeStyle = '#3f3f46';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-torsoHalfW + 3, -15);
      ctx.lineTo(-5, 3);
      ctx.moveTo(torsoHalfW - 3, -15);
      ctx.lineTo(5, 3);
      ctx.stroke();
    } else if (archetype === 'oma') {
      // Cozy cardigan buttons & cream collar lace
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.moveTo(-7, -16);
      ctx.lineTo(7, -16);
      ctx.lineTo(0, -8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      for (const by of [-4, 1, 6]) {
        ctx.beginPath();
        ctx.arc(0, by, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // 3. Arms holding weapon aimed toward player
  const aimAngle = Math.atan2(344 - en.y, 380 - en.x) - Math.PI / 2;
  const clampedAim = clamp(aimAngle, -0.58, 0.58);

  ctx.save();
  // Sleeves
  ctx.fillStyle = hitFlashActive ? '#ef4444' : torsoColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  roundRectPath(ctx, -torsoHalfW - 4, -13, 8, 16, 3);
  ctx.fill();
  ctx.stroke();
  roundRectPath(ctx, torsoHalfW - 4, -13, 8, 16, 3);
  ctx.fill();
  ctx.stroke();

  // Weapon pivot right in front of chest
  ctx.translate(4, -2);
  ctx.rotate(clampedAim);
  const muzzleLocal = drawWeaponSilhouette(ctx, weaponKind, en.muzzle > 0 ? en.muzzle * 5 : 0, en.isJackpot);

  // Hands gripping weapon
  ctx.fillStyle = hitFlashActive ? '#ef4444' : skinColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(-2, 4, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(2, 10, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Sleek thin amber→crimson progress ring around WEAPON TIP when telegraphing attack!
  if (isWarning) {
    const ringCol = warnRatio > 0.68 ? '#ef4444' : '#fbbf24';
    ctx.save();
    ctx.translate(muzzleLocal.tx, muzzleLocal.ty);
    // Thin outer track
    ctx.strokeStyle = 'rgba(9, 13, 22, 0.72)';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.stroke();
    // Crisp progress arc
    ctx.strokeStyle = ringCol;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * warnRatio);
    ctx.stroke();
    // Small bright center dot at tip
    ctx.fillStyle = ringCol;
    ctx.beginPath();
    ctx.arc(0, 0, 2.5 + warnRatio * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // 4. Head, Eyes & Archetype Headgear
  const headY = -27;
  // Neck
  ctx.fillStyle = hitFlashActive ? '#ef4444' : skinColor;
  ctx.fillRect(-4, -19, 8, 5);
  // Head circle
  ctx.fillStyle = hitFlashActive ? '#ef4444' : skinColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, headY, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!hitFlashActive) {
    if (archetype === 'guard') {
      // Peaked navy security cap with gold badge
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, headY - 7, 13, 6.5, 0, Math.PI, 0, false);
      ctx.fill();
      ctx.stroke();
      // Visor brim
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.ellipse(0, headY - 6, 12, 3, 0, 0, Math.PI, false);
      ctx.fill();
      ctx.stroke();
      // Gold emblem
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(0, headY - 10, 2.4, 0, Math.PI * 2);
      ctx.fill();
      // Stern eyes & brow
      ctx.fillStyle = INK;
      ctx.fillRect(-5, headY - 1, 2.6, 2.6);
      ctx.fillRect(2.4, headY - 1, 2.6, 2.6);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-6, headY - 3);
      ctx.lineTo(-2, headY - 2);
      ctx.moveTo(6, headY - 3);
      ctx.lineTo(2, headY - 2);
      ctx.stroke();
    } else if (archetype === 'sek') {
      // Charcoal ballistic helmet + glossy blue visor
      ctx.fillStyle = '#111827';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, headY - 2, 12.2, Math.PI * 0.96, Math.PI * 0.04, false);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Visor band with glossy blue glint
      ctx.fillStyle = '#0ea5e9';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      roundRectPath(ctx, -9.5, headY - 3, 19, 7, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(-7, headY - 1.5, 9, 2);
      // Chin strap
      ctx.strokeStyle = '#374151';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-8, headY + 3);
      ctx.lineTo(0, headY + 10);
      ctx.lineTo(8, headY + 3);
      ctx.stroke();
    } else if (archetype === 'bouncer') {
      // Slicked dark hair
      ctx.fillStyle = '#18181b';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, headY - 4, 10.5, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Cool dark sunglasses
      ctx.fillStyle = '#090d16';
      roundRectPath(ctx, -9, headY - 2.5, 8, 5, 1.2);
      ctx.fill();
      roundRectPath(ctx, 1, headY - 2.5, 8, 5, 1.2);
      ctx.fill();
      ctx.fillRect(-1.5, headY - 1.2, 3, 1.5);
      // Lens glint
      ctx.fillStyle = 'rgba(248, 250, 252, 0.55)';
      ctx.fillRect(-7.5, headY - 1.5, 3, 1.5);
      ctx.fillRect(2.5, headY - 1.5, 3, 1.5);
      // Stern mouth
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-3.5, headY + 5.5);
      ctx.lineTo(3.5, headY + 5);
      ctx.stroke();
    } else if (archetype === 'oma') {
      // Silver hair bun on top
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, headY - 13, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Curly silver hair arc
      ctx.beginPath();
      ctx.arc(0, headY - 4, 11.4, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Cute round glasses
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(-4.2, headY, 3.6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(4.2, headY, 3.6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-4.2, headY, 1.4, 0, Math.PI * 2);
      ctx.arc(4.2, headY, 1.4, 0, Math.PI * 2);
      ctx.fill();
      // Mischievous grin
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, headY + 4, 3.2, 0.15, Math.PI - 0.15);
      ctx.stroke();
    }
  }

  ctx.restore();

  // ===========================================================================
  // UI OVERLAYS (UNROTATED FOR CRISP PIXEL READABILITY)
  // ===========================================================================
  const topY = en.y - 52 * scale + breathe;

  // Jackpot gold pill badge above HP bar
  if (en.isJackpot) {
    const jw = 68;
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    roundRectPath(ctx, en.x - jw / 2, topY - 24, jw, 14, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = '900 8.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('★ JACKPOT', en.x, topY - 14);
  }

  // Clean HP bar (#10b981 -> #f59e0b -> #ef4444)
  const hpRatio = clamp(en.hp / Math.max(1, en.maxHp), 0, 1);
  const barW = 54;
  const barH = 7;
  ctx.fillStyle = INK;
  roundRectPath(ctx, en.x - barW / 2 - 1, topY - 7, barW + 2, barH + 2, 3);
  ctx.fill();
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(en.x - barW / 2, topY - 6, barW, barH);
  ctx.fillStyle = getHpColor(hpRatio);
  ctx.fillRect(en.x - barW / 2, topY - 6, barW * hpRatio, barH);

  // Crisp [1] / [2] / [3] quick-target pill beside/above HP bar
  const pillX = en.x - barW / 2 - 19;
  const pillY = topY - 10;
  ctx.fillStyle = isTargeted ? '#fbbf24' : '#0f172a';
  ctx.strokeStyle = isTargeted ? INK : '#fbbf24';
  ctx.lineWidth = 1.8;
  roundRectPath(ctx, pillX, pillY, 17, 13, 3.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = isTargeted ? INK : '#fde68a';
  ctx.font = '900 9.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(slotIndex + 1), pillX + 8.5, pillY + 9.5);

  // Neat dark weapon nameplate underneath enemy feet
  const plateLabel = `${ew?.emoji || '🔫'} ${ew?.shortName || ew?.name || 'Waffe'}`;
  ctx.font = 'bold 9.5px "Space Grotesk", system-ui, sans-serif';
  const plateW = Math.max(66, Math.min(126, ctx.measureText(plateLabel).width + 14));
  const plateX = en.x - plateW / 2;
  const plateY = feetY + 5;
  ctx.fillStyle = 'rgba(9, 13, 22, 0.86)';
  ctx.strokeStyle = en.isJackpot ? '#facc15' : '#475569';
  ctx.lineWidth = 1.6;
  roundRectPath(ctx, plateX, plateY, plateW, 15, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = en.isJackpot ? '#fde047' : '#e2e8f0';
  ctx.textAlign = 'center';
  ctx.fillText(plateLabel, en.x, plateY + 11);
}

// Crisp fallback Pop-Art character if drawCharacterFn isn't passed (e.g. standalone tests)
function drawFallbackAllyCharacter(ctx, x, y, primaryColor, accentColor, muzzleActive, nowMs, scale = 1) {
  const breathe = Math.sin(nowMs / 260 + x * 0.05) * 1.4;
  ctx.save();
  ctx.translate(x, y + breathe);
  ctx.scale(scale, scale);

  // Shadow
  ctx.fillStyle = 'rgba(9, 13, 22, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  // Back/shoulders
  ctx.fillStyle = primaryColor;
  roundRectPath(ctx, -12, -10, 24, 22, 6);
  ctx.fill();
  ctx.stroke();
  // Jacket accent stripe
  ctx.fillStyle = accentColor;
  ctx.fillRect(-4, -9, 8, 20);
  // Head
  ctx.fillStyle = '#f5cba7';
  ctx.beginPath();
  ctx.arc(0, -18, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Hair cap (viewed from behind)
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(0, -19, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (muzzleActive) {
    drawMuzzleFlashStar(ctx, 8, -22, 11);
  }
  ctx.restore();
}

function drawCrosshair(ctx, aimX, aimY, locked, recoilBoost) {
  const r = 15 + recoilBoost * 10;
  ctx.save();
  ctx.translate(aimX, aimY);
  const col = locked ? '#fbbf24' : '#ef4444';

  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = col;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  const tickIn = r * 0.45;
  const tickOut = r + 7;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(dx * tickIn, dy * tickIn);
    ctx.lineTo(dx * tickOut, dy * tickOut);
    ctx.stroke();
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(dx * tickIn, dy * tickIn);
    ctx.lineTo(dx * tickOut, dy * tickOut);
    ctx.stroke();
  }

  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(0, 0, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// =============================================================================
// MAIN EXPORT
// =============================================================================

export function launchBankRobberyV2(container, player, config = {}, deps = {}, onFinish = () => {}) {
  const thePlayer = player && typeof player === 'object' ? player : {
    id: 'prollo',
    name: 'Prollo',
    stats: { kraft: 50, hirn: 50, charme: 50 },
    gangMembers: [],
    equippedWeapon: 'pistole',
  };

  const {
    sound = null,
    weaponsCatalog = null,
    drawCharacterFn = null,
    getActiveSquad = null,
    ensureGangRoster = null,
    rollEnemyLoadout = null,
    resolveJackpotLoot = null,
    computeHitAndSpread = null,
    createRealtimePokemonCompanions = null,
    stepAndDrawRealtimePokemon = null,
    resolveMicroChallengeTheme = null,
    drawMicroChallengeBackdrop = null,
    drawThemedCoverProp = null,
    giveHotMoney = null,
    showBriefing = null,
  } = deps || {};

  if (typeof ensureGangRoster === 'function') {
    try {
      ensureGangRoster(thePlayer);
    } catch {
      // Safe optional dep
    }
  }

  const buildingId = String(config?.buildingId || '').toLowerCase();
  const theme = (() => {
    if (typeof resolveMicroChallengeTheme === 'function') {
      try {
        const resolved = resolveMicroChallengeTheme({ ...config, kind: 'tactical_shootout' }, buildingId);
        if (resolved && resolved.id) return resolved;
      } catch {
        // Fallback below
      }
    }
    return FALLBACK_THEME;
  })();

  const isBankHall = theme.id === 'bank_vault' || buildingId === 'bank' || !drawMicroChallengeBackdrop;
  const playerWeapon = resolveWeapon(weaponsCatalog, thePlayer.equippedWeapon);
  const effectiveStat = clamp((Number(config?.statValue) || Number(thePlayer?.stats?.kraft) || 55) + (Number(config?.bonusEase) || 0), 15, 115);
  const gangCount = Array.isArray(thePlayer.gangMembers) ? thePlayer.gangMembers.length : 0;
  const gangShieldBonus = gangCount * 15;
  const maxShieldHp = 100 + gangShieldBonus;
  const targetKills = TARGET_KILLS;

  let shieldHp = maxShieldHp;
  let kills = 0;
  let finished = false;
  let cleanedUp = false;
  let exitDispatched = false;
  let closeBriefingFn = null;
  let shell = null;
  let readyOverlay = null;
  let rafId = 0;
  let autoExitTimerId = 0;
  let enemies = [];
  let jackpotKills = [];
  let tracers = [];
  let popups = [];
  let squad = [];
  let pokes = [];
  let spawnCount = 0;
  let spawnTimer = 0.25;
  let aimX = CANVAS_W / 2;
  let aimY = 236;
  let playerMuzzle = 0;
  let playerShotCooldown = 0;
  let crosshairRecoil = 0;
  let screenFlashColor = null;
  let screenFlashAlpha = 0;
  let screenShake = 0;
  let lastFrameMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  let finishPayload = null;
  const heldKeys = new Set();
  const cleanupListeners = [];

  // Initialize gang squad immediately so __PLF_MICRO_STATE__ is accurate right away
  try {
    const rawSquad = typeof getActiveSquad === 'function' ? getActiveSquad(thePlayer, 4) : [];
    const list = Array.isArray(rawSquad) ? rawSquad.slice(0, 4) : [];
    const slotXs = getSquadSlots(list.length);
    squad = list.map((memberProfile, idx) => ({
      profile: memberProfile,
      x: slotXs[idx] ?? 180 + idx * 120,
      y: 344,
      weaponId: memberProfile?.weaponId || memberProfile?.startWeapon || 'pistole',
      hirn: Number.isFinite(memberProfile?.hirn) ? memberProfile.hirn : 50,
      cd: 0.72 + idx * 0.26,
      muzzle: 0,
    }));
  } catch {
    squad = [];
  }

  // Initialize active Pokémon companions
  try {
    const rawPokes = typeof createRealtimePokemonCompanions === 'function'
      ? createRealtimePokemonCompanions(thePlayer, 380, 348, [-74, 74])
      : [];
    pokes = Array.isArray(rawPokes) ? rawPokes : [];
  } catch {
    pokes = [];
  }

  // Pre-seed 2 cover barricade slots left & right of center player, plus right flank
  const coverSlots = [
    { x: 64, w: 170 },
    { x: 295, w: 170 },
    { x: 526, w: 170 },
  ];

  // Expose live state hook for verification & debugging
  function syncMicroStateHook() {
    if (typeof window === 'undefined') return;
    window.__PLF_MICRO_STATE__ = () => ({
      kind: 'tactical_shootout',
      themeId: theme.id,
      themeLabel: theme.label,
      pokemonCount: pokes.length,
      finished,
      enemiesDefeated: kills,
      targetKills,
      shieldHp: Math.round(shieldHp),
      maxShieldHp,
      squadCount: squad.length,
      readyWaiting: Boolean(readyOverlay?.isWaiting()),
      hasRealCharacters: true,
      hasExitBtn: Boolean(container?.querySelector?.('#mc-exit-btn')),
      forceWin: () => finishMatch(true),
      forceLose: () => finishMatch(false),
    });
  }

  syncMicroStateHook();

  function safePlay(methodName) {
    try {
      sound?.[methodName]?.();
    } catch {
      // Ignore audio failures
    }
  }

  function completeOnce() {
    if (exitDispatched || cleanedUp) return;
    exitDispatched = true;
    if (autoExitTimerId) {
      clearTimeout(autoExitTimerId);
      autoExitTimerId = 0;
    }
    const payload = finishPayload || { won: false, performanceRatio: 0 };
    destroyAll();
    try {
      onFinish(payload);
    } catch {
      // Guard caller callback errors
    }
  }

  function destroyAll() {
    if (cleanedUp) return;
    cleanedUp = true;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (autoExitTimerId) {
      clearTimeout(autoExitTimerId);
      autoExitTimerId = 0;
    }
    if (typeof closeBriefingFn === 'function') {
      try {
        closeBriefingFn();
      } catch {
        // Ignore
      }
      closeBriefingFn = null;
    }
    while (cleanupListeners.length > 0) {
      const fn = cleanupListeners.pop();
      try {
        fn();
      } catch {
        // Ignore
      }
    }
    if (readyOverlay) {
      try {
        readyOverlay.destroy();
      } catch {
        // Ignore
      }
      readyOverlay = null;
    }
    if (shell) {
      try {
        shell.destroy();
      } catch {
        // Ignore
      }
      shell = null;
    }
    if (typeof window !== 'undefined' && window.__PLF_MICRO_STATE__) {
      try {
        delete window.__PLF_MICRO_STATE__;
      } catch {
        window.__PLF_MICRO_STATE__ = undefined;
      }
    }
  }

  function spawnEnemy() {
    if (enemies.length >= MAX_ACTIVE_ENEMIES || kills + enemies.length >= targetKills) return;
    const laneIndex = enemies.length % 3;
    const laneCenters = isBankHall ? [146, 380, 614] : [170, 380, 590];
    const usedLanes = new Set(enemies.map((en) => en.laneIndex));
    let chosenLane = laneIndex;
    for (let li = 0; li < 3; li++) {
      if (!usedLanes.has(li)) {
        chosenLane = li;
        break;
      }
    }
    const baseCenter = laneCenters[chosenLane] ?? 380;
    const loadout = safeRollEnemyLoadout(rollEnemyLoadout, weaponsCatalog, spawnCount, isBankHall);
    const archetype = resolveEnemyArchetype(loadout, spawnCount);
    const maxEnemyHp = Math.round(70 + (100 - effectiveStat) * 0.45 + (loadout.isJackpot ? 30 : 0) + (archetype === 'sek' ? 12 : 0));
    spawnCount++;

    enemies.push({
      id: `enemy_${spawnCount}`,
      laneIndex: chosenLane,
      x: baseCenter + (Math.random() - 0.5) * 32,
      y: 238 + (chosenLane === 1 ? 14 : 0) + (Math.random() - 0.5) * 14,
      minX: Math.max(92, baseCenter - 78),
      maxX: Math.min(CANVAS_W - 92, baseCenter + 78),
      vx: (Math.random() < 0.5 ? -1 : 1) * (28 + Math.random() * 34),
      hp: maxEnemyHp,
      maxHp: maxEnemyHp,
      attackTimer: 1.9 + Math.random() * 0.85,
      archetype,
      emoji: loadout.emoji,
      name: loadout.name,
      label: loadout.label,
      weaponId: loadout.weaponId,
      hirn: loadout.hirn,
      isJackpot: loadout.isJackpot,
      isOma: loadout.isOma,
      bonusCash: loadout.bonusCash,
      bobPhase: Math.random() * Math.PI * 2,
      hitFlash: 0,
      recoil: 0,
      muzzle: 0,
    });
  }

  let updateHudFn = () => {};

  function finishMatch(won) {
    if (finished || cleanedUp) return;
    finished = true;

    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }

    if (readyOverlay) {
      try {
        readyOverlay.destroy();
      } catch {
        // Ignore
      }
      readyOverlay = null;
    }

    const ratio = won
      ? clamp(shieldHp / Math.max(1, maxShieldHp), 0, 1)
      : clamp(kills / Math.max(1, targetKills), 0, 1);

    let lootSummary = '';
    if (won) {
      safePlay('loveFanfare');
      try {
        if (typeof resolveJackpotLoot === 'function' && jackpotKills.length > 0) {
          const loot = resolveJackpotLoot(jackpotKills, thePlayer, weaponsCatalog) || { bonusCash: 0, lootedWeapons: [] };
          const bonusCash = Number(loot.bonusCash) || 0;
          if (bonusCash > 0 && typeof giveHotMoney === 'function') {
            giveHotMoney(thePlayer, bonusCash, 1.9);
          }
          const parts = [];
          if (bonusCash > 0) parts.push(`+${bonusCash} € Jackpot-Cash`);
          if (Array.isArray(loot.lootedWeapons) && loot.lootedWeapons.length > 0) {
            const wNames = loot.lootedWeapons.map((id) => resolveWeapon(weaponsCatalog, id)?.shortName || id).join(', ');
            parts.push(`Beute: ${wNames}`);
          }
          if (parts.length > 0) lootSummary = ` · ${parts.join(' · ')}`;
        }
      } catch {
        // Never allow loot resolution to stall match end
      }
    } else {
      safePlay('siren');
    }

    finishPayload = {
      won: Boolean(won),
      performanceRatio: clamp(ratio, 0, 1),
    };

    updateHudFn();

    if (shell) {
      const summary = won
        ? `Alle ${targetKills}/${targetKills} Gegner ausgeschaltet!`
        : `Deckung gefallen (${kills}/${targetKills} ausgeschaltet)`;
      const details = won
        ? `Rest-Schild: ${Math.round(shieldHp)}/${maxShieldHp} HP · Gang: ${squad.length}${lootSummary}`
        : `Team-Schild erschöpft · Versuche Schnellschuss [1–3] & Deckungs-Fokus!`;

      shell.showResult({
        won: Boolean(won),
        stampText: won ? 'GEWONNEN!' : 'VERLOREN',
        summary,
        details,
        exitLabel: '🚪 EXIT / Weiter [ENTER]',
        onExit: () => completeOnce(),
      });

      const exitBtn = shell.endBarEl?.querySelector?.('[data-plf-finish-exit="1"]');
      if (exitBtn) {
        exitBtn.id = 'mc-exit-btn';
        exitBtn.classList.add('kb-focus');
        try {
          exitBtn.focus({ preventScroll: true });
        } catch {
          // Ignore focus failures
        }
      }

      if (autoExitTimerId) clearTimeout(autoExitTimerId);
      autoExitTimerId = setTimeout(() => {
        if (!exitDispatched && !cleanedUp) {
          completeOnce();
        }
      }, 10000);
    } else {
      completeOnce();
    }
  }

  function applyDamageToEnemy(targetEnemy, rawDamage, popupColor, labelOverride = null) {
    if (!targetEnemy || targetEnemy.hp <= 0 || finished) return false;
    const dmg = Math.max(1, rawDamage);
    targetEnemy.hp -= dmg;
    targetEnemy.hitFlash = 0.14;
    targetEnemy.recoil = 0.35;

    popups.push({
      x: targetEnemy.x + (Math.random() - 0.5) * 14,
      y: targetEnemy.y - 34,
      text: labelOverride || `-${Math.round(dmg)}`,
      color: popupColor || '#ef4444',
      life: 0.72,
      maxLife: 0.72,
    });

    if (targetEnemy.hp <= 0) {
      kills++;
      safePlay('cashRegister');
      if (targetEnemy.isJackpot) {
        jackpotKills.push(targetEnemy);
        popups.push({
          x: targetEnemy.x,
          y: targetEnemy.y - 54,
          text: `★ JACKPOT! +${targetEnemy.bonusCash || 300}€`,
          color: '#fde047',
          life: 1.15,
          maxLife: 1.15,
        });
      }
      return true;
    }
    return false;
  }

  function checkVictoryCondition() {
    enemies = enemies.filter((en) => en.hp > 0);
    if (!finished && kills >= targetKills) {
      finishMatch(true);
      return true;
    }
    return false;
  }

  function mountStage() {
    if (cleanedUp || finished) return;
    if (!container || typeof document === 'undefined') {
      finishMatch(true);
      return;
    }

    // Clear briefing or stale DOM so stage never stacks below briefing
    container.innerHTML = '';

    const stageTitle = config?.title || (isBankHall ? '🔫 Bank-Überfall am Schalter' : '🔫 Taktisches Gefecht');
    const stageSubtitle = config?.subtitle
      ? `${theme.label} · ${config.subtitle}`
      : `${theme.label} · ${targetKills} Gegner ausschalten!`;

    shell = mountComicStageShell(container, {
      title: stageTitle,
      subtitle: stageSubtitle,
      badges: [
        { label: `0/${targetKills}`, icon: '🎯', tone: 'amber' },
        { label: `${Math.round(shieldHp)} HP`, icon: '🛡️', tone: 'emerald' },
        { label: `CREW ${squad.length}`, icon: '👥', tone: 'neutral' },
      ],
      controlsHint: 'Ziele per Maus oder [WASD]/Pfeiltasten · [LEERTASTE]/Klick schießen · [1–3] Schnellschuss · Gang & Pokémon feuern mit',
      accent: isBankHall ? '#ef4444' : theme.accent || '#fbbf24',
      onAbort: () => {
        if (!finished) {
          finishMatch(false);
        } else {
          completeOnce();
        }
      },
    });

    // Inject compact scoped styling inside shell
    const styleEl = document.createElement('style');
    styleEl.textContent = `
      .br-v2-stage {
        position: relative;
        width: 100%;
        display: flex;
        justify-content: center;
        background: #090d16;
        border-radius: 10px;
        overflow: hidden;
      }
      .br-v2-canvas {
        display: block;
        width: 100%;
        max-width: 760px;
        height: auto;
        aspect-ratio: 760 / 420;
        border: 3px solid #090d16;
        border-radius: 10px;
        box-shadow: 4px 4px 0 #090d16;
        cursor: crosshair;
        touch-action: none;
        background: #090d16;
      }
      .br-v2-footer-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 10px;
        margin-top: 6px;
        font: 700 12px "JetBrains Mono", monospace;
        color: #fde68a;
      }
      .br-v2-chip {
        padding: 3px 9px;
        border-radius: 6px;
        border: 2px solid #090d16;
        background: rgba(15, 23, 42, 0.92);
        box-shadow: 2px 2px 0 #090d16;
      }
    `;
    shell.rootEl.appendChild(styleEl);

    const stageWrap = document.createElement('div');
    stageWrap.id = 'mc-stage';
    stageWrap.className = 'br-v2-stage';

    const canvas = document.createElement('canvas');
    canvas.id = 'mc-canvas';
    canvas.className = 'br-v2-canvas';
    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
    canvas.width = Math.round(CANVAS_W * dpr);
    canvas.height = Math.round(CANVAS_H * dpr);

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const footerBar = document.createElement('div');
    footerBar.className = 'br-v2-footer-bar';
    const playerDmgDisplay = Math.round(24 + (Number(playerWeapon?.combatPower) || 28) * 0.68);
    footerBar.innerHTML = `
      <span class="br-v2-chip">${playerWeapon?.emoji || '🔫'} ${playerWeapon?.shortName || playerWeapon?.name || 'Pistole'} (${playerDmgDisplay} DMG)</span>
      <span class="br-v2-chip">🛡️ Gang-Schild: +${gangShieldBonus} HP</span>
      ${pokes.length > 0 ? `<span class="br-v2-chip">⚡ Pokémon: ${pokes.length} aktiv</span>` : ''}
    `;

    stageWrap.appendChild(canvas);
    shell.stageEl.appendChild(stageWrap);
    shell.stageEl.appendChild(footerBar);

    updateHudFn = () => {
      if (!shell || cleanedUp) return;
      const hpTone = shieldHp / Math.max(1, maxShieldHp) > 0.45 ? 'emerald' : shieldHp > 28 ? 'amber' : 'coral';
      shell.setBadges([
        { label: `${kills}/${targetKills}`, icon: '🎯', tone: kills >= targetKills ? 'emerald' : 'amber' },
        { label: `${Math.round(shieldHp)}/${maxShieldHp} HP`, icon: '🛡️', tone: hpTone },
        { label: `CREW ${squad.length}`, icon: '👥', tone: 'neutral' },
      ]);
    };

    // Pre-spawn 2 enemies so the bank hall looks alive behind the Ready Overlay!
    spawnEnemy();
    spawnEnemy();
    updateHudFn();

    readyOverlay = mountReadyOverlay(stageWrap, {
      title: isBankHall ? 'Bewaffneter Schalter-Überfall' : (config?.title || 'Taktisches Gefecht'),
      badge: isBankHall ? '6 GEGNER · SCHALTER-ÜBERFALL' : '6 GEGNER · TAKTISCHES GEFECHT',
      playerColor: '#ef4444',
      playerLabel: 'Ziele per Maus / [WASD] + [SPACE] oder [1–3] Schnellschuss',
      accentColor: isBankHall ? '#ef4444' : (theme.accent || '#fbbf24'),
      controls: [
        'Maus / WASD + LEERTASTE feuern',
        '[1–3] Schnellschuss auf Ziel',
        `Gang (${squad.length}) & Pokémon (${pokes.length}) kämpfen mit`,
      ],
      rewardText: '6 Gegner besiegen · Jackpot-Oma droppt Bonus-Cash & Waffen!',
      onStart: () => {
        lastFrameMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      },
    });

    function firePlayerShot(shotX, shotY) {
      if (finished || cleanedUp || readyOverlay?.isWaiting()) return;
      if (playerShotCooldown > 0) return;

      playerShotCooldown = 0.09;
      playerMuzzle = 0.16;
      crosshairRecoil = 1.0;
      safePlay('shot');

      const fireStyle = String(playerWeapon?.fireStyle || '');
      const aoeRadius = Number(playerWeapon?.aoeRadius) || 0;
      const tracerColor = fireStyle === 'railgun'
        ? '#22d3ee'
        : fireStyle === 'flamethrower'
          ? '#f97316'
          : '#fde047';

      tracers.push({
        sx: 380,
        sy: 332,
        tx: shotX,
        ty: shotY,
        color: tracerColor,
        life: 0.16,
        maxLife: 0.16,
      });

      const baseDmg = 24 + (Number(playerWeapon?.combatPower) || 28) * 0.68;
      const hitRadius = aoeRadius >= 1 ? 94 : (fireStyle === 'pump_shotgun' || fireStyle === 'double_shotgun') ? 66 : 52;
      const isMulti = aoeRadius >= 1 || fireStyle === 'railgun';
      const isCrit = fireStyle === 'katana' || fireStyle === 'railgun' || fireStyle === 'sniper';

      let hitAny = false;
      for (const targetEnemy of enemies) {
        if (targetEnemy.hp <= 0) continue;
        // Full-body hitbox spans from head (~y-36) to boots (~y+30)
        const dx = targetEnemy.x - shotX;
        const dy = targetEnemy.y - shotY;
        const inBodyBox = Math.abs(dx) <= 28 && dy >= -44 && dy <= 34;
        if (inBodyBox || Math.hypot(dx, dy) <= hitRadius) {
          applyDamageToEnemy(
            targetEnemy,
            baseDmg * (isCrit ? 1.25 : 1),
            isCrit ? '#fde047' : '#ef4444',
            isCrit ? `KRIT -${Math.round(baseDmg * 1.25)}` : null
          );
          hitAny = true;
          if (!isMulti) break;
        }
      }

      if (hitAny) {
        screenShake = Math.max(screenShake, isCrit ? 4.5 : 2.5);
      }

      if (!checkVictoryCondition()) {
        updateHudFn();
      }
    }

    function updateAimFromPointer(evt) {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) return;
      aimX = clamp(((evt.clientX - rect.left) / rect.width) * CANVAS_W, 24, CANVAS_W - 24);
      aimY = clamp(((evt.clientY - rect.top) / rect.height) * CANVAS_H, 24, 340);
    }

    function handlePointerMove(evt) {
      updateAimFromPointer(evt);
    }

    function handlePointerDown(evt) {
      if (finished || readyOverlay?.isWaiting()) return;
      updateAimFromPointer(evt);
      firePlayerShot(aimX, aimY);
    }

    function handleKeyDown(evt) {
      if (finished || cleanedUp) return;
      if (readyOverlay?.isWaiting()) return;
      const keyLower = String(evt.key || '').toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(keyLower)) {
        evt.preventDefault();
      }
      heldKeys.add(keyLower);

      if (evt.code === 'Space' || evt.key === 'Enter') {
        evt.preventDefault();
        firePlayerShot(aimX, aimY);
      } else if (evt.key === '1' || evt.key === '2' || evt.key === '3') {
        const slotIdx = Number(evt.key) - 1;
        const quickTarget = enemies[slotIdx];
        if (quickTarget && quickTarget.hp > 0) {
          aimX = quickTarget.x;
          aimY = quickTarget.y - 4;
          firePlayerShot(aimX, aimY);
        }
      }
    }

    function handleKeyUp(evt) {
      heldKeys.delete(String(evt.key || '').toLowerCase());
    }

    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerdown', handlePointerDown);
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', handleKeyDown);
      window.addEventListener('keyup', handleKeyUp);
    }
    cleanupListeners.push(() => {
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      if (typeof window !== 'undefined') {
        window.removeEventListener('keydown', handleKeyDown);
        window.removeEventListener('keyup', handleKeyUp);
      }
    });

    function findLockedEnemy() {
      for (let i = 0; i < enemies.length; i++) {
        const en = enemies[i];
        if (Math.abs(en.x - aimX) <= 30 && Math.abs(en.y - aimY) <= 44) {
          return en;
        }
      }
      return null;
    }

    function renderLoop(nowMs) {
      if (cleanedUp || !ctx) return;

      const dtRaw = (nowMs - lastFrameMs) / 1000;
      const dt = Number.isFinite(dtRaw) ? clamp(dtRaw, 0, 0.05) : 0.016;
      lastFrameMs = nowMs;
      const isPaused = Boolean(readyOverlay?.isWaiting()) || finished;
      const timeSec = nowMs / 1000;

      // Decay visual timers even gently during fade
      playerMuzzle = Math.max(0, playerMuzzle - dt);
      playerShotCooldown = Math.max(0, playerShotCooldown - dt);
      crosshairRecoil = Math.max(0, crosshairRecoil - dt * 5.2);
      screenFlashAlpha = Math.max(0, screenFlashAlpha - dt * 2.1);
      screenShake = Math.max(0, screenShake - dt * 16);

      if (!isPaused) {
        // Smooth keyboard aiming
        if (heldKeys.has('arrowleft') || heldKeys.has('a')) aimX = Math.max(36, aimX - 410 * dt);
        if (heldKeys.has('arrowright') || heldKeys.has('d')) aimX = Math.min(CANVAS_W - 36, aimX + 410 * dt);
        if (heldKeys.has('arrowup') || heldKeys.has('w')) aimY = Math.max(44, aimY - 360 * dt);
        if (heldKeys.has('arrowdown') || heldKeys.has('s')) aimY = Math.min(336, aimY + 360 * dt);

        // Spawn logic up to targetKills
        spawnTimer -= dt;
        if (spawnTimer <= 0 && enemies.length < MAX_ACTIVE_ENEMIES && kills + enemies.length < targetKills) {
          spawnEnemy();
          spawnTimer = 0.72 + Math.random() * 0.4;
        }

        // Update enemies
        for (const en of enemies) {
          en.hitFlash = Math.max(0, en.hitFlash - dt);
          en.recoil = Math.max(0, en.recoil - dt * 2.6);
          en.muzzle = Math.max(0, en.muzzle - dt);

          en.x += en.vx * dt;
          if (en.x < en.minX) {
            en.x = en.minX;
            en.vx = Math.abs(en.vx);
          } else if (en.x > en.maxX) {
            en.x = en.maxX;
            en.vx = -Math.abs(en.vx);
          }

          en.attackTimer -= dt;
          if (en.attackTimer <= 0) {
            en.attackTimer = 1.85 + Math.random() * 0.65;
            en.muzzle = 0.2;
            en.recoil = 0.45;
            const ew = resolveWeapon(weaponsCatalog, en.weaponId);
            const enemyDmg = en.isJackpot ? 18 : en.isOma ? 14 : Math.max(14, Math.min(26, Math.round(14 + (ew?.combatPower || 24) * 0.16)));
            shieldHp = Math.max(0, shieldHp - enemyDmg);
            screenFlashColor = '#ef4444';
            screenFlashAlpha = 0.26;
            screenShake = 5.5;
            tracers.push({
              sx: en.x,
              sy: en.y + 10,
              tx: 380 + (Math.random() - 0.5) * 44,
              ty: 332,
              color: '#f97316',
              life: 0.18,
              maxLife: 0.18,
            });
            safePlay('bump');
            updateHudFn();
            if (shieldHp <= 0) {
              finishMatch(false);
              break;
            }
          }
        }

        // Gang Squad Auto-Fire (safe even if weaponsCatalog entry is missing)
        if (!finished) {
          for (const member of squad) {
            member.muzzle = Math.max(0, member.muzzle - dt);
            member.cd -= dt;
            if (member.cd <= 0 && enemies.length > 0) {
              const memberWeapon = resolveWeapon(weaponsCatalog, member.weaponId);
              const tgt = enemies[Math.floor(Math.random() * enemies.length)];
              let hitChance = 68;
              if (typeof computeHitAndSpread === 'function') {
                try {
                  const stats = computeHitAndSpread(member.hirn, memberWeapon, 3, false);
                  if (Number.isFinite(stats?.hitChance)) hitChance = stats.hitChance;
                } catch {
                  hitChance = 68;
                }
              }
              member.cd = Math.max(0.55, (Number(memberWeapon?.cooldown) || 0.35) * 3.15);
              member.muzzle = 0.18;
              const didHit = Math.random() * 100 <= hitChance;
              tracers.push({
                sx: member.x,
                sy: member.y - 16,
                tx: tgt.x + (didHit ? 0 : (Math.random() - 0.5) * 46),
                ty: tgt.y - 4 + (didHit ? 0 : (Math.random() - 0.5) * 24),
                color: '#38bdf8',
                life: 0.18,
                maxLife: 0.18,
              });
              if (didHit) {
                const gangDmg = Math.max(11, (Number(memberWeapon?.combatPower) || 20) * 0.44);
                applyDamageToEnemy(tgt, gangDmg, '#38bdf8');
              } else {
                popups.push({
                  x: tgt.x,
                  y: tgt.y - 36,
                  text: 'DANEBEN',
                  color: '#94a3b8',
                  life: 0.56,
                  maxLife: 0.56,
                });
              }
              if (checkVictoryCondition()) break;
              updateHudFn();
            }
          }
        }

        // Update tracers & popups
        for (let ti = tracers.length - 1; ti >= 0; ti--) {
          tracers[ti].life -= dt;
          if (tracers[ti].life <= 0) tracers.splice(ti, 1);
        }
        for (let pi = popups.length - 1; pi >= 0; pi--) {
          popups[pi].life -= dt;
          popups[pi].y -= 28 * dt;
          if (popups[pi].life <= 0) popups.splice(pi, 1);
        }
      }

      // =======================================================================
      // RENDER PASS
      // =======================================================================
      ctx.save();
      if (screenShake > 0.2) {
        const sx = (Math.random() - 0.5) * screenShake * 2;
        const sy = (Math.random() - 0.5) * screenShake * 2;
        ctx.translate(sx, sy);
      }

      // 1. Backdrop (Pop-Art Bank Counter Hall vs themed micro-challenge backdrop)
      if (isBankHall) {
        drawBankCounterHall(ctx, timeSec, screenFlashColor, screenFlashAlpha);
      } else {
        try {
          drawMicroChallengeBackdrop(ctx, CANVAS_W, CANVAS_H, theme, timeSec, screenFlashColor, screenFlashAlpha);
        } catch {
          drawBankCounterHall(ctx, timeSec, screenFlashColor, screenFlashAlpha);
        }
      }

      // 2. Real Full-Body Human Enemies (depth-sorted by y)
      const lockedEnemy = findLockedEnemy();
      const sortedEnemies = enemies.slice();
      for (let ei = 0; ei < sortedEnemies.length; ei++) {
        const en = sortedEnemies[ei];
        drawShootoutEnemyCharacter(ctx, en, ei, weaponsCatalog, lockedEnemy === en, nowMs);
      }

      // 3. Foreground marble barricade desk / themed cover props
      drawForegroundBarricades(ctx, theme, isBankHall, coverSlots, drawThemedCoverProp);

      // 4. Active Pokémon companions fighting right beside the player
      if (typeof stepAndDrawRealtimePokemon === 'function' && pokes.length > 0) {
        try {
          stepAndDrawRealtimePokemon(ctx, pokes, enemies, isPaused ? 0 : dt, timeSec, {
            anchorX: 380,
            anchorY: 348,
            isEnemyAlive: (en) => Boolean(en && en.hp > 0),
            onHitEnemy: (en, dmg, col) => {
              if (finished || isPaused) return;
              applyDamageToEnemy(en, dmg, col || '#facc15');
              if (!checkVictoryCondition()) {
                updateHudFn();
              }
            },
          });
        } catch {
          // Guard optional Pokémon companion loop
        }
      }

      // 5. Tracers (player gold, gang cyan, enemy orange)
      for (const tr of tracers) {
        const alpha = clamp(tr.life / Math.max(0.01, tr.maxLife || 0.16), 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(tr.sx, tr.sy);
        ctx.lineTo(tr.tx, tr.ty);
        ctx.stroke();

        ctx.strokeStyle = tr.color;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(tr.sx, tr.sy);
        ctx.lineTo(tr.tx, tr.ty);
        ctx.stroke();
        ctx.restore();
      }

      // 6. Gang squad members (drawn via drawCharacterFn with fallback)
      for (const member of squad) {
        const aimAngle = enemies.length > 0
          ? Math.atan2(enemies[0].y - member.y, enemies[0].x - member.x)
          : -Math.PI / 2;
        if (typeof drawCharacterFn === 'function') {
          try {
            drawCharacterFn(ctx, member.x, member.y, aimAngle, 'civilian', nowMs / 280, member.muzzle > 0, nowMs, 0.92, {
              gangProfile: member.profile,
              weaponId: member.weaponId,
              lod: 1.55,
            });
          } catch {
            drawFallbackAllyCharacter(ctx, member.x, member.y, '#0ea5e9', '#38bdf8', member.muzzle > 0, nowMs, 0.9);
          }
        } else {
          drawFallbackAllyCharacter(ctx, member.x, member.y, '#0ea5e9', '#38bdf8', member.muzzle > 0, nowMs, 0.9);
        }

        // Crisp member nameplate
        const gName = member.profile?.shortName || member.profile?.name || 'Gang';
        ctx.font = 'bold 9.5px "Space Grotesk", system-ui, sans-serif';
        const gw = Math.max(44, ctx.measureText(gName).width + 10);
        ctx.fillStyle = 'rgba(9, 13, 22, 0.85)';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.4;
        roundRectPath(ctx, member.x - gw / 2, member.y + 15, gw, 14, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e0f2fe';
        ctx.textAlign = 'center';
        ctx.fillText(gName, member.x, member.y + 25);
      }

      // 7. Player character at center barricade (x: 380, y: 344)
      const playerAimAngle = Math.atan2(aimY - 344, aimX - 380);
      const playerKind = thePlayer.id === 'prollo' ? 'prollo' : 'mausi';
      if (typeof drawCharacterFn === 'function') {
        try {
          drawCharacterFn(ctx, 380, 344, playerAimAngle, playerKind, nowMs / 300, playerMuzzle > 0, nowMs, 1.0, {
            weaponId: thePlayer.equippedWeapon || 'pistole',
            lod: 1.65,
          });
        } catch {
          drawFallbackAllyCharacter(
            ctx,
            380,
            344,
            playerKind === 'prollo' ? '#ef4444' : '#ec4899',
            '#fbbf24',
            playerMuzzle > 0,
            nowMs,
            1.0
          );
        }
      } else {
        drawFallbackAllyCharacter(
          ctx,
          380,
          344,
          playerKind === 'prollo' ? '#ef4444' : '#ec4899',
          '#fbbf24',
          playerMuzzle > 0,
          nowMs,
          1.0
        );
      }

      // Subtle player marker pill
      const pLabel = thePlayer.name || (playerKind === 'prollo' ? 'Prollo' : 'Mausi');
      ctx.font = '900 10px "Space Grotesk", system-ui, sans-serif';
      const pw = Math.max(52, ctx.measureText(pLabel).width + 12);
      ctx.fillStyle = 'rgba(9, 13, 22, 0.9)';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.8;
      roundRectPath(ctx, 380 - pw / 2, 360, pw, 15, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.textAlign = 'center';
      ctx.fillText(pLabel, 380, 371);

      // 8. Floating damage popups
      for (const pp of popups) {
        const alpha = clamp(pp.life / Math.max(0.01, pp.maxLife || 0.7), 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = '900 13px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.5;
        ctx.strokeText(pp.text, pp.x, pp.y);
        ctx.fillStyle = pp.color;
        ctx.fillText(pp.text, pp.x, pp.y);
        ctx.restore();
      }

      // 9. Tactical crosshair (hidden once match is finished)
      if (!finished) {
        drawCrosshair(ctx, aimX, aimY, Boolean(lockedEnemy), crosshairRecoil);
      }

      ctx.restore();

      if (!finished) {
        rafId = requestAnimationFrame(renderLoop);
      }
    }

    lastFrameMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    rafId = requestAnimationFrame(renderLoop);
  }

  // Optional Briefing via deps.showBriefing (clears container inside mountStage)
  if (typeof showBriefing === 'function') {
    try {
      closeBriefingFn = showBriefing(
        container,
        {
          title: config?.title || (isBankHall ? '🔫 Bewaffneter Bank-Überfall!' : '🔫 Taktisches Gefecht'),
          subtitle: `${theme.label} · ${config?.subtitle || 'Nutze Waffe, Gang & Pokémon!'}`,
          icon: '🔫',
          goal: `Schalte alle <strong>${targetKills} Gegner</strong> in der Schalterhalle aus, bevor dein Team-Schild fällt!`,
          controls: [
            '<strong>Maus / WASD + LEERTASTE</strong>: Zielen & Feuern',
            '<strong>[1–3]</strong>: Sofort-Schnellschuss auf Gegner',
            `<strong>Gang (${squad.length}) & Pokémon (${pokes.length})</strong> feuern automatisch mit`,
          ],
          accentColor: isBankHall ? '#ef4444' : (theme.accent || '#fbbf24'),
        },
        () => {
          closeBriefingFn = null;
          if (!cleanedUp && !finished) {
            mountStage();
          }
        }
      );
    } catch {
      mountStage();
    }
  } else {
    mountStage();
  }

  return () => destroyAll();
}
