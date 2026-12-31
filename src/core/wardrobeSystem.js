// Project Love Fighter V4.0 (Wave 3) – Wardrobe System (Kleiderschrank, Live 3D & 2D Outfit Sync & Pop-Art Outfits)
// Includes Tobi's 4 outfits (Streetwear, Lederjacke, Sport, Date) and Anni's 3 shoulder-length-hair outfits (Streetwear, Sport, Sexy Abend).

export const OUTFIT_CATALOG = {
  prollo: {
    streetwear: {
      id: 'streetwear',
      label: 'Streetwear',
      emoji: '👕',
      modelKey3D: 'tobi',
      imageUrl: './assets/outfits/prollo_streetwear.jpg',
      desc: 'Braunes Tanktop, Jeans & Sneaker mit Handrücken-Tattoo.',
      dateBonus: 1.0,
    },
    casual_leather: {
      id: 'casual_leather',
      label: 'Lederjacke',
      emoji: '🧥',
      modelKey3D: 'tobi_casual_leather',
      imageUrl: './assets/outfits/prollo_casual_leather.jpg',
      desc: 'Schwarze Biker-Lederjacke über dunklem Shirt & Jeans.',
      dateBonus: 1.0,
    },
    sport_mcfit: {
      id: 'sport_mcfit',
      label: 'Sport',
      emoji: '🏋️',
      modelKey3D: 'tobi_sport_mcfit',
      imageUrl: './assets/outfits/prollo_sport_mcfit.jpg',
      desc: 'Rotes Athletik-Tanktop, Gewichtheber-Gürtel & graue Jogginghose.',
      dateBonus: 1.0,
    },
    date_sexy: {
      id: 'date_sexy',
      label: 'Date',
      emoji: '🔥',
      modelKey3D: 'tobi_date_sexy',
      imageUrl: './assets/outfits/prollo_date_sexy.jpg',
      desc: 'Offenes dunkles Abendhemd mit hochgekrempelten Ärmeln — +10 % ❤️ beim Date.',
      dateBonus: 1.1,
    },
  },
  mausi: {
    streetwear: {
      id: 'streetwear',
      label: 'Streetwear',
      emoji: '🖤',
      modelKey3D: 'anni',
      imageUrl: './assets/outfits/mausi_streetwear.jpg',
      desc: 'Schulterlange Haare, Pink-Cap, schwarzer V-Neck Sport-BH mit Silberkette & Cargo-Jeansrock.',
      dateBonus: 1.0,
      palette: {
        top: '#111827',
        topAccent: '#cbd5e1',
        midriff: '#f5cba7',
        chain: '#cbd5e1',
        skirt: '#3b6ea5',
        skirtPocket: '#2b5482',
        pants: '#3b6ea5',
        bottom: '#3b6ea5',
        socks: '#111827',
        shoes: '#f8fafc',
        shoeAccent: '#111827',
        cap: '#ec4899',
        hair: '#7c2d12',
      },
    },
    sport_mcfit: {
      id: 'sport_mcfit',
      label: 'Sport',
      emoji: '🏋️',
      modelKey3D: 'anni_sport_mcfit',
      imageUrl: './assets/outfits/mausi_sport_mcfit.jpg',
      desc: 'Schulterlange Haare, weißer Sport-BH mit Swoosh, graue High-Waist-Leggings & weiße Sneaker.',
      dateBonus: 1.0,
      palette: {
        top: '#f8fafc',
        topAccent: '#090d16',
        midriff: '#f5cba7',
        pants: '#64748b',
        bottom: '#64748b',
        shoes: '#f8fafc',
        shoeAccent: '#94a3b8',
        hair: '#7c2d12',
      },
    },
    date_sexy: {
      id: 'date_sexy',
      label: 'Sexy Abend',
      emoji: '💃',
      modelKey3D: 'anni_date_sexy',
      imageUrl: './assets/outfits/mausi_date_sexy.jpg',
      desc: 'Schulterlange Wellen, verführerische bordeauxrote Spitzen-Korsage, Strapse & Overknee-Strümpfe — +10 % ❤️ beim Date.',
      dateBonus: 1.1,
      palette: {
        top: '#881337',
        topAccent: '#fb7185',
        midriff: '#f5cba7',
        skirt: '#881337',
        pants: '#4c0519',
        bottom: '#881337',
        shoes: '#090d16',
        shoeAccent: '#be123c',
        hair: '#7c2d12',
      },
    },
  },
};

const ROMANTIC_BUILDINGS = new Set(['bleriot', 'cafe_schwabing', 'sendling']);

function normalizeHeroKind(kindOrPlayer) {
  if (typeof kindOrPlayer === 'string') {
    return kindOrPlayer === 'mausi' || kindOrPlayer === 'anni' ? 'mausi' : 'prollo';
  }
  return kindOrPlayer?.id === 'mausi' ? 'mausi' : 'prollo';
}

export function ensureWardrobeState(player) {
  if (!player || typeof player !== 'object') {
    return { outfitId: 'streetwear', autoOutfit: true, unlockedOutfits: Object.keys(OUTFIT_CATALOG.prollo) };
  }
  const kind = normalizeHeroKind(player);
  const catalog = OUTFIT_CATALOG[kind];
  const allKeys = Object.keys(catalog);

  if (!player.outfitId || !catalog[player.outfitId]) {
    player.outfitId = 'streetwear';
  }
  if (typeof player.autoOutfit !== 'boolean') {
    player.autoOutfit = true;
  }
  player.unlockedOutfits = allKeys.slice();
  return player;
}

export function resolveEffectiveOutfitId(player, contextBuildingId = null, _tileY = null) {
  const kind = normalizeHeroKind(player);
  const catalog = OUTFIT_CATALOG[kind];
  const manual = player?.outfitId && catalog[player.outfitId] ? player.outfitId : 'streetwear';
  const auto = player?.autoOutfit !== false;

  if (!auto) return manual;

  if (contextBuildingId === 'mcfit' || contextBuildingId === 'sonebite') {
    return 'sport_mcfit';
  }
  if (contextBuildingId && ROMANTIC_BUILDINGS.has(contextBuildingId)) {
    return 'date_sexy';
  }
  return manual;
}

export function resolveHero3DModelKey(player, contextBuildingId = null, tileY = null) {
  const kind = normalizeHeroKind(player);
  const catalog = OUTFIT_CATALOG[kind];
  const effId = resolveEffectiveOutfitId(player, contextBuildingId, tileY);
  const entry = catalog?.[effId] || catalog?.streetwear;
  if (entry?.modelKey3D) return entry.modelKey3D;
  return kind === 'mausi' ? 'anni' : 'tobi';
}

export function resolveHeroOutfitPortrait(player, fallbackUrl = '', gameState = null) {
  if (!player) return fallbackUrl || '';
  const kind = normalizeHeroKind(player);
  const catalog = OUTFIT_CATALOG[kind];
  if (!catalog) return fallbackUrl || '';
  let contextBuildingId = gameState?.activeBuildingId || gameState?.currentBuildingId || null;
  if (!contextBuildingId && gameState?.buildings && Number.isFinite(player.x) && Number.isFinite(player.y)) {
    const px = Number.isFinite(player.wx) ? player.wx : player.x + 0.5;
    const py = Number.isFinite(player.wy) ? player.wy : player.y + 0.5;
    for (const b of gameState.buildings) {
      if (!b) continue;
      const bx = Number.isFinite(b.wx) ? b.wx : (Number(b.tileX ?? b.x) || 0) + 0.5;
      const by = Number.isFinite(b.wy) ? b.wy : (Number(b.tileY ?? b.y) || 0) + 0.5;
      if (Math.hypot(px - bx, py - by) <= 1.25) {
        contextBuildingId = b.id;
        break;
      }
    }
  }
  const effId = resolveEffectiveOutfitId(player, contextBuildingId, gameState ? player.y : null);
  const entry = catalog[effId] || catalog[player.outfitId] || catalog.streetwear;
  return entry?.imageUrl || fallbackUrl || '';
}

export function getOutfitDateBonus(player, contextBuildingId = null, tileY = null) {
  const eff = resolveEffectiveOutfitId(player, contextBuildingId, tileY);
  const isRomantic = Boolean(contextBuildingId && ROMANTIC_BUILDINGS.has(contextBuildingId));
  if (isRomantic && eff === 'date_sexy') {
    return 1.1;
  }
  return 1.0;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }
}

/**
 * Draws Tobi's small pink rose-creature tattoo on the dorsal side (Handrücken) of his LEFT hand.
 * Never draw this on the inner palm!
 */
function drawLeftHandBackRoseTattoo(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Subtle dark green stem / tiny creature curl
  ctx.strokeStyle = '#166534';
  ctx.lineWidth = 0.9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-1.1, 1.3);
  ctx.quadraticCurveTo(-0.3, 0.2, 0.8, -0.8);
  ctx.stroke();

  // Tiny leaf accent
  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.ellipse(-0.9, 0.4, 0.9, 0.5, -0.6, 0, Math.PI * 2);
  ctx.fill();

  // Pink rose-creature outer bloom
  ctx.fillStyle = '#f472b6';
  ctx.strokeStyle = '#831843';
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.arc(0.35, -0.5, 1.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner petals / cute rose swirl
  ctx.fillStyle = '#fbcfe8';
  ctx.beginPath();
  ctx.arc(0.15, -0.7, 0.72, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#db2777';
  ctx.beginPath();
  ctx.arc(0.65, -0.25, 0.55, 0, Math.PI * 2);
  ctx.fill();

  // Tiny dark ink dot (creature eye detail)
  ctx.fillStyle = '#090d16';
  ctx.beginPath();
  ctx.arc(0.15, -0.55, 0.28, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawSunflowerForearmTattoo(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 0.45;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 1.45, Math.sin(a) * 1.45, 0.95, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#451a03';
  ctx.beginPath();
  ctx.arc(0, 0, 0.95, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRightForearmGoldDarkTattoo(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  // Dark ink band with gold geometric linework
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-2.1, -1.6);
  ctx.lineTo(2.1, -1.6);
  ctx.moveTo(-2.1, 1.6);
  ctx.lineTo(2.1, 1.6);
  ctx.stroke();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(-1.8, -0.2);
  ctx.lineTo(-0.5, -1.2);
  ctx.lineTo(0.8, 0.8);
  ctx.lineTo(1.9, -0.6);
  ctx.stroke();
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(0, 0, 0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Top-down Pop-Art hero sprite renderer with full outfit differentiation
 * and Tobi's corrected Handrücken tattoo on the outer back of the LEFT hand.
 */
export function drawHeroOutfitSprite(ctx, kind, outfitId, opts = {}) {
  const hero = normalizeHeroKind(kind);
  const catalog = OUTFIT_CATALOG[hero];
  const outfit = catalog[outfitId] ? outfitId : 'streetwear';

  const x = opts.x ?? 0;
  const y = opts.y ?? 0;
  const angle = opts.angle ?? 0;
  const walkPhase = opts.walkPhase ?? 0;
  const timeMs = opts.timeMs ?? 0;
  const scale = opts.scale ?? 1;
  const lod = opts.lod ?? 1.5;
  const showDetail = lod >= 0.9;
  const moving = Boolean(opts.moving);

  const swing = moving ? Math.sin(walkPhase) : Math.sin(timeMs / 480) * 0.08;
  const footSwing = swing * 10.5;
  const armSwing = -swing * 9.5;
  const breathe = 1 + Math.sin(timeMs / 420) * (moving ? 0.015 : 0.032);
  const ink = '#090d16';

  ctx.save();
  if (x !== 0 || y !== 0) ctx.translate(x, y);
  if (opts.drawShadow !== false) {
    ctx.fillStyle = 'rgba(8, 12, 22, 0.36)';
    ctx.beginPath();
    ctx.ellipse(3.2 * scale, 4.8 * scale, 14 * scale * breathe, 11 * scale * breathe, 0.18, 0, Math.PI * 2);
    ctx.fill();
  }
  if (angle !== 0) ctx.rotate(angle);
  ctx.scale(scale * breathe, scale * breathe);

  if (hero === 'prollo') {
    const skin = opts.skin || '#e5a970';
    const isBareChest = outfit === 'beach_shirtless';
    const hasLeather = outfit === 'casual_leather';
    const hasOpenShirt = outfit === 'date_sexy';
    const isSport = outfit === 'sport_mcfit';

    const pantsColor = isBeachOutfit(outfit)
      ? '#0d9488'
      : isSport
        ? '#334155'
        : hasLeather || hasOpenShirt
          ? '#0f172a'
          : '#1e3a8a';
    const shoeColor = isBeachOutfit(outfit) ? skin : '#f8fafc';
    const shoeAccent = isSport ? '#ef4444' : hasLeather ? '#64748b' : '#f59e0b';

    // Legs & sneakers / flip-flops
    for (const leg of [
      { hipY: -5.4, footX: footSwing, footY: -5.9 },
      { hipY: 5.4, footX: -footSwing, footY: 5.9 },
    ]) {
      ctx.lineCap = 'round';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(0, leg.hipY);
      ctx.lineTo(leg.footX * 0.72, leg.footY);
      ctx.stroke();
      ctx.strokeStyle = pantsColor;
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(0, leg.hipY);
      ctx.lineTo(leg.footX * 0.72, leg.footY);
      ctx.stroke();

      ctx.save();
      ctx.translate(leg.footX, leg.footY);
      drawRoundedRect(ctx, -4.4, -3.1, 10.2, 6.2, 2.8);
      ctx.fillStyle = shoeColor;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      if (isBeachOutfit(outfit)) {
        // Flip-flop strap
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-1, -2.5);
        ctx.lineTo(2.6, 0);
        ctx.lineTo(-1, 2.5);
        ctx.stroke();
      } else {
        ctx.fillStyle = shoeAccent;
        ctx.fillRect(0.2, -2.1, 3, 4.2);
      }
      ctx.restore();
    }

    // Arms (facing +X => leftSide is negative Y, rightSide is positive Y)
    const shY = 12.8;
    const armWidth = 5.4;
    const sleeveColor = hasLeather ? '#111827' : hasOpenShirt ? '#1f2937' : skin;
    const arms = [
      { shY: -shY, elbowX: (armSwing + 1.8) * 0.5, elbowY: -(shY + 1.4), handX: armSwing + 2.1, handY: -(shY + 1.3), isLeft: true },
      { shY: shY, elbowX: (-armSwing + 1.8) * 0.5, elbowY: shY + 1.4, handX: -armSwing + 2.1, handY: shY + 1.3, isLeft: false },
    ];

    for (const a of arms) {
      ctx.lineCap = 'round';
      ctx.strokeStyle = ink;
      ctx.lineWidth = armWidth + 2.6;
      ctx.beginPath();
      ctx.moveTo(-1, a.shY);
      ctx.quadraticCurveTo(a.elbowX, a.elbowY, a.handX, a.handY);
      ctx.stroke();

      // Base arm color (sleeve or bare skin)
      ctx.strokeStyle = sleeveColor;
      ctx.lineWidth = armWidth;
      ctx.beginPath();
      ctx.moveTo(-1, a.shY);
      ctx.quadraticCurveTo(a.elbowX, a.elbowY, a.handX, a.handY);
      ctx.stroke();

      // For open shirt (date_sexy), sleeves are rolled up exposing tanned forearms
      if (hasOpenShirt) {
        ctx.strokeStyle = skin;
        ctx.lineWidth = armWidth - 0.3;
        ctx.beginPath();
        ctx.moveTo(a.elbowX, a.elbowY);
        ctx.lineTo(a.handX, a.handY);
        ctx.stroke();
        // Rolled cuff
        ctx.strokeStyle = '#374151';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(a.elbowX - 0.8, a.elbowY - (a.isLeft ? 2.6 : -2.6));
        ctx.lineTo(a.elbowX + 0.8, a.elbowY + (a.isLeft ? 2.6 : -2.6));
        ctx.stroke();
      }
      // For leather jacket, subtle specular leather sheen on shoulders/sleeves
      if (hasLeather && showDetail) {
        ctx.strokeStyle = 'rgba(148,163,184,0.45)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-0.5, a.shY + (a.isLeft ? -1.1 : 1.1));
        ctx.lineTo(a.elbowX + 0.2, a.elbowY + (a.isLeft ? -1.1 : 1.1));
        ctx.stroke();
      }

      // Forearm tattoos visible on every non-leather outfit
      if (!hasLeather && showDetail) {
        const tx = -0.3 + a.handX * 0.54;
        const ty = a.shY * 0.44 + a.handY * 0.56;
        if (a.isLeft) {
          // Left forearm: Sunflower band tattoo
          drawSunflowerForearmTattoo(ctx, tx, ty, 0.92);
        } else {
          // Right forearm: Dark/gold tattoo
          drawRightForearmGoldDarkTattoo(ctx, tx, ty, 0.95);
        }
      }

      // Hand (bare skin)
      ctx.beginPath();
      ctx.arc(a.handX, a.handY, 3.9, 0, Math.PI * 2);
      ctx.fillStyle = skin;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // CRITICAL TATTOO FIX:
      // Tobi's small pink rose-creature tattoo sits on the BACK of his LEFT hand (Handrücken),
      // facing outward/up when seen top-down — NEVER on the inner palm!
      if (a.isLeft) {
        // Outer dorsal surface offsets toward -Y (outside away from torso) and slight -X (back of knuckles)
        drawLeftHandBackRoseTattoo(ctx, a.handX - 0.55, a.handY - 1.35, 0.92);
      }
    }

    // Shoulders & torso base (bare skin visible for tank tops, shirtless, open shirt)
    ctx.fillStyle = skin;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.25;
    ctx.beginPath();
    ctx.ellipse(-0.4, 0, 8.6, 13.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (isBareChest) {
      // Sculpted bare pecs, shoulders & collarbone shading (ALL tattoos + bare chest visible!)
      ctx.strokeStyle = 'rgba(120, 53, 15, 0.55)';
      ctx.lineWidth = 1.35;
      // Shoulder/trapezius definition
      ctx.beginPath();
      ctx.arc(-1.5, -6.2, 5.2, -0.6, 1.35);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-1.5, 6.2, 5.2, -1.35, 0.6);
      ctx.stroke();
      // Pec curves facing forward (+X)
      ctx.fillStyle = '#d99559';
      ctx.beginPath();
      ctx.ellipse(2.8, -4.5, 3.3, 4.1, 0.14, 0, Math.PI * 2);
      ctx.ellipse(2.8, 4.5, 3.3, 4.1, -0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120, 53, 15, 0.65)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(3.0, -4.5, 3.1, -0.35, 1.35);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(3.0, 4.5, 3.1, -1.35, 0.35);
      ctx.stroke();
      // Swim trunks waistband peeking at back edge
      ctx.fillStyle = '#0d9488';
      drawRoundedRect(ctx, -8.2, -10.4, 4.0, 20.8, 2);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    } else if (hasLeather) {
      // Black leather jacket over dark grey tee
      drawRoundedRect(ctx, -7.8, -11.4, 15.6, 22.8, 6.4);
      ctx.fillStyle = '#111827';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.3;
      ctx.stroke();
      // Inner grey tee V-neck
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.moveTo(2.0, -4.2);
      ctx.lineTo(7.4, -2.5);
      ctx.lineTo(7.4, 2.5);
      ctx.lineTo(2.0, 4.2);
      ctx.closePath();
      ctx.fill();
      // Glossy diagonal leather sheen
      ctx.fillStyle = 'rgba(148,163,184,0.34)';
      ctx.beginPath();
      ctx.moveTo(-5.8, -9.2);
      ctx.lineTo(-1.0, -9.2);
      ctx.lineTo(-3.2, 8.8);
      ctx.lineTo(-6.2, 8.8);
      ctx.closePath();
      ctx.fill();
      // Silver zipper lapel line
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(2.4, -4.6);
      ctx.lineTo(7.4, -5.6);
      ctx.moveTo(2.4, 4.6);
      ctx.lineTo(7.4, 5.6);
      ctx.stroke();
    } else if (hasOpenShirt) {
      // Open dark charcoal/burgundy dress shirt showing bare tanned chest center
      drawRoundedRect(ctx, -7.6, -10.8, 15.2, 21.6, 6.2);
      ctx.fillStyle = '#271422';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.25;
      ctx.stroke();
      // Open front V showing tanned chest
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.moveTo(0.8, -1.6);
      ctx.lineTo(7.5, -4.6);
      ctx.lineTo(7.5, 4.6);
      ctx.lineTo(0.8, 1.6);
      ctx.closePath();
      ctx.fill();
      // Collar flaps
      ctx.fillStyle = '#4c1d3d';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(1.2, -2.2);
      ctx.lineTo(6.2, -6.5);
      ctx.lineTo(7.2, -4.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(1.2, 2.2);
      ctx.lineTo(6.2, 6.5);
      ctx.lineTo(7.2, 4.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (isSport) {
      // McFit Pumper tank top + leather posing/lifting belt
      drawRoundedRect(ctx, -7.2, -9.8, 14.4, 19.6, 5.8);
      ctx.fillStyle = '#b91c1c';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      // Dark side athletic panels + gold stripe
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-5.2, -8.8, 10.6, 3.2);
      ctx.fillRect(-5.2, 5.6, 10.6, 3.2);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-4.5, -1.4, 9.0, 2.8);
      // Thick posing belt at back waist
      ctx.fillStyle = '#0f172a';
      drawRoundedRect(ctx, -8.2, -10.5, 3.6, 21.0, 1.8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-7.8, -2.4, 2.8, 4.8);
    } else {
      // streetwear: brown tank top!
      drawRoundedRect(ctx, -7.4, -10.0, 14.6, 20.0, 6.0);
      ctx.fillStyle = '#78350f';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.25;
      ctx.stroke();
      // Ribbed inner highlight
      ctx.fillStyle = '#92400e';
      drawRoundedRect(ctx, -5.6, -8.0, 6.4, 16.0, 3);
      ctx.fill();
      if (showDetail) {
        ctx.strokeStyle = 'rgba(254, 243, 199, 0.25)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-2.5, -6.5);
        ctx.lineTo(1.8, -5.0);
        ctx.moveTo(-2.5, 6.5);
        ctx.lineTo(1.8, 5.0);
        ctx.stroke();
      }
    }

    // Gold chain necklace on Tobi
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 1.85;
    ctx.beginPath();
    ctx.arc(2.3, 0, 5.2, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();

    // Head (with dark hair & iconic mustache/beard stubble)
    ctx.beginPath();
    ctx.arc(1.2, 0, 8.6, 0, Math.PI * 2);
    ctx.fillStyle = skin;
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    // Hair cap
    ctx.fillStyle = '#291d16';
    ctx.beginPath();
    ctx.arc(0.1, 0, 8.5, Math.PI * 0.48, Math.PI * 1.52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Front fade/hair ridge
    ctx.fillStyle = '#3b281c';
    ctx.beginPath();
    ctx.ellipse(2.6, -4.6, 3.2, 1.8, 0.25, 0, Math.PI * 2);
    ctx.ellipse(2.6, 4.6, 3.2, 1.8, -0.25, 0, Math.PI * 2);
    ctx.fill();
    // Sunglasses for beach_shirtless / date_sexy cool vibe
    if (isBareChest || hasLeather) {
      ctx.fillStyle = '#090d16';
      ctx.fillRect(6.2, -5.0, 2.8, 4.2);
      ctx.fillRect(6.2, 0.8, 2.8, 4.2);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(6.6, -4.4, 1.0, 1.6);
      ctx.fillRect(6.6, 1.4, 1.0, 1.6);
    }
  } else {
    // ===== ANNI (mausi) — 1.75 m / 58 kg, tall & slim athletic silhouette, ALL 3 outfits with shoulder-length hair! =====
    const skin = opts.skin || '#f5cba7';
    const isDate = outfit === 'date_sexy';
    const isSport = outfit === 'sport_mcfit';
    const isStreet = !isDate && !isSport;
    const hasCap = isStreet;

    // Taller (~8-10%) & slimmer waist/torso silhouette
    ctx.scale(1.09, 0.93);

    const pantsColor = isSport ? '#64748b' : isDate ? '#4c0519' : '#3b6ea5';
    const shoeColor = isDate ? '#090d16' : '#f8fafc';
    const shoeAccent = isStreet ? '#111827' : isSport ? '#94a3b8' : '#be123c';
    const bareLegs = isStreet;

    // Long slender legs: bare + ankle socks (streetwear), grey leggings (sport_mcfit), burgundy thigh-high stockings (date_sexy)
    for (const leg of [
      { hipY: -4.4, footX: footSwing * 1.12, footY: -4.9 },
      { hipY: 4.4, footX: -footSwing * 1.12, footY: 4.9 },
    ]) {
      ctx.lineCap = 'round';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 5.8;
      ctx.beginPath();
      ctx.moveTo(0, leg.hipY);
      ctx.lineTo(leg.footX * 0.8, leg.footY);
      ctx.stroke();

      if (isDate) {
        // Bare upper thigh + burgundy thigh-high stocking
        ctx.strokeStyle = skin;
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(0, leg.hipY);
        ctx.lineTo(leg.footX * 0.34, leg.footY);
        ctx.stroke();
        ctx.strokeStyle = '#6b0f2a';
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.moveTo(leg.footX * 0.32, leg.footY);
        ctx.lineTo(leg.footX * 0.82, leg.footY);
        ctx.stroke();
      } else {
        ctx.strokeStyle = bareLegs ? skin : pantsColor;
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(0, leg.hipY);
        ctx.lineTo(leg.footX * 0.8, leg.footY);
        ctx.stroke();
      }

      if (isStreet) {
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 4.0;
        ctx.beginPath();
        ctx.moveTo(leg.footX * 0.56, leg.footY);
        ctx.lineTo(leg.footX * 0.84, leg.footY);
        ctx.stroke();
      }

      ctx.save();
      ctx.translate(leg.footX, leg.footY);
      drawRoundedRect(ctx, -4.0, -2.5, 9.6, 5.0, 2.3);
      ctx.fillStyle = shoeColor;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.65;
      ctx.stroke();
      ctx.fillStyle = shoeAccent;
      ctx.fillRect(0.2, -1.6, 2.6, 3.2);
      ctx.restore();
    }

    // Slender bare arms
    const shY = 9.8;
    const armWidth = 4.0;
    for (const a of [
      { shY: -shY, elbowX: (armSwing + 1.8) * 0.48, elbowY: -(shY + 1.1), handX: armSwing + 1.8, handY: -(shY + 1.0) },
      { shY: shY, elbowX: (-armSwing + 1.8) * 0.48, elbowY: shY + 1.1, handX: -armSwing + 1.8, handY: shY + 1.0 },
    ]) {
      ctx.lineCap = 'round';
      ctx.strokeStyle = ink;
      ctx.lineWidth = armWidth + 2.2;
      ctx.beginPath();
      ctx.moveTo(-1, a.shY);
      ctx.quadraticCurveTo(a.elbowX, a.elbowY, a.handX, a.handY);
      ctx.stroke();
      ctx.strokeStyle = skin;
      ctx.lineWidth = armWidth;
      ctx.beginPath();
      ctx.moveTo(-1, a.shY);
      ctx.quadraticCurveTo(a.elbowX, a.elbowY, a.handX, a.handY);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(a.handX, a.handY, 3.0, 0, Math.PI * 2);
      ctx.fillStyle = skin;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.65;
      ctx.stroke();
    }

    // Torso per outfit
    if (isStreet) {
      // High-waisted medium-blue denim cargo mini skirt rim peeking behind torso
      drawRoundedRect(ctx, -8.2, -10.8, 7.6, 21.6, 3.2);
      ctx.fillStyle = '#3b6ea5';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.9;
      ctx.stroke();
      ctx.fillStyle = '#2b5482';
      drawRoundedRect(ctx, -7.2, -12.2, 5.2, 3.4, 1.3);
      ctx.fill();
      ctx.stroke();
      drawRoundedRect(ctx, -7.2, 8.8, 5.2, 3.4, 1.3);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#1e3a5f';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-8.0, 0);
      ctx.lineTo(-1.0, 0);
      ctx.stroke();
      if (showDetail) {
        ctx.fillStyle = '#60a5fa';
        ctx.fillRect(-2.6, -7.5, 1.6, 2.2);
        ctx.fillRect(-2.6, 5.3, 1.6, 2.2);
      }

      drawRoundedRect(ctx, -5.6, -9.8, 12.2, 19.6, 5.8);
      ctx.fillStyle = skin;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();

      if (showDetail) {
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.arc(0.4, 0, 7.2, -Math.PI * 0.42, Math.PI * 0.42);
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(7.4, 0, 1.0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#111827';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(2.6, -4.1, 3.4, 4.3, 0.14, 0, Math.PI * 2);
      ctx.ellipse(2.6, 4.1, 3.4, 4.3, -0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(1.2, -2.0, 2.2, 4.0);
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(1.2, -5.8);
      ctx.lineTo(-4.4, -3.4);
      ctx.moveTo(1.2, 5.8);
      ctx.lineTo(-4.4, 3.4);
      ctx.stroke();
    } else if (isDate) {
      // Seductive wine-red burgundy lace corset bustier + garter straps over bare hips
      drawRoundedRect(ctx, -7.8, -10.4, 6.2, 20.8, 3.0);
      ctx.fillStyle = '#881337';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.85;
      ctx.stroke();
      // Bare shoulders & waist highlight
      drawRoundedRect(ctx, -5.6, -9.8, 12.2, 19.6, 5.8);
      ctx.fillStyle = skin;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();
      // Wine-red structured corset bustier with sweetheart cups & lace seam lines
      drawRoundedRect(ctx, -3.8, -8.8, 9.6, 17.6, 4.4);
      ctx.fillStyle = '#9f1239';
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#be123c';
      ctx.beginPath();
      ctx.ellipse(2.8, -4.1, 3.3, 4.1, 0.14, 0, Math.PI * 2);
      ctx.ellipse(2.8, 4.1, 3.3, 4.1, -0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#4c0519';
      ctx.lineWidth = 1.25;
      ctx.stroke();
      // Burgundy garter straps & gold clasp glints
      if (showDetail) {
        ctx.strokeStyle = '#881337';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-3.6, -6.5);
        ctx.lineTo(-7.6, -6.5);
        ctx.moveTo(-3.6, 6.5);
        ctx.lineTo(-7.6, 6.5);
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(-5.4, -6.5, 0.95, 0, Math.PI * 2);
        ctx.arc(-5.4, 6.5, 0.95, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // sport_mcfit: Heather-grey high-waist leggings rim + bare toned midriff + crisp WHITE sports bra with black swoosh!
      drawRoundedRect(ctx, -8.0, -10.4, 6.4, 20.8, 3.0);
      ctx.fillStyle = '#64748b';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.85;
      ctx.stroke();

      drawRoundedRect(ctx, -5.6, -9.6, 12.0, 19.2, 5.6);
      ctx.fillStyle = skin;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.0;
      ctx.stroke();

      // White athletic sports bra (#f8fafc)
      drawRoundedRect(ctx, -1.6, -8.6, 7.8, 17.2, 4.2);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.75;
      ctx.stroke();
      // Sleek black curved swoosh emblem on left chest (-Y)
      if (showDetail) {
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(2.4, -5.6);
        ctx.quadraticCurveTo(3.6, -4.5, 4.4, -2.4);
        ctx.stroke();
      }
    }

    // Neat shoulder-length chestnut-brown wavy hair on ALL 3 Anni outfits (strictly at shoulder level!)
    const hairWobble = Math.sin(walkPhase * 0.9) * 0.6;
    const hairShades = ['#7c2d12', '#92400e', '#b45309', '#7c2d12'];
    for (let r = 0; r < 4; r++) {
      const hy = -5.4 + r * 3.6 + hairWobble * (r % 2 === 0 ? 0.4 : -0.4);
      ctx.fillStyle = hairShades[r];
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(-4.4 - (r === 1 || r === 2 ? 0.7 : 0), hy, 3.8, 2.3, hy * 0.04, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Counter-scale head slightly so it stays naturally crisp/round
    ctx.save();
    ctx.scale(1 / 1.09, 1 / 0.93);
    ctx.translate(1.4, 0);

    // Head
    ctx.beginPath();
    ctx.arc(0, 0, 8.0, 0, Math.PI * 2);
    ctx.fillStyle = skin;
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.1;
    ctx.stroke();

    // Chestnut hair crown
    ctx.fillStyle = '#7c2d12';
    ctx.beginPath();
    ctx.arc(-0.9, 0, 7.8, Math.PI * 0.45, Math.PI * 1.55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (hasCap) {
      ctx.fillStyle = '#ec4899';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.85;
      ctx.beginPath();
      ctx.arc(-0.6, 0, 8.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#db2777';
      ctx.beginPath();
      ctx.ellipse(5.8, 0, 4.8, 5.6, 0, -Math.PI * 0.52, Math.PI * 0.52);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fbcfe8';
      ctx.beginPath();
      ctx.arc(-1.0, 0, 1.7, 0, Math.PI * 2);
      ctx.fill();
    } else if (isDate) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(1.3, -8.3, 1.5, 0, Math.PI * 2);
      ctx.arc(1.3, 8.3, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();
}

function isBeachOutfit(_outfitId) {
  return false;
}

/**
 * Draws a crisp stylized front-facing Pop-Art bust preview inside Kleiderschrank modal cards.
 */
export function drawWardrobePreviewPortrait(ctx, kind, outfitId, w = 136, h = 112) {
  const hero = normalizeHeroKind(kind);
  const outfit = OUTFIT_CATALOG[hero][outfitId] ? outfitId : 'streetwear';
  const ink = '#090d16';

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // Mood backdrop gradient per outfit
  const bgMap = {
    streetwear: hero === 'prollo' ? ['#f59e0b', '#78350f'] : ['#1e293b', '#3b6ea5'],
    casual_denim: ['#ec4899', '#3b0764'],
    casual_leather: ['#334155', '#0f172a'],
    casual_roadtrip: ['#38bdf8', '#1d4ed8'],
    sport_mcfit: ['#ef4444', '#7f1d1d'],
    beach_shirtless: ['#0ea5e9', '#fde047'],
    beach_sexy: ['#06b6d4', '#fb923c'],
    date_sexy: ['#be185d', '#311042'],
  };
  const [c1, c2] = bgMap[outfit] || ['#334155', '#0f172a'];
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, c1);
  grad.addColorStop(1, c2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Pop-Art halftone dot grid
  ctx.fillStyle = 'rgba(9, 13, 22, 0.14)';
  for (let gy = 8; gy < h; gy += 12) {
    for (let gx = 8; gx < w; gx += 12) {
      ctx.beginPath();
      ctx.arc(gx + (gy % 24 === 8 ? 0 : 5), gy, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const cx = w * 0.5;
  const s = Math.min(w / 136, h / 112);
  ctx.translate(cx, h);
  ctx.scale(s, s);

  if (hero === 'prollo') {
    const skin = '#e5a970';
    // Shoulders / torso
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.2;

    if (outfit === 'beach_shirtless') {
      // Bare chest, sculpted pecs & collarbone
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.moveTo(-46, 0);
      ctx.quadraticCurveTo(-44, -44, -14, -46);
      ctx.lineTo(14, -46);
      ctx.quadraticCurveTo(44, -44, 46, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Pec contour lines
      ctx.strokeStyle = '#9a5b2c';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(-14, -22, 12, 0.2, Math.PI - 0.35);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(14, -22, 12, 0.35, Math.PI - 0.2);
      ctx.stroke();
      // Abs hint
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(0, 0);
      ctx.stroke();
      // Forearm sunflower tattoo visible on viewer's right (Tobi's left arm)
      drawSunflowerForearmTattoo(ctx, 35, -14, 1.5);
      drawRightForearmGoldDarkTattoo(ctx, -35, -16, 1.5);
    } else if (outfit === 'casual_leather') {
      // Black leather jacket + inner grey shirt
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.moveTo(-48, 0);
      ctx.quadraticCurveTo(-45, -45, -14, -47);
      ctx.lineTo(14, -47);
      ctx.quadraticCurveTo(45, -45, 48, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Inner grey tee V
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.moveTo(-12, -46);
      ctx.lineTo(0, -14);
      ctx.lineTo(12, -46);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glossy lapel highlights
      ctx.fillStyle = 'rgba(203,213,225,0.28)';
      ctx.beginPath();
      ctx.moveTo(-26, -38);
      ctx.lineTo(-14, -44);
      ctx.lineTo(-10, -8);
      ctx.lineTo(-22, -4);
      ctx.closePath();
      ctx.fill();
      // Silver zipper
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(12, -38);
      ctx.lineTo(12, 0);
      ctx.stroke();
    } else if (outfit === 'sport_mcfit') {
      // Bare shoulders + red McFit racerback tank + posing belt
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.moveTo(-46, 0);
      ctx.quadraticCurveTo(-44, -44, -14, -46);
      ctx.lineTo(14, -46);
      ctx.quadraticCurveTo(44, -44, 46, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Red McFit tank straps
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(-24, -44);
      ctx.lineTo(-11, -46);
      ctx.lineTo(-9, -29);
      ctx.lineTo(9, -29);
      ctx.lineTo(11, -46);
      ctx.lineTo(24, -44);
      ctx.lineTo(28, 0);
      ctx.lineTo(-28, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-16, -20, 32, 4);
      drawSunflowerForearmTattoo(ctx, 35, -14, 1.4);
    } else if (outfit === 'date_sexy') {
      // Open dark burgundy/charcoal shirt showing chest V + gold chain
      ctx.fillStyle = '#271422';
      ctx.beginPath();
      ctx.moveTo(-46, 0);
      ctx.quadraticCurveTo(-44, -44, -14, -47);
      ctx.lineTo(14, -47);
      ctx.quadraticCurveTo(44, -44, 46, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Bare chest triangle
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.moveTo(-13, -47);
      ctx.lineTo(0, -10);
      ctx.lineTo(13, -47);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Popped collar flaps
      ctx.fillStyle = '#4c1d3d';
      ctx.beginPath();
      ctx.moveTo(-13, -46);
      ctx.lineTo(-24, -36);
      ctx.lineTo(-8, -32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(13, -46);
      ctx.lineTo(24, -36);
      ctx.lineTo(8, -32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // streetwear: brown tank top + muscular tanned arms
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.moveTo(-46, 0);
      ctx.quadraticCurveTo(-44, -44, -14, -46);
      ctx.lineTo(14, -46);
      ctx.quadraticCurveTo(44, -44, 46, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.moveTo(-25, -44);
      ctx.lineTo(-12, -46);
      ctx.lineTo(-10, -28);
      ctx.lineTo(10, -28);
      ctx.lineTo(12, -46);
      ctx.lineTo(25, -44);
      ctx.lineTo(27, 0);
      ctx.lineTo(-27, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawSunflowerForearmTattoo(ctx, 35, -14, 1.4);
      drawRightForearmGoldDarkTattoo(ctx, -35, -14, 1.4);
    }

    // Gold chain necklace
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, -45, 13, 0.25, Math.PI - 0.25);
    ctx.stroke();

    // Neck & head
    ctx.fillStyle = skin;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.8;
    ctx.fillRect(-9, -56, 18, 16);
    ctx.strokeRect(-9, -56, 18, 16);
    ctx.beginPath();
    ctx.arc(0, -72, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Dark hair fade
    ctx.fillStyle = '#291d16';
    ctx.beginPath();
    ctx.arc(0, -77, 21.5, Math.PI * 0.94, Math.PI * 2.06);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Eyes / sunglasses
    if (outfit === 'casual_leather') {
      ctx.fillStyle = ink;
      drawRoundedRect(ctx, -15, -78, 13, 8, 2);
      ctx.fill();
      drawRoundedRect(ctx, 2, -78, 13, 8, 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(-13, -76, 5, 2.5);
      ctx.fillRect(4, -76, 5, 2.5);
    } else {
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(-8, -73, 2.7, 0, Math.PI * 2);
      ctx.arc(8, -73, 2.7, 0, Math.PI * 2);
      ctx.fill();
    }
    // Signature grin + mustache
    ctx.fillStyle = '#291d16';
    drawRoundedRect(ctx, -9, -65, 18, 4.5, 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.arc(0, -61, 6, 0.2, Math.PI - 0.2);
    ctx.stroke();

    // Raised LEFT hand showing the BACK of the hand (Handrücken) with pink rose-creature tattoo!
    ctx.save();
    ctx.translate(42, -32);
    ctx.rotate(-0.18);
    ctx.fillStyle = skin;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    drawRoundedRect(ctx, -9, -11, 18, 20, 6);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(120,53,15,0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-6, -6);
    ctx.lineTo(-2, -6);
    ctx.moveTo(0, -7);
    ctx.lineTo(4, -7);
    ctx.stroke();
    drawLeftHandBackRoseTattoo(ctx, 0, 1, 2.5);
    ctx.restore();
  } else {
    // ===== ANNI (mausi) — ALL 3 outfits strictly with shoulder-length chestnut-brown hair! =====
    const skin = '#f5cba7';
    ctx.fillStyle = '#7c2d12';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(-18, -56, 10, 18, 0.12, 0, Math.PI * 2);
    ctx.ellipse(18, -56, 10, 18, -0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.0;
    if (outfit === 'date_sexy') {
      // Bare shoulders + seductive burgundy lace corset bustier
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.moveTo(-38, 0);
      ctx.quadraticCurveTo(-36, -44, -11, -46);
      ctx.lineTo(11, -46);
      ctx.quadraticCurveTo(36, -44, 38, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#881337';
      ctx.beginPath();
      ctx.moveTo(-22, -32);
      ctx.quadraticCurveTo(-11, -39, 0, -29);
      ctx.quadraticCurveTo(11, -39, 22, -32);
      ctx.lineTo(20, -6);
      ctx.lineTo(0, 0);
      ctx.lineTo(-20, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Sweetheart straps
      ctx.strokeStyle = '#881337';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(-16, -34);
      ctx.lineTo(-14, -46);
      ctx.moveTo(16, -34);
      ctx.lineTo(14, -46);
      ctx.stroke();
    } else if (outfit === 'sport_mcfit') {
      // Bare shoulders & midriff + white sports bra with black swoosh + grey high-waist leggings rim
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.moveTo(-38, 0);
      ctx.quadraticCurveTo(-36, -44, -11, -46);
      ctx.lineTo(11, -46);
      ctx.quadraticCurveTo(36, -44, 38, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-22, -24);
      ctx.lineTo(-19, -45);
      ctx.lineTo(-10, -46);
      ctx.lineTo(0, -32);
      ctx.lineTo(10, -46);
      ctx.lineTo(19, -45);
      ctx.lineTo(22, -24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Black curved swoosh check on left chest
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(7, -33);
      ctx.quadraticCurveTo(10, -30, 16, -35);
      ctx.stroke();
      // Heather-grey high-waisted leggings band
      ctx.fillStyle = '#64748b';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-22, -8);
      ctx.lineTo(22, -8);
      ctx.lineTo(25, 0);
      ctx.lineTo(-25, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Default streetwear: Black V-neck sports bra, silver underbust chain, toned midriff & blue cargo denim mini skirt
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.moveTo(-38, 0);
      ctx.quadraticCurveTo(-36, -45, -11, -47);
      ctx.lineTo(11, -47);
      ctx.quadraticCurveTo(36, -45, 38, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-21, -24);
      ctx.quadraticCurveTo(-10, -17, 0, -22);
      ctx.quadraticCurveTo(10, -17, 21, -24);
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(0, -18, 2.0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(0, -10.5, 1.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#111827';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-22, -26);
      ctx.lineTo(-19, -46);
      ctx.lineTo(-10, -47);
      ctx.lineTo(0, -30);
      ctx.lineTo(10, -47);
      ctx.lineTo(19, -46);
      ctx.lineTo(22, -26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#3b6ea5';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-21, -8);
      ctx.lineTo(21, -8);
      ctx.lineTo(25, 0);
      ctx.lineTo(-25, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2b5482';
      ctx.fillRect(-25, -4, 6, 4);
      ctx.fillRect(19, -4, 6, 4);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3.0;
    }

    // Neck & head
    ctx.fillStyle = skin;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    ctx.fillRect(-7.5, -58, 15, 16);
    ctx.strokeRect(-7.5, -58, 15, 16);
    ctx.beginPath();
    ctx.arc(0, -73, 20.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Chestnut-brown hair top
    ctx.fillStyle = '#7c2d12';
    ctx.beginPath();
    ctx.arc(0, -77, 21.0, Math.PI * 0.92, Math.PI * 2.08);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (outfit === 'streetwear') {
      ctx.fillStyle = '#ec4899';
      ctx.beginPath();
      ctx.arc(0, -79, 21.5, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#db2777';
      drawRoundedRect(ctx, -21.5, -82, 43, 7.5, 3.8);
      ctx.fill();
      ctx.stroke();
    } else if (outfit === 'date_sexy') {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(-22, -68, 3.2, 0, Math.PI * 2);
      ctx.arc(22, -68, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Eyes & smile
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(-7.5, -71, 2.6, 0, Math.PI * 2);
    ctx.arc(7.5, -71, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f472b6';
    ctx.globalAlpha = 0.42;
    ctx.beginPath();
    ctx.arc(-13, -64, 3.6, 0, Math.PI * 2);
    ctx.arc(13, -64, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#be185d';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, -63, 6.2, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }

  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.strokeRect(-w / 2 / s, -h / s, w / s, h / s);
  ctx.restore();
}

/**
 * Opens the interactive Pop-Art Kleiderschrank modal inside `container`.
 */
export function openWardrobeModal(container, player, portraits = {}, { onUpdate = null, onClose = null } = {}) {
  ensureWardrobeState(player);
  const kind = normalizeHeroKind(player);
  const catalog = OUTFIT_CATALOG[kind];
  const entries = Object.values(catalog);
  const heroTitle = kind === 'prollo' ? 'Tobi' : 'Anni';
  const portraitSrc = portraits?.[kind] || '';

  let closed = false;

  const syncLiveOutfitEverywhere = () => {
    onUpdate?.(player.outfitId, player.autoOutfit);
    if (typeof window !== 'undefined') {
      window._plf3D?.rebuildPlayerActors?.();
      window.__PLF_HUD_SYNC__?.();
    }
  };

  const render = () => {
    if (closed) return;
    const current = catalog[player.outfitId] || entries[0];
    const headerImgSrc = resolveHeroOutfitPortrait(player, portraitSrc);
    container.innerHTML = `
      <div class="modal-header" style="padding:12px 16px; border-bottom:3px solid #090d16; background:linear-gradient(90deg,#1e293b,#312e81);">
        <div style="display:flex; align-items:center; gap:12px;">
          ${headerImgSrc
            ? `<img src="${headerImgSrc}" alt="${heroTitle}" style="width:54px; height:54px; border-radius:11px; border:3px solid #fbbf24; box-shadow:2px 2px 0 #090d16; object-fit:cover; object-position:center 16%;" />`
            : `<span style="font-size:32px;">👗</span>`}
          <div>
            <h2 style="margin:0; font-size:21px; color:#fbbf24; letter-spacing:0.6px;">👗 KLEIDERSCHRANK · ${heroTitle.toUpperCase()}</h2>
            <span style="font-size:12.5px; color:#e2e8f0;">Wähle deinen Live-3D- &amp; Pop-Art-Look — beim Date gibt’s +10 % ❤️ Bonus!</span>
          </div>
        </div>
        <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
          <button type="button" id="ws-3d-btn" class="btn" style="padding:6px 12px; font-size:12.5px; font-weight:800; background:linear-gradient(135deg,#0ea5e9,#6366f1); color:#fff; border:2.5px solid #090d16; box-shadow:2px 2px 0 #090d16; border-radius:9px; cursor:pointer;">
            🧊 3D-Modelle
          </button>
          <button type="button" id="ws-auto-btn" class="btn ${player.autoOutfit ? 'btn-emerald' : ''}" style="padding:6px 12px; font-size:12.5px; font-weight:800;">
            🔄 Auto-Situationswechsel [T]: ${player.autoOutfit ? 'AN' : 'AUS'}
          </button>
        </div>
      </div>
      <div class="modal-body" style="padding:14px 16px; gap:12px; display:flex; flex-direction:column;">
        <div id="ws-grid" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(156px, 1fr)); gap:11px; width:100%;">
          ${entries
            .map((item) => {
              const active = item.id === player.outfitId;
              return `
                <button type="button" class="ws-outfit-card${active ? ' kb-focus' : ''}" data-outfit-id="${item.id}" style="
                  display:flex; flex-direction:column; align-items:stretch; gap:6px; padding:8px;
                  border-radius:12px; cursor:pointer; text-align:left;
                  background:${active ? 'linear-gradient(180deg,#1e3a5f,#0f172a)' : '#0f172a'};
                  border:3px solid ${active ? '#fbbf24' : '#334155'};
                  outline:${active ? '3px solid #fbbf24' : 'none'};
                  outline-offset:${active ? '1px' : '0'};
                  box-shadow:${active ? '0 0 0 2px #090d16, 0 0 14px rgba(251,191,36,0.55)' : '0 4px 10px rgba(0,0,0,0.35)'};
                  color:#f8fafc; transition:transform 0.12s ease, border-color 0.12s ease;
                ">
                  <div style="position:relative; border-radius:9px; overflow:hidden; border:2.5px solid #090d16; background:#1e293b; aspect-ratio:1 / 1; box-shadow:2px 2px 0 #090d16;">
                    ${item.imageUrl
                      ? `<img class="ws-preview-img" data-preview-id="${item.id}" src="${item.imageUrl}" alt="${item.label}" style="display:block; width:100%; height:100%; object-fit:cover; object-position:center 16%;" />`
                      : `<canvas class="ws-preview-canvas" data-preview-id="${item.id}" width="150" height="150" style="display:block; width:100%; height:100%;"></canvas>`}
                    ${active ? `<span style="position:absolute; top:6px; left:6px; background:#10b981; color:#052e16; font-weight:900; font-size:10.5px; padding:2px 7px; border-radius:6px; border:2px solid #090d16; box-shadow:1px 1px 0 #090d16;">✓ AKTIV</span>` : ''}
                    ${item.dateBonus > 1 ? `<span style="position:absolute; top:6px; right:6px; background:#ec4899; color:#fff; font-weight:900; font-size:10.5px; padding:2px 7px; border-radius:6px; border:2px solid #090d16; box-shadow:1px 1px 0 #090d16;">+10% ❤️</span>` : ''}
                  </div>
                  <div style="font-size:13px; font-weight:800; color:${active ? '#fde047' : '#f8fafc'};">${item.emoji} ${item.label}</div>
                  <div style="font-size:11.5px; color:#cbd5e1; line-height:1.3;">${item.desc}</div>
                </button>
              `;
            })
            .join('')}
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; padding:10px 14px; border-radius:10px; background:rgba(15,23,42,0.92); border:2.5px solid #334155;">
          <div style="display:flex; flex-direction:column; gap:2px;">
            <span style="font-size:13.5px; font-weight:800; color:#fde047;">Aktives Outfit: ${current.emoji} ${current.label}</span>
            <span style="font-size:12px; color:#cbd5e1;">${current.desc}${player.autoOutfit ? ' · Wechselt automatisch bei Sport & Date!' : ' · Manuelle Auswahl fixiert.'}</span>
          </div>
          <button type="button" id="ws-exit-btn" data-plf-finish-exit="1" class="btn btn-emerald" style="padding:9px 22px; font-size:15px; font-weight:900;">
            🚪 EXIT / Fertig [ENTER]
          </button>
        </div>
        <div style="font-size:11.5px; font-weight:700; color:#cbd5e1; text-align:center;">
          ⌨️ Pfeiltasten / WASD: Outfit wählen · [T]: Auto-Wechsel · [ENTER / ESC]: Fertig
        </div>
      </div>
    `;

    container.querySelectorAll('.ws-preview-canvas').forEach((canvas) => {
      const id = canvas.dataset.previewId;
      const pctx = canvas.getContext('2d');
      if (pctx) drawWardrobePreviewPortrait(pctx, kind, id, canvas.width, canvas.height);
    });

    container.querySelectorAll('.ws-outfit-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chosen = btn.dataset.outfitId;
        if (!chosen || !catalog[chosen]) return;
        player.outfitId = chosen;
        syncLiveOutfitEverywhere();
        render();
      });
    });

    container.querySelector('#ws-3d-btn')?.addEventListener('click', () => {
      if (typeof window !== 'undefined') window._plfOpen3DShowcase?.();
    });

    container.querySelector('#ws-auto-btn')?.addEventListener('click', () => {
      player.autoOutfit = !player.autoOutfit;
      syncLiveOutfitEverywhere();
      render();
    });

    container.querySelector('#ws-exit-btn')?.addEventListener('click', () => close());
  };

  const detectCols = () => {
    const cards = Array.from(container.querySelectorAll('.ws-outfit-card'));
    if (cards.length < 2 || typeof cards[0].getBoundingClientRect !== 'function') return entries.length;
    const firstTop = cards[0].getBoundingClientRect().top;
    let cols = 0;
    for (let i = 0; i < cards.length; i++) {
      if (Math.abs(cards[i].getBoundingClientRect().top - firstTop) <= 8) cols++;
      else break;
    }
    return cols > 0 ? cols : entries.length;
  };

  const onKeyDown = (e) => {
    if (closed) return;
    const k = e.key.toLowerCase();
    if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ' || e.code === 'Space') {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (k === 't' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      player.autoOutfit = !player.autoOutfit;
      syncLiveOutfitEverywhere();
      render();
    } else if (e.key === 'ArrowRight' || k === 'd' || e.key === 'ArrowLeft' || k === 'a') {
      e.preventDefault();
      const ids = entries.map((x) => x.id);
      const idx = Math.max(0, ids.indexOf(player.outfitId));
      const dir = e.key === 'ArrowRight' || k === 'd' ? 1 : -1;
      const next = (idx + dir + ids.length) % ids.length;
      player.outfitId = ids[next];
      syncLiveOutfitEverywhere();
      render();
      try {
        container.querySelector(`.ws-outfit-card[data-outfit-id="${player.outfitId}"]`)?.scrollIntoView?.({ block: 'nearest' });
      } catch {
        // Ignore scroll errors
      }
    } else if (e.key === 'ArrowDown' || k === 's' || e.key === 'ArrowUp' || k === 'w') {
      e.preventDefault();
      const ids = entries.map((x) => x.id);
      const idx = Math.max(0, ids.indexOf(player.outfitId));
      const cols = detectCols();
      const step = cols < ids.length ? cols : 1;
      const dir = e.key === 'ArrowDown' || k === 's' ? step : -step;
      const next = (idx + dir + ids.length * 2) % ids.length;
      player.outfitId = ids[next];
      syncLiveOutfitEverywhere();
      render();
      try {
        container.querySelector(`.ws-outfit-card[data-outfit-id="${player.outfitId}"]`)?.scrollIntoView?.({ block: 'nearest' });
      } catch {
        // Ignore scroll errors
      }
    }
  };

  function close() {
    if (closed) return;
    closed = true;
    window.removeEventListener('keydown', onKeyDown);
    syncLiveOutfitEverywhere();
    onClose?.(player.outfitId, player.autoOutfit);
  }

  window.addEventListener('keydown', onKeyDown);
  render();
  return close;
}
