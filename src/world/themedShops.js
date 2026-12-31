// Project Love Fighter V2 – Themed Specialty Shops & Extended Gift Catalog
// Provides 3 new Neo-Retro Pop-Art shops (Lotus-Bistro, Feder & Rahmen, Casa Nata),
// 5 extra gift items, logical per-shop gift assignments, choice builders, and canvas renderers.

const INK = '#090d16';

export const EXTRA_GIFTS = [
  {
    id: 'goldkette_herz',
    name: 'Mausi Halskette',
    emoji: '📿',
    price: 680,
    baseLovePoints: 590,
    storyNoteProllo:
      'Handpoliertes Gold aus der Maximilianstraße – funkelt fast so schön wie ihr Lächeln!',
    storyNoteMausi:
      'Zeitloses Schmuckstück für eure besonderen Münchner Abende!',
  },
  {
    id: 'matcha_box',
    name: 'Sommerrollen',
    emoji: '🌯',
    price: 390,
    baseLovePoints: 335,
    storyNoteProllo:
      'Frisch gerollt mit Erdnuss-Dip & Kräutern für den Isar-Abend!',
    storyNoteMausi:
      '100 % vegan, superfrisch und perfekt fürs gemeinsame Dachgeschoss-Picknick!',
  },
  {
    id: 'pralinen_schatulle',
    name: '99% Kakao Schoki',
    emoji: '🍫',
    price: 520,
    baseLovePoints: 445,
    storyNoteProllo:
      'Tiefdunkle 99-%-Edelbitter-Tafel für echte Kennerinnen – null Zucker-Kompromisse!',
    storyNoteMausi: 'Intensiver Edelkakao mit knusprigem Bruch in goldener Schleife!',
  },
  {
    id: 'pistazien_box',
    name: 'Pistazien-Törtchen & Espresso-Box',
    emoji: '🍰',
    price: 940,
    baseLovePoints: 820,
    storyNoteProllo:
      'Knusprige Pistazien-Tartelettes direkt aus der Backstube!',
    storyNoteMausi:
      'Süßer Urlaubs-Vibe für zwei auf dem Sendlinger Balkon!',
  },
  {
    id: 'tantra_gutschein',
    name: 'Tantra-Kurs Gutschein',
    emoji: '🧘',
    price: 890,
    baseLovePoints: 790,
    storyNoteProllo:
      'Kerzenschein, tiefer Atem und garantierte Gänsehaut zu zweit – ohne Kichern!',
    storyNoteMausi:
      'Achtsame Nähe, warme Öle und ein ganzer Abend nur für euch beide!',
  },
  {
    id: 'exklusiver_ohrring',
    name: 'Ein exklusiver Ohrring',
    emoji: '💎',
    price: 1750,
    baseLovePoints: 1580,
    storyNoteProllo:
      'Ein einziges funkelndes Einzelstück vom Goldschmied – sitzt wie angegossen!',
    storyNoteMausi:
      'Handgefasstes Unikat aus der Maximilianstraße mit unvergesslichem Funkeln!',
  },
  {
    id: 'monstera_pflanze',
    name: 'Monstera Pflanze',
    emoji: '🪴',
    price: 360,
    baseLovePoints: 315,
    storyNoteProllo:
      'Prächtige Fensterblatt-Dschungelkönigin im Terrakotta-Topf für die Almbachstraße 14!',
    storyNoteMausi:
      'Sattgrüne Herzblätter mit frischem Neuaustrieb fürs helle Dachgeschoss!',
  },
  {
    id: 'handpan',
    name: 'Handpan',
    emoji: '🛸',
    price: 1480,
    baseLovePoints: 1320,
    storyNoteProllo:
      'Handgehämmerte Stahlklang-Schale in D-Kurd – jeder Ton schwebt durchs Wohnzimmer!',
    storyNoteMausi:
      'Sphärische Obertöne für entspannte Sommerabende auf dem Balkon!',
  },
  {
    id: 'mundharmonika',
    name: 'Mundharmonika',
    emoji: '🎶',
    price: 280,
    baseLovePoints: 245,
    storyNoteProllo:
      'Blues-Harp im Messinggehäuse – passt in jede Jackentasche für spontane Ständchen!',
    storyNoteMausi:
      'Warmer Lagerfeuer- und Roadtrip-Klang für unterwegs!',
  },
  {
    id: 'geklauter_rollstuhl',
    name: 'Geklauter Rollstuhl',
    emoji: '🦽',
    price: 950,
    baseLovePoints: 880,
    hospitalHeistOnly: true,
    storyNoteProllo:
      'Frisch aus dem Pokécenter-Stationsflur entführt – bereit für Flur-Rennen in Sendling!',
    storyNoteMausi:
      'Chromblitzende Trophäe aus Schwester Joys Klinikflur – legendärer Insider!',
  },
  {
    id: 'selbstgebautes_schachbrett',
    name: 'Selbstgebautes Schachbrett',
    emoji: '♟️',
    price: 20000,
    baseLovePoints: 9000,
    storyNoteProllo:
      'Eigentlich unverkäuflich, meine Zeit ist sooooo kostbar – 64 handgeschliffene Edelholz-Felder auf den hundertstel Millimeter!',
    storyNoteMausi:
      'Das ultimative Perfektionisten-Meisterstück aus Nussbaum & Ahorn – unbezahlbare Handwerkskunst!',
  },
];

export const SHOP_GIFT_ASSIGNMENTS = {
  juwelier: ['goldkette_herz', 'exklusiver_ohrring', 'verlobungsring', 'selbstgebautes_schachbrett'],
  mediamarkt: ['monitor_setup'],
  lotus_bistro: ['glueckskeks', 'matcha_box', 'monstera_pflanze'],
  atelier_rahmen: [
    'mundharmonika',
    'monstera_pflanze',
    'liebesbrief',
    'einheitskugel',
    'handpan',
    'selbstgebautes_schachbrett',
  ],
  casa_nata: ['pralinen_schatulle', 'pasteis', 'tantra_gutschein', 'pistazien_box'],
};

export const GIFT_SHOP_IDS = new Set([
  'juwelier',
  'mediamarkt',
  'lotus_bistro',
  'atelier_rahmen',
  'casa_nata',
]);

export function isGiftShopBuilding(id) {
  return GIFT_SHOP_IDS.has(id);
}

export const NEW_THEMED_SHOP_BUILDINGS = [
  {
    id: 'lotus_bistro',
    name: 'Asia-Bistro „Lotus-Glück“',
    shortLabel: 'Lotus-Bistro',
    emoji: '🍜',
    district: 'Sendling-Süd',
    archRegion: 'munich',
    tileX: 12,
    tileY: 8,
    color: '#dc2626',
    roofColor: '#b91c1c',
    accentColor: '#f97316',
    npcName: 'Meisterin Mai',
    npcPortrait: 'monika',
    bribeCost: 0,
    bribable: false,
    introProllo:
      '„Dampfende Woks, frische Sommerrollen und 100 % vegane Glückskekse – garantierte Fischsaucen-Freiheit!“',
    introMausi:
      '„Frisch gerollt, knusprig serviert und mit echter Sendlinger Herzenswärme – was darf’s für euer Picknick sein?“',
    isThemedShop: true,
  },
  {
    id: 'atelier_rahmen',
    name: 'Kunst-Atelier & Papeterie „Feder & Rahmen“',
    shortLabel: 'Feder & Rahmen',
    emoji: '🎨',
    district: 'Glockenbach',
    archRegion: 'munich',
    tileX: 12,
    tileY: 10,
    color: '#7e22ce',
    roofColor: '#6b21a8',
    accentColor: '#a855f7',
    npcName: 'Galeristin Clara',
    npcPortrait: 'christiane',
    bribeCost: 0,
    bribable: false,
    introProllo:
      '„Vom handgeschriebenen Liebesbrief über Handpans bis zum unverkäuflichen 20.000-€-Meister-Schachbrett!“',
    introMausi:
      '„Feinstes Büttenpapier, Monstera-Unikate, Klangkunst und echte Galerie-Meisterwerke mit Herz und Logik!“',
    isThemedShop: true,
  },
  {
    id: 'casa_nata',
    name: 'Patisserie & Feinkost „Casa Nata“',
    shortLabel: 'Casa Nata',
    emoji: '🥐',
    district: 'Glockenbach',
    archRegion: 'munich',
    tileX: 14,
    tileY: 10,
    color: '#c2410c',
    roofColor: '#b45309',
    accentColor: '#eab308',
    npcName: 'Bäckerin Sofia',
    npcPortrait: 'mausi',
    bribeCost: 0,
    bribable: false,
    introProllo:
      '„Noch ofenwarm! Pastéis de Nata wie in Lagos, dunkle Pralinen und knusprige Pistazien-Törtchen!“',
    introMausi:
      '„Duftet nach Zimt, Vanille und Urlaub – die süßeste Abkürzung zu einem breiten Grinsen!“',
    isThemedShop: true,
  },
];

const THEMED_SHOP_ID_SET = new Set(NEW_THEMED_SHOP_BUILDINGS.map((b) => b.id));

export function isThemedShopId(id) {
  return THEMED_SHOP_ID_SET.has(id);
}

const SHOP_CLEAN_DESC = {
  juwelier: 'Ehrlich funkelndes Schmuckstück aus der Maximilianstraße!',
  mediamarkt: 'Top-Technik mit Kassenbon – sauber verpackt für euer Zuhause!',
  lotus_bistro: 'Frisch aus der Bistro-Küche & garantiert 100 % vegan!',
  atelier_rahmen: 'Handverlesene Papeterie & Galerie-Unikat aus Schwabing!',
  casa_nata: 'Ofenfrisch aus der Glockenbacher Meister-Backstube!',
};

export function buildThemedShopChoices(buildingId, player, priceScale = 1, allGifts = EXTRA_GIFTS) {
  const assignedIds = SHOP_GIFT_ASSIGNMENTS[buildingId];
  if (!assignedIds || assignedIds.length === 0) return [];

  const giftList = Array.isArray(allGifts) ? allGifts : EXTRA_GIFTS;
  const giftMap = new Map(giftList.map((g) => [g.id, g]));
  for (const extra of EXTRA_GIFTS) {
    if (!giftMap.has(extra.id)) giftMap.set(extra.id, extra);
  }

  const scale = Number.isFinite(priceScale) && priceScale > 0 ? priceScale : 1;
  const hotMoney = Number(player?.hotMoney) || 0;
  const cleanMoney = Number(player?.cleanMoney) || 0;
  const hotMultiplier =
    Number.isFinite(player?.hotMultiplier) && player.hotMultiplier > 0
      ? player.hotMultiplier
      : 1;
  const cleanDesc =
    SHOP_CLEAN_DESC[buildingId] || 'Mit Liebe ausgewählt für deinen Schatz!';

  const choices = [];
  for (const giftId of assignedIds) {
    const gift = giftMap.get(giftId);
    if (!gift) continue;

    const price = Math.round(gift.price * scale);
    const useHot = hotMoney >= price;
    const boostedLove = Math.round(gift.baseLovePoints * hotMultiplier);

    choices.push({
      id: `buy_${gift.id}`,
      title: `${gift.emoji} ${gift.name}`,
      desc: useHot
        ? `Bezahlt mit Heißem Geld zündet der ${hotMultiplier}×-Turbo in Sendling!`
        : cleanDesc,
      tag: `${price} €`,
      badges: useHot
        ? [
            { text: `🔥 -${price} €`, tone: 'amber' },
            { text: `❤️ ~${boostedLove}`, tone: 'emerald' },
          ]
        : [
            { text: `-${price} €`, tone: 'amber' },
            { text: `❤️ +${gift.baseLovePoints}`, tone: 'emerald' },
          ],
      disabled: cleanMoney + hotMoney < price,
    });
  }

  return choices;
}

// ---------------------------------------------------------------------------
// Neo-Retro Pop-Art 2.5D Canvas Rendering Helpers (140×140 tile space)
// Bold #090d16 ink outlines, zero comic words, zero speech bubbles.
// ---------------------------------------------------------------------------

function rr(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function getShopId(building) {
  return typeof building === 'string' ? building : building?.id;
}

function drawPlanter(ctx, cx, cy, potColor, leafColor, highlightLeaf) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.fillStyle = potColor;
  ctx.beginPath();
  ctx.moveTo(cx - 7, cy);
  ctx.lineTo(cx + 7, cy);
  ctx.lineTo(cx + 5, cy + 10);
  ctx.lineTo(cx - 5, cy + 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = leafColor;
  ctx.beginPath();
  ctx.arc(cx, cy - 4, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = highlightLeaf;
  ctx.beginPath();
  ctx.arc(cx - 2.2, cy - 6, 3.2, 0, Math.PI * 2);
  ctx.fill();
}

export function drawThemedShopGround(ctx, building, px, py) {
  const id = getShopId(building);
  const cx = px + 70;
  ctx.save();
  ctx.strokeStyle = INK;

  if (id === 'lotus_bistro') {
    // Warm sandstone apron with terracotta rim
    ctx.fillStyle = '#fde68a';
    ctx.lineWidth = 2.4;
    rr(ctx, px + 8, py + 12, 124, 120, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fed7aa';
    ctx.lineWidth = 1.8;
    rr(ctx, px + 18, py + 24, 104, 96, 12);
    ctx.fill();
    ctx.stroke();

    // Subtle stone tiles leading from entrance
    ctx.fillStyle = '#fca5a5';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      rr(ctx, cx - 18 + i * 2, py + 108 + i * 8, 36 - i * 4, 5.5, 2.5);
      ctx.fill();
      ctx.stroke();
    }
    // Decorative corner garden stones
    ctx.fillStyle = '#d6d3d1';
    for (const [sx, sy] of [
      [px + 22, py + 114],
      [px + 116, py + 114],
    ]) {
      ctx.beginPath();
      ctx.ellipse(sx, sy, 8, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (id === 'atelier_rahmen') {
    // Crisp lavender-white terrazzo gallery forecourt
    ctx.fillStyle = '#ede9fe';
    ctx.lineWidth = 2.4;
    rr(ctx, px + 8, py + 12, 124, 120, 18);
    ctx.fill();
    ctx.stroke();

    // Inner violet border inlay
    ctx.fillStyle = '#faf5ff';
    ctx.strokeStyle = '#7e22ce';
    ctx.lineWidth = 1.8;
    rr(ctx, px + 18, py + 22, 104, 100, 12);
    ctx.fill();
    ctx.stroke();

    // Gallery checkerboard entry runner
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.3;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#a855f7' : '#f5f3ff';
        ctx.fillRect(px + 68 + c * 10, py + 112 + r * 7, 10, 7);
        ctx.strokeRect(px + 68 + c * 10, py + 112 + r * 7, 10, 7);
      }
    }
  } else if (id === 'casa_nata') {
    // Sunny Lisbon-inspired limestone patio with terracotta trim
    ctx.fillStyle = '#fef3c7';
    ctx.lineWidth = 2.4;
    rr(ctx, px + 8, py + 12, 124, 120, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ea580c';
    ctx.lineWidth = 1.8;
    rr(ctx, px + 16, py + 22, 108, 100, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fffbeb';
    rr(ctx, px + 22, py + 28, 96, 88, 9);
    ctx.fill();

    // Azulejo blue-and-yellow tile corners on the forecourt
    for (const [tx, ty] of [
      [px + 25, py + 102],
      [px + 103, py + 102],
    ]) {
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(tx, ty, 12, 12);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(tx, ty, 12, 12);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(tx + 6, ty + 2);
      ctx.lineTo(tx + 10, ty + 6);
      ctx.lineTo(tx + 6, ty + 10);
      ctx.lineTo(tx + 2, ty + 6);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawLotusBistroFacade(ctx, px, py) {
  const cx = px + 70;

  // Ambient drop shadow
  ctx.fillStyle = 'rgba(9, 13, 22, 0.28)';
  rr(ctx, px + 22, py + 52, 102, 66, 8);
  ctx.fill();

  // Warm cream stucco building body
  ctx.fillStyle = '#fef3c7';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  rr(ctx, px + 18, py + 44, 104, 70, 6);
  ctx.fill();
  ctx.stroke();

  // Crimson lower wainscot
  ctx.fillStyle = '#991b1b';
  rr(ctx, px + 18, py + 84, 104, 30, 5);
  ctx.fill();
  ctx.stroke();

  // Gold horizontal trim strip
  ctx.fillStyle = '#facc15';
  ctx.fillRect(px + 19, py + 82, 102, 5);
  ctx.strokeRect(px + 19, py + 82, 102, 5);

  // Lacquered red corner pilasters
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(px + 18, py + 46, 8, 68);
  ctx.strokeRect(px + 18, py + 46, 8, 68);
  ctx.fillRect(px + 114, py + 46, 8, 68);
  ctx.strokeRect(px + 114, py + 46, 8, 68);

  // Glowing side windows with lattice mullions
  for (const wx of [px + 30, px + 88]) {
    const wg = ctx.createLinearGradient(wx, py + 62, wx, py + 94);
    wg.addColorStop(0, '#fed7aa');
    wg.addColorStop(1, '#fb923c');
    ctx.fillStyle = wg;
    rr(ctx, wx, py + 64, 22, 30, 3);
    ctx.fill();
    ctx.stroke();

    // Shine streak
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.moveTo(wx + 3, py + 66);
    ctx.lineTo(wx + 11, py + 66);
    ctx.lineTo(wx + 4, py + 84);
    ctx.closePath();
    ctx.fill();

    // Lattice bars
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(wx + 11, py + 64);
    ctx.lineTo(wx + 11, py + 94);
    ctx.moveTo(wx, py + 79);
    ctx.lineTo(wx + 22, py + 79);
    ctx.stroke();
    ctx.lineWidth = 2.4;
  }

  // Central shoji sliding double door
  ctx.fillStyle = '#fde68a';
  rr(ctx, cx - 13, py + 72, 26, 42, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7c2d12';
  ctx.fillRect(cx - 12, py + 94, 24, 19);
  ctx.strokeRect(cx - 12, py + 94, 24, 19);
  ctx.beginPath();
  ctx.moveTo(cx, py + 72);
  ctx.lineTo(cx, py + 114);
  ctx.stroke();
  // Door handles
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(cx - 3.5, py + 99, 2, 0, Math.PI * 2);
  ctx.arc(cx + 3.5, py + 99, 2, 0, Math.PI * 2);
  ctx.fill();

  // Pagoda-curved red/gold roof & awning
  ctx.fillStyle = '#b91c1c';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(px + 4, py + 52);
  ctx.quadraticCurveTo(px + 18, py + 44, px + 34, py + 30);
  ctx.lineTo(px + 106, py + 30);
  ctx.quadraticCurveTo(px + 122, py + 44, px + 136, py + 52);
  ctx.quadraticCurveTo(px + 120, py + 62, px + 104, py + 60);
  ctx.lineTo(px + 36, py + 60);
  ctx.quadraticCurveTo(px + 20, py + 62, px + 4, py + 52);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Upper bright red pagoda highlight ribs
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 2.2;
  for (const rx of [px + 34, px + 48, px + 62, px + 78, px + 92, px + 106]) {
    ctx.beginPath();
    ctx.moveTo(rx, py + 33);
    ctx.lineTo(rx + (rx < cx ? -6 : 6), py + 56);
    ctx.stroke();
  }

  // Gold fascia edge & ridge cap
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(px + 9, py + 53);
  ctx.quadraticCurveTo(px + 22, py + 60, px + 36, py + 58);
  ctx.lineTo(px + 104, py + 58);
  ctx.quadraticCurveTo(px + 118, py + 60, px + 131, py + 53);
  ctx.stroke();

  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  rr(ctx, px + 30, py + 27, 80, 7, 3.5);
  ctx.fill();
  ctx.stroke();

  // Glowing hanging paper lanterns on left & right upturned eaves
  for (const lx of [px + 15, px + 125]) {
    const ly = py + 67;
    // Cord
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx, py + 56);
    ctx.lineTo(lx, ly - 8);
    ctx.stroke();

    // Soft warm lantern glow
    ctx.fillStyle = 'rgba(251, 146, 60, 0.36)';
    ctx.beginPath();
    ctx.arc(lx, ly, 13, 0, Math.PI * 2);
    ctx.fill();

    // Red ribbed body
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(lx, ly, 7, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner bright amber glow spot
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.ellipse(lx, ly, 3.2, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Gold top & bottom caps + tiny tassel
    ctx.fillStyle = '#facc15';
    ctx.fillRect(lx - 4, ly - 9.5, 8, 3);
    ctx.strokeRect(lx - 4, ly - 9.5, 8, 3);
    ctx.fillRect(lx - 3.5, ly + 6.5, 7, 2.5);
    ctx.strokeRect(lx - 3.5, ly + 6.5, 7, 2.5);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx, ly + 9);
    ctx.lineTo(lx, ly + 15);
    ctx.stroke();
  }

  // Rooftop noodle-bowl sign emblem (pure icon, zero text)
  const sy = py + 17;
  ctx.fillStyle = '#090d16';
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(cx, sy, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Outer crisp ink ring
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, sy, 16.5, 0, Math.PI * 2);
  ctx.stroke();

  // Steam curls
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 1.7;
  for (const sx of [cx - 4.5, cx, cx + 4.5]) {
    ctx.beginPath();
    ctx.moveTo(sx, sy - 1);
    ctx.quadraticCurveTo(sx - 2, sy - 4.5, sx + 1.5, sy - 8);
    ctx.stroke();
  }
  // Chopsticks
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 2, sy - 1);
  ctx.lineTo(cx + 11, sy - 7);
  ctx.moveTo(cx + 1, sy);
  ctx.lineTo(cx + 12, sy - 3);
  ctx.stroke();
  // Bowl
  ctx.fillStyle = '#f97316';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(cx, sy + 1, 9.5, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fde047';
  ctx.fillRect(cx - 4, sy + 10, 8, 2.5);

  // Small bamboo planters beside entrance
  drawPlanter(ctx, px + 36, py + 105, '#b45309', '#16a34a', '#4ade80');
  drawPlanter(ctx, px + 104, py + 105, '#b45309', '#16a34a', '#4ade80');
}

function drawAtelierRahmenFacade(ctx, px, py) {
  const cx = px + 70;

  // Ambient drop shadow
  ctx.fillStyle = 'rgba(9, 13, 22, 0.25)';
  rr(ctx, px + 24, py + 44, 100, 74, 8);
  ctx.fill();

  // Main pastel lavender-white gallery body
  ctx.fillStyle = '#faf5ff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  rr(ctx, px + 20, py + 38, 100, 76, 6);
  ctx.fill();
  ctx.stroke();

  // Fluted pastel lavender side pilasters
  ctx.fillStyle = '#ddd6fe';
  ctx.fillRect(px + 20, py + 40, 10, 74);
  ctx.strokeRect(px + 20, py + 40, 10, 74);
  ctx.fillRect(px + 110, py + 40, 10, 74);
  ctx.strokeRect(px + 110, py + 40, 10, 74);

  // Lower plinth base
  ctx.fillStyle = '#c4b5fd';
  ctx.fillRect(px + 20, py + 104, 100, 10);
  ctx.strokeRect(px + 20, py + 104, 100, 10);

  // Decorative violet cornice band & parapet
  ctx.fillStyle = '#7e22ce';
  rr(ctx, px + 14, py + 31, 112, 11, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#facc15';
  ctx.fillRect(px + 16, py + 41, 108, 3.5);
  ctx.strokeRect(px + 16, py + 41, 108, 3.5);

  // Tall arched gallery display window (left side)
  const wx = px + 34;
  const wy = py + 52;
  const ww = 40;
  const wh = 54;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(wx, wy + wh);
  ctx.lineTo(wx, wy + 20);
  ctx.arc(wx + ww / 2, wy + 20, ww / 2, Math.PI, 0);
  ctx.lineTo(wx + ww, wy + wh);
  ctx.closePath();
  ctx.fillStyle = '#e0f2fe';
  ctx.fill();
  ctx.clip();

  // Soft interior gallery backdrop
  ctx.fillStyle = '#f5f3ff';
  ctx.fillRect(wx, wy + 34, ww, 24);

  // Framed artwork #1 (abstract sun over cobalt hills)
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.fillRect(wx + 5, wy + 18, 15, 21);
  ctx.strokeRect(wx + 5, wy + 18, 15, 21);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(wx + 7, wy + 20, 11, 17);
  ctx.fillStyle = '#fb7185';
  ctx.beginPath();
  ctx.arc(wx + 12.5, wy + 25.5, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1e3a8a';
  ctx.beginPath();
  ctx.moveTo(wx + 7, wy + 37);
  ctx.lineTo(wx + 13, wy + 29);
  ctx.lineTo(wx + 18, wy + 37);
  ctx.closePath();
  ctx.fill();

  // Framed artwork #2 (Bauhaus geometric canvas)
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(wx + 22, wy + 24, 14, 19);
  ctx.strokeRect(wx + 22, wy + 24, 14, 19);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(wx + 24, wy + 26, 10, 15);
  ctx.fillStyle = '#a855f7';
  ctx.fillRect(wx + 24, wy + 26, 10, 6);
  ctx.fillStyle = '#14b8a6';
  ctx.beginPath();
  ctx.arc(wx + 29, wy + 36, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Crisp window glass specular shine
  ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
  ctx.beginPath();
  ctx.moveTo(wx + 2, wy + 6);
  ctx.lineTo(wx + 16, wy + 6);
  ctx.lineTo(wx - 2, wy + 44);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Arched window bold ink & gold rim
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(wx, wy + wh);
  ctx.lineTo(wx, wy + 20);
  ctx.arc(wx + ww / 2, wy + 20, ww / 2, Math.PI, 0);
  ctx.lineTo(wx + ww, wy + wh);
  ctx.closePath();
  ctx.stroke();

  // Arched royal-plum gallery door (right side)
  const dx = px + 82;
  const dy = py + 62;
  const dw = 24;
  const dh = 52;
  ctx.fillStyle = '#581c87';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(dx, dy + dh);
  ctx.lineTo(dx, dy + 12);
  ctx.arc(dx + dw / 2, dy + 12, dw / 2, Math.PI, 0);
  ctx.lineTo(dx + dw, dy + dh);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Door glass pane
  ctx.fillStyle = '#bae6fd';
  rr(ctx, dx + 5, dy + 14, 14, 18, 2);
  ctx.fill();
  ctx.stroke();
  // Brass handle
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(dx + 19, dy + 35, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Scalloped lavender boutique awning over door
  const ay = py + 51;
  ctx.fillStyle = '#a855f7';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.1;
  rr(ctx, dx - 3, ay, dw + 6, 11, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#faf5ff';
  ctx.fillRect(dx + 4, ay + 1, 6, 9);
  ctx.fillRect(dx + 15, ay + 1, 6, 9);
  ctx.strokeRect(dx - 3, ay, dw + 6, 11);

  // Rooftop golden picture-frame sign emblem (zero text)
  const fx = cx - 18;
  const fy = py + 6;
  ctx.fillStyle = '#fbbf24';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  rr(ctx, fx, fy, 36, 26, 3);
  ctx.fill();
  ctx.stroke();

  // Inner gallery canvas inside gold frame
  ctx.fillStyle = '#fdf4ff';
  ctx.lineWidth = 1.9;
  ctx.fillRect(fx + 5, fy + 5, 26, 16);
  ctx.strokeRect(fx + 5, fy + 5, 26, 16);

  // Vivid abstract color swatches inside canvas
  ctx.fillStyle = '#06b6d4';
  ctx.beginPath();
  ctx.arc(fx + 12, fy + 13, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ec4899';
  ctx.beginPath();
  ctx.moveTo(fx + 17, fy + 19);
  ctx.lineTo(fx + 23, fy + 8);
  ctx.lineTo(fx + 29, fy + 19);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#facc15';
  ctx.fillRect(fx + 14, fy + 7, 5, 5);

  // Corner miter lines on frame
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(fx, fy);
  ctx.lineTo(fx + 5, fy + 5);
  ctx.moveTo(fx + 36, fy);
  ctx.lineTo(fx + 31, fy + 5);
  ctx.moveTo(fx, fy + 26);
  ctx.lineTo(fx + 5, fy + 21);
  ctx.moveTo(fx + 36, fy + 26);
  ctx.lineTo(fx + 31, fy + 21);
  ctx.stroke();

  // Neat lavender topiary planter by corner
  drawPlanter(ctx, px + 26, py + 106, '#7e22ce', '#22c55e', '#86efac');
}

function drawCasaNataFacade(ctx, px, py) {
  const cx = px + 70;

  // Ambient drop shadow
  ctx.fillStyle = 'rgba(9, 13, 22, 0.28)';
  rr(ctx, px + 22, py + 46, 102, 72, 8);
  ctx.fill();

  // Sunny yellow stucco building body
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  rr(ctx, px + 18, py + 38, 104, 76, 6);
  ctx.fill();
  ctx.stroke();

  // Terracotta lower base plinth
  ctx.fillStyle = '#c2410c';
  rr(ctx, px + 18, py + 94, 104, 20, 4);
  ctx.fill();
  ctx.stroke();

  // Terracotta roof tiles parapet cap
  ctx.fillStyle = '#ea580c';
  rr(ctx, px + 15, py + 30, 110, 12, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#c2410c';
  for (let rx = px + 21; rx <= px + 109; rx += 14) {
    ctx.beginPath();
    ctx.arc(rx + 4, py + 31, 5.5, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
  }

  // Wide warm glowing bakery display window (left)
  const wx = px + 26;
  const wy = py + 64;
  const ww = 54;
  const wh = 36;
  const wg = ctx.createLinearGradient(wx, wy, wx, wy + wh);
  wg.addColorStop(0, '#fffbeb');
  wg.addColorStop(1, '#fcd34d');
  ctx.fillStyle = wg;
  rr(ctx, wx, wy, ww, wh, 5);
  ctx.fill();
  ctx.stroke();

  // Interior pastry trays (two brass shelves with golden pastéis!)
  for (const ty of [wy + 16, wy + 29]) {
    ctx.fillStyle = '#92400e';
    ctx.fillRect(wx + 4, ty, ww - 8, 3.5);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(wx + 4, ty, ww - 8, 3.5);
    for (let tx = wx + 9; tx <= wx + ww - 13; tx += 11) {
      // Crisp golden tartlet
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + 8, ty);
      ctx.lineTo(tx + 6.8, ty - 5.5);
      ctx.lineTo(tx + 1.2, ty - 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#78350f';
      ctx.fillRect(tx + 2.5, ty - 5.5, 3, 2);
    }
  }

  // Diagonal glass shine
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.moveTo(wx + 4, wy + 2);
  ctx.lineTo(wx + 18, wy + 2);
  ctx.lineTo(wx + 6, wy + 34);
  ctx.closePath();
  ctx.fill();

  // Window ink frame outline
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  rr(ctx, wx, wy, ww, wh, 5);
  ctx.stroke();

  // Charming espresso-brown arched door (right)
  const dx = px + 87;
  const dy = py + 64;
  const dw = 25;
  const dh = 50;
  ctx.fillStyle = '#7c2d12';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(dx, dy + dh);
  ctx.lineTo(dx, dy + 11);
  ctx.arc(dx + dw / 2, dy + 11, dw / 2, Math.PI, 0);
  ctx.lineTo(dx + dw, dy + dh);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Door warm frosted glass upper pane
  ctx.fillStyle = '#fef08a';
  rr(ctx, dx + 5, dy + 12, 15, 17, 2);
  ctx.fill();
  ctx.stroke();
  // Brass push knob
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(dx + 19, dy + 35, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Classic terracotta & cream striped awning across full storefront
  const ax = px + 14;
  const ay = py + 43;
  const aw = 112;
  const ah = 18;
  ctx.save();
  rr(ctx, ax, ay, aw, ah, 4);
  ctx.clip();
  const stripeW = 14;
  for (let i = 0; i * stripeW < aw + stripeW; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#fffbeb';
    ctx.fillRect(ax + i * stripeW, ay, stripeW, ah);
  }
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  rr(ctx, ax, ay, aw, ah, 4);
  ctx.stroke();

  // Scalloped awning valance
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#fffbeb';
    ctx.beginPath();
    ctx.arc(ax + 7 + i * 14, ay + ah, 7, 0, Math.PI);
    ctx.fill();
    ctx.stroke();
  }

  // Rooftop golden croissant sign emblem (zero text)
  const sy = py + 17;
  ctx.fillStyle = '#431407';
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(cx, sy, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, sy, 16.5, 0, Math.PI * 2);
  ctx.stroke();

  // Layered golden croissant icon
  ctx.fillStyle = '#f59e0b';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(cx, sy + 2, 10, Math.PI * 1.12, Math.PI * 1.88);
  ctx.quadraticCurveTo(cx + 9, sy + 6.5, cx + 6, sy + 4.5);
  ctx.quadraticCurveTo(cx, sy - 0.5, cx - 6, sy + 4.5);
  ctx.quadraticCurveTo(cx - 9, sy + 6.5, cx - 9.2, sy - 1.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Croissant flaky highlight ridges
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.ellipse(cx, sy - 3.5, 4.2, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - 4.2, sy - 4.5);
  ctx.lineTo(cx - 2.6, sy + 1.5);
  ctx.moveTo(cx + 4.2, sy - 4.5);
  ctx.lineTo(cx + 2.6, sy + 1.5);
  ctx.stroke();

  // Warm terracotta flower box / olive planter
  drawPlanter(ctx, px + 34, py + 106, '#ea580c', '#65a30d', '#a3e635');
}

export function drawThemedShopFacade(ctx, building, px, py) {
  const id = getShopId(building);
  ctx.save();
  if (id === 'lotus_bistro') {
    drawLotusBistroFacade(ctx, px, py);
  } else if (id === 'atelier_rahmen') {
    drawAtelierRahmenFacade(ctx, px, py);
  } else if (id === 'casa_nata') {
    drawCasaNataFacade(ctx, px, py);
  }
  ctx.restore();
}
