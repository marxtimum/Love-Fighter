// Project Love Fighter V2 – Munich Expansion Locations & Compressed Algarve Coast Extras
// Provides Bahnwärter Thiel, SoneBite (Tanzstudio), Therme Erding, INDIE vinyl gift,
// Pop-Art 2.5D renderers (140x140 tile space), choice builders, and coastal scenery props.

const INK = '#090d16';
const TILE = 140;

export const EXPANSION_GIFTS = [
  {
    id: 'indie_vinyl',
    name: 'Limitierte Bahnwärter-Vinyl',
    emoji: '💿',
    price: 460,
    baseLovePoints: 410,
    storyNoteProllo: 'Handnummerierte Münchner Techno- & Indie-Pressung direkt aus dem Containerdorf!',
    storyNoteMausi: 'Knistert warm auf dem Plattenspieler im Sendlinger Dachgeschoss!',
  },
];

export const EXPANSION_BUILDINGS = [
  {
    id: 'bahnwaerter_thiel',
    name: 'Bahnwärter Thiel',
    shortLabel: 'Bahnwärter Thiel',
    emoji: '🚂',
    district: 'Schlachthofviertel',
    archRegion: 'munich',
    tileX: 10,
    tileY: 12,
    color: '#0f766e',
    roofColor: '#0d9488',
    accentColor: '#f472b6',
    npcName: 'Kulturwärter Leo',
    npcPortrait: 'jakl',
    bribeCost: 0,
    bribable: false,
    introProllo:
      '„Zwischen U-Bahn-Waggon, Flohmarkt und bunten Containern – schnapp dir Pfandbons, Vinyl oder mal eine Wand neu an!“',
    introMausi:
      '„Kreativer Kultur-Spot im Schlachthofviertel: Lichterketten, Indie-Platten und beste Stimmung unter dem Waggon!“',
    isExpansionLocation: true,
  },
  {
    id: 'sonebite',
    name: 'SoneBite',
    shortLabel: 'SoneBite',
    emoji: '🤸',
    district: 'Schwabing',
    archRegion: 'munich',
    tileX: 18,
    tileY: 4,
    color: '#6d28d9',
    roofColor: '#7c3aed',
    accentColor: '#38bdf8',
    npcName: 'Coach Alina',
    npcPortrait: 'carina',
    bribeCost: 0,
    bribable: false,
    introProllo:
      '„Schluss mit krummem Rücken – bei SoneBite lernst du endlich saubere Handstände und lockere Moves!“',
    introMausi:
      '„Warmer Eichenparkett-Flow, klare Beats und jede Menge Körperspannung – bereit für die Session?“',
    isExpansionLocation: true,
  },
  {
    id: 'therme_erding',
    name: 'Therme Erding',
    shortLabel: 'Therme Erding',
    emoji: '🌴',
    district: 'Erding / Nordost',
    archRegion: 'munich',
    tileX: 29,
    tileY: 4,
    color: '#0369a1',
    roofColor: '#0284c7',
    accentColor: '#2dd4bf',
    npcName: 'Bademeister Schorsch',
    npcPortrait: 'albert',
    bribeCost: 0,
    bribable: false,
    introProllo:
      '„Palmen, Glaskuppel, Rutschen und leider ein paar neugierige Spanner – hilf mir kurz, dann entspannst du wie im Urlaub!“',
    introMausi:
      '„Türkise Lagune, warmer Aufguss und Poolbar unter Palmen – hier lädt euer komplettes Team wieder auf 100 %!“',
    isExpansionLocation: true,
  },
];

const EXPANSION_ID_SET = new Set(EXPANSION_BUILDINGS.map((b) => b.id));

export function isExpansionBuildingId(id) {
  return EXPANSION_ID_SET.has(id);
}

function getBuildingId(building) {
  return typeof building === 'string' ? building : building?.id;
}

// ---------------------------------------------------------------------------
// Drawing Helpers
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

function drawCorrugatedContainer(ctx, x, y, w, h, baseColor, shadeColor, highlightColor) {
  ctx.fillStyle = baseColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  rr(ctx, x, y, w, h, 3);
  ctx.fill();
  ctx.stroke();

  // Corrugation ribs
  ctx.strokeStyle = shadeColor;
  ctx.lineWidth = 1.6;
  for (let rx = x + 6; rx < x + w - 4; rx += 6) {
    ctx.beginPath();
    ctx.moveTo(rx, y + 3);
    ctx.lineTo(rx, y + h - 3);
    ctx.stroke();
  }

  // Top highlight band
  ctx.fillStyle = highlightColor;
  ctx.fillRect(x + 2, y + 2, w - 4, 3);

  // Corner brackets
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x, y, 4, 4);
  ctx.fillRect(x + w - 4, y, 4, 4);
  ctx.fillRect(x, y + h - 4, 4, 4);
  ctx.fillRect(x + w - 4, y + h - 4, 4, 4);

  // Crisp outer ink rim
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  rr(ctx, x, y, w, h, 3);
  ctx.stroke();
}

function drawMiniPalm(ctx, bx, by, scale = 1, lean = 0) {
  ctx.save();
  ctx.translate(bx, by);
  ctx.scale(scale, scale);

  // Ground shadow
  ctx.fillStyle = 'rgba(9, 13, 22, 0.22)';
  ctx.beginPath();
  ctx.ellipse(lean * 8, 2, 11, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  const topX = lean * 18;
  const topY = -36;

  // Trunk
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(topX * 0.45, -18, topX, topY);
  ctx.stroke();

  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(topX * 0.45, -18, topX, topY);
  ctx.stroke();

  // Fronds
  const frondAngles = [-2.65, -2.15, -1.6, -1.0, -0.45, 0.05];
  for (let i = 0; i < frondAngles.length; i++) {
    const a = frondAngles[i];
    const len = i % 2 === 0 ? 22 : 18;
    const fx = topX + Math.cos(a) * len;
    const fy = topY + Math.sin(a) * len + 7;
    const mx = topX + Math.cos(a) * (len * 0.55);
    const my = topY + Math.sin(a) * (len * 0.55) - 5;

    ctx.strokeStyle = INK;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(mx, my, fx, fy);
    ctx.stroke();

    ctx.strokeStyle = i % 2 === 0 ? '#16a34a' : '#22c55e';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(mx, my, fx, fy);
    ctx.stroke();
  }

  // Coconuts
  ctx.fillStyle = '#78350f';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  for (const [ox, oy] of [[-2.5, 2.5], [2.5, 3]]) {
    ctx.beginPath();
    ctx.arc(topX + ox, topY + oy, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Building Ground Renderers (140×140 tile space)
// ---------------------------------------------------------------------------

export function drawExpansionBuildingGround(ctx, building, x, y) {
  const id = getBuildingId(building);
  const cx = x + 70;
  ctx.save();
  ctx.strokeStyle = INK;

  if (id === 'bahnwaerter_thiel') {
    // Concrete gravel courtyard
    ctx.fillStyle = '#cbd5e1';
    ctx.lineWidth = 2.4;
    rr(ctx, x + 6, y + 10, 128, 124, 14);
    ctx.fill();
    ctx.stroke();

    // Inner darker asphalt yard
    ctx.fillStyle = '#64748b';
    ctx.lineWidth = 1.8;
    rr(ctx, x + 14, y + 20, 112, 104, 10);
    ctx.fill();
    ctx.stroke();

    // Subtle gravel speckles
    ctx.fillStyle = 'rgba(226, 232, 240, 0.35)';
    for (let i = 0; i < 16; i++) {
      const gx = x + 20 + ((i * 29) % 100);
      const gy = y + 96 + ((i * 17) % 24);
      ctx.fillRect(gx, gy, 3, 2);
    }

    // Painted Pop-Art festival arrow stripes pointing toward entrance
    const arrowColors = ['#f472b6', '#facc15', '#2dd4bf'];
    for (let i = 0; i < 3; i++) {
      const ay = y + 108 + i * 7.5;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 18, ay + 4);
      ctx.lineTo(cx, ay - 2);
      ctx.lineTo(cx + 18, ay + 4);
      ctx.stroke();

      ctx.strokeStyle = arrowColors[i];
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(cx - 18, ay + 4);
      ctx.lineTo(cx, ay - 2);
      ctx.lineTo(cx + 18, ay + 4);
      ctx.stroke();
    }
  } else if (id === 'sonebite') {
    // Sleek modern concrete & lavender studio forecourt
    ctx.fillStyle = '#e2e8f0';
    ctx.lineWidth = 2.4;
    rr(ctx, x + 8, y + 12, 124, 120, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.lineWidth = 1.8;
    rr(ctx, x + 16, y + 22, 108, 100, 11);
    ctx.fill();
    ctx.stroke();

    // Subtle studio floor mats in front
    const mats = [
      { mx: x + 26, my: y + 104, c: '#7c3aed' },
      { mx: x + 84, my: y + 104, c: '#38bdf8' },
    ];
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    for (const m of mats) {
      ctx.fillStyle = m.c;
      rr(ctx, m.mx, m.my, 30, 11, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(m.mx + 3, m.my + 2.5, 24, 2.5);
    }

    // Center accent runner
    ctx.fillStyle = '#ddd6fe';
    rr(ctx, cx - 12, y + 103, 24, 17, 4);
    ctx.fill();
    ctx.stroke();
  } else if (id === 'therme_erding') {
    // Sandy lagoon edge apron
    ctx.fillStyle = '#fde68a';
    ctx.lineWidth = 2.4;
    rr(ctx, x + 6, y + 10, 128, 124, 20);
    ctx.fill();
    ctx.stroke();

    // Turquoise lagoon pool edge
    const poolGrad = ctx.createLinearGradient(x, y + 76, x, y + 126);
    poolGrad.addColorStop(0, '#5eead4');
    poolGrad.addColorStop(1, '#0284c7');
    ctx.fillStyle = poolGrad;
    ctx.lineWidth = 2;
    rr(ctx, x + 16, y + 84, 108, 42, 16);
    ctx.fill();
    ctx.stroke();

    // Subtle wave highlights inside pool
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1.6;
    for (const [wx, wy] of [
      [x + 28, y + 102],
      [x + 88, y + 108],
      [x + 58, y + 118],
    ]) {
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + 8, wy - 3, wx + 16, wy);
      ctx.stroke();
    }

    // Timber walkway to cupola entry
    ctx.fillStyle = '#d97706';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    rr(ctx, cx - 13, y + 82, 26, 46, 4);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.3;
    for (let py = y + 90; py < y + 126; py += 7) {
      ctx.beginPath();
      ctx.moveTo(cx - 12, py);
      ctx.lineTo(cx + 12, py);
      ctx.stroke();
    }

    // Small sun loungers flanking the pool
    const loungers = [
      { lx: x + 22, ly: y + 94, c: '#fb7185' },
      { lx: x + 102, ly: y + 94, c: '#facc15' },
    ];
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    for (const l of loungers) {
      ctx.fillStyle = '#f8fafc';
      rr(ctx, l.lx, l.ly, 16, 22, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = l.c;
      rr(ctx, l.lx + 2, l.ly + 2, 12, 15, 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(l.lx + 3, l.ly + 3, 10, 4);
    }
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Building Facade Renderers (140×140 tile space)
// ---------------------------------------------------------------------------

function drawBahnwaerterThielFacade(ctx, x, y) {
  const cx = x + 70;

  // Drop shadow
  ctx.fillStyle = 'rgba(9, 13, 22, 0.30)';
  rr(ctx, x + 16, y + 48, 114, 62, 7);
  ctx.fill();

  // Lower left teal container
  drawCorrugatedContainer(ctx, x + 12, y + 72, 56, 36, '#0d9488', '#0f766e', '#5eead4');
  // Small glowing container door & kiosk window
  ctx.fillStyle = '#fef08a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  rr(ctx, x + 22, y + 81, 24, 15, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f472b6';
  ctx.fillRect(x + 20, y + 96, 28, 4);
  ctx.strokeRect(x + 20, y + 96, 28, 4);

  // Lower right mustard container
  drawCorrugatedContainer(ctx, x + 70, y + 72, 58, 36, '#eab308', '#ca8a04', '#fef08a');
  // Dark doorway opening
  ctx.fillStyle = '#1e293b';
  rr(ctx, x + 84, y + 80, 18, 28, 2);
  ctx.fill();
  ctx.stroke();
  // Round teal porthole sticker
  ctx.fillStyle = '#2dd4bf';
  ctx.beginPath();
  ctx.arc(x + 114, y + 88, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Stacked upper magenta container
  drawCorrugatedContainer(ctx, x + 18, y + 44, 54, 30, '#db2777', '#be185d', '#f9a8d4');
  // Abstract street-art color patch (zero words)
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(x + 36, y + 59, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(x + 48, y + 66);
  ctx.lineTo(x + 56, y + 51);
  ctx.lineTo(x + 64, y + 66);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Steel support struts under U-Bahn wagon right overhang
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + 80, y + 48);
  ctx.lineTo(x + 80, y + 73);
  ctx.moveTo(x + 116, y + 48);
  ctx.lineTo(x + 116, y + 73);
  ctx.stroke();

  // Iconic Munich silver-blue U-Bahn wagon perched on top!
  const wx = x + 36;
  const wy = y + 12;
  const ww = 92;
  const wh = 34;

  // Wagon underbody shadow strip
  ctx.fillStyle = '#334155';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  rr(ctx, wx + 2, wy + wh - 5, ww - 4, 7, 2);
  ctx.fill();
  ctx.stroke();

  // Silver-blue wagon body
  ctx.fillStyle = '#e2e8f0';
  rr(ctx, wx, wy, ww, wh - 2, 7);
  ctx.fill();
  ctx.stroke();

  // Iconic Munich U-Bahn royal blue lower stripe
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(wx + 2, wy + 20, ww - 4, 10);
  ctx.strokeRect(wx + 2, wy + 20, ww - 4, 10);

  // Narrow white trim line
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(wx + 2, wy + 18, ww - 4, 2.5);

  // Glowing golden U-Bahn windows
  for (let i = 0; i < 4; i++) {
    const gwx = wx + 8 + i * 19;
    ctx.fillStyle = i === 1 ? '#bae6fd' : '#fde047';
    rr(ctx, gwx, wy + 6, 13, 10, 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  // Front windshield
  ctx.fillStyle = '#38bdf8';
  rr(ctx, wx + 82, wy + 6, 7, 11, 2);
  ctx.fill();
  ctx.stroke();

  // Tiny headlight dot
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(wx + 86.5, wy + 24, 2.4, 0, Math.PI * 2);
  ctx.fill();

  // Roof vent blocks
  ctx.fillStyle = '#94a3b8';
  rr(ctx, wx + 18, wy - 4, 18, 5, 2);
  ctx.fill();
  ctx.stroke();
  rr(ctx, wx + 56, wy - 4, 18, 5, 2);
  ctx.fill();
  ctx.stroke();

  // Strung warm fairy lights draped across courtyard
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + 12, y + 72);
  ctx.quadraticCurveTo(cx, y + 86, x + 128, y + 70);
  ctx.stroke();

  const bulbColors = ['#fde047', '#fb923c', '#f472b6', '#fef08a', '#38bdf8'];
  for (let i = 0; i < 7; i++) {
    const t = (i + 0.5) / 7;
    const bx = (1 - t) * (1 - t) * (x + 12) + 2 * (1 - t) * t * cx + t * t * (x + 128);
    const by = (1 - t) * (1 - t) * (y + 72) + 2 * (1 - t) * t * (y + 86) + t * t * (y + 70);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
    ctx.beginPath();
    ctx.arc(bx, by + 2, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = bulbColors[i % bulbColors.length];
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(bx, by + 2, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawSonebiteFacade(ctx, x, y) {
  const cx = x + 70;

  // Drop shadow
  ctx.fillStyle = 'rgba(9, 13, 22, 0.28)';
  rr(ctx, x + 20, y + 36, 108, 72, 8);
  ctx.fill();

  // Main modern studio shell
  ctx.fillStyle = '#1e1b4b';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  rr(ctx, x + 14, y + 30, 112, 74, 7);
  ctx.fill();
  ctx.stroke();

  // Violet/cyan fascia sign band (pure color geometry, zero words)
  const fasciaGrad = ctx.createLinearGradient(x + 14, y + 26, x + 126, y + 26);
  fasciaGrad.addColorStop(0, '#7c3aed');
  fasciaGrad.addColorStop(0.55, '#a855f7');
  fasciaGrad.addColorStop(1, '#38bdf8');
  ctx.fillStyle = fasciaGrad;
  rr(ctx, x + 10, y + 22, 120, 18, 5);
  ctx.fill();
  ctx.stroke();

  // Wide glass-front studio window revealing warm oak parquet & wall mirrors
  const gx = x + 22;
  const gy = y + 46;
  const gw = 96;
  const gh = 52;
  ctx.save();
  rr(ctx, gx, gy, gw, gh, 4);
  ctx.clip();

  // Studio back wall + mirrors
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(gx, gy, gw, 32);

  // Tall wall mirrors with cool sheen
  for (let i = 0; i < 4; i++) {
    const mx = gx + 6 + i * 22;
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(mx, gy + 4, 17, 27);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(mx, gy + 4, 17, 27);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.moveTo(mx + 2, gy + 5);
    ctx.lineTo(mx + 8, gy + 5);
    ctx.lineTo(mx + 2, gy + 24);
    ctx.closePath();
    ctx.fill();
  }

  // Ballet barre across mirrors
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(gx + 3, gy + 24);
  ctx.lineTo(gx + gw - 3, gy + 24);
  ctx.stroke();

  // Warm oak parquet floor visible through glass
  ctx.fillStyle = '#d97706';
  ctx.fillRect(gx, gy + 32, gw, 20);
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 1.1;
  for (let py = gy + 37; py < gy + 52; py += 5) {
    ctx.beginPath();
    ctx.moveTo(gx, py);
    ctx.lineTo(gx + gw, py);
    ctx.stroke();
  }
  for (let px = gx + 12; px < gx + gw; px += 14) {
    ctx.beginPath();
    ctx.moveTo(px, gy + 32);
    ctx.lineTo(px - 6, gy + 52);
    ctx.stroke();
  }

  // Subtle violet & cyan spotlight cones inside studio
  ctx.fillStyle = 'rgba(167, 139, 250, 0.22)';
  ctx.beginPath();
  ctx.moveTo(gx + 26, gy);
  ctx.lineTo(gx + 8, gy + gh);
  ctx.lineTo(gx + 46, gy + gh);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
  ctx.beginPath();
  ctx.moveTo(gx + 72, gy);
  ctx.lineTo(gx + 52, gy + gh);
  ctx.lineTo(gx + 92, gy + gh);
  ctx.closePath();
  ctx.fill();

  // Glass diagonal reflection
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.moveTo(gx + 8, gy);
  ctx.lineTo(gx + 26, gy);
  ctx.lineTo(gx + 6, gy + gh);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Crisp mullions & frame
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  rr(ctx, gx, gy, gw, gh, 4);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 12, gy);
  ctx.lineTo(cx - 12, gy + gh);
  ctx.moveTo(cx + 12, gy);
  ctx.lineTo(cx + 12, gy + gh);
  ctx.stroke();

  // Subtle cyan entry door handle bars
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(cx - 3, gy + 28);
  ctx.lineTo(cx - 3, gy + 42);
  ctx.moveTo(cx + 3, gy + 28);
  ctx.lineTo(cx + 3, gy + 42);
  ctx.stroke();

  // Geometric handstand silhouette rooftop emblem (pure icon, zero text)
  const ex = cx;
  const ey = y + 17;
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(ex, ey, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(ex, ey, 15.6, 0, Math.PI * 2);
  ctx.stroke();

  // Stylized geometric handstand figure (hands on bottom, legs split upward)
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  // Arms to ground
  ctx.moveTo(ex - 4, ey + 9);
  ctx.lineTo(ex - 1, ey + 2);
  ctx.moveTo(ex + 4, ey + 9);
  ctx.lineTo(ex + 1, ey + 2);
  // Torso straight up
  ctx.moveTo(ex, ey + 2);
  ctx.lineTo(ex, ey - 3);
  // Legs in slight V
  ctx.moveTo(ex, ey - 3);
  ctx.lineTo(ex - 5, ey - 9.5);
  ctx.moveTo(ex, ey - 3);
  ctx.lineTo(ex + 5, ey - 9.5);
  ctx.stroke();
  // Head circle
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(ex, ey + 5.2, 2.3, 0, Math.PI * 2);
  ctx.fill();
}

function drawThermeErdingFacade(ctx, x, y) {
  const cx = x + 70;

  // Drop shadow
  ctx.fillStyle = 'rgba(9, 13, 22, 0.24)';
  ctx.beginPath();
  ctx.ellipse(cx + 3, y + 84, 52, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Spiraling coral/yellow waterslide tube on the right side
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Support pillar
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x + 118, y + 36);
  ctx.lineTo(x + 118, y + 96);
  ctx.stroke();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // Slide tube outline
  ctx.strokeStyle = INK;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(x + 106, y + 34);
  ctx.bezierCurveTo(x + 134, y + 36, x + 134, y + 58, x + 108, y + 62);
  ctx.bezierCurveTo(x + 92, y + 65, x + 128, y + 80, x + 116, y + 92);
  ctx.stroke();

  // Coral outer tube
  ctx.strokeStyle = '#f43f5e';
  ctx.lineWidth = 9.5;
  ctx.stroke();

  // Sunny yellow speed stripe inside tube
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 3.2;
  ctx.setLineDash([7, 6]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Base cream & turquoise thermal pavilion wall
  ctx.fillStyle = '#f0fdfa';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  rr(ctx, x + 18, y + 62, 104, 26, 5);
  ctx.fill();
  ctx.stroke();

  // Iconic ribbed turquoise glass cupola dome
  const domeGrad = ctx.createRadialGradient(cx - 14, y + 34, 6, cx, y + 64, 58);
  domeGrad.addColorStop(0, '#ccfbf1');
  domeGrad.addColorStop(0.42, '#2dd4bf');
  domeGrad.addColorStop(0.85, '#0284c7');
  domeGrad.addColorStop(1, '#0369a1');
  ctx.fillStyle = domeGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.7;
  ctx.beginPath();
  ctx.arc(cx, y + 66, 50, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glass dome vertical & horizontal ribs
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, y + 66, 48.5, Math.PI, 0);
  ctx.closePath();
  ctx.clip();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 2.2;
  for (const rx of [-32, -16, 0, 16, 32]) {
    ctx.beginPath();
    ctx.ellipse(cx, y + 66, Math.abs(rx) || 1, 50, 0, Math.PI, 0);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(9, 13, 22, 0.35)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - 50, y + 48);
  ctx.lineTo(cx + 50, y + 48);
  ctx.moveTo(cx - 50, y + 32);
  ctx.lineTo(cx + 50, y + 32);
  ctx.stroke();

  // Sun glint crescent
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.ellipse(cx - 20, y + 37, 13, 6, -0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Cupola finial peak
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, y + 16, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glass entrance arch below dome
  ctx.fillStyle = '#0ea5e9';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.moveTo(cx - 14, y + 88);
  ctx.lineTo(cx - 14, y + 73);
  ctx.arc(cx, y + 73, 14, Math.PI, 0);
  ctx.lineTo(cx + 14, y + 88);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(cx - 1.5, y + 73, 3, 14);

  // Flanking tropical palms
  drawMiniPalm(ctx, x + 22, y + 90, 0.85, -0.35);
  drawMiniPalm(ctx, x + 120, y + 94, 0.72, 0.45);
}

export function drawExpansionBuildingFacade(ctx, building, x, y) {
  const id = getBuildingId(building);
  ctx.save();
  if (id === 'bahnwaerter_thiel') {
    drawBahnwaerterThielFacade(ctx, x, y);
  } else if (id === 'sonebite') {
    drawSonebiteFacade(ctx, x, y);
  } else if (id === 'therme_erding') {
    drawThermeErdingFacade(ctx, x, y);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Choice Builders
// ---------------------------------------------------------------------------

export function buildExpansionBuildingChoices(building, player, priceScale = 1) {
  const id = getBuildingId(building);
  const scale = Number.isFinite(priceScale) && priceScale > 0 ? priceScale : 1;
  const hotMoney = Number(player?.hotMoney) || 0;
  const cleanMoney = Number(player?.cleanMoney) || 0;
  const totalMoney = cleanMoney + hotMoney;
  const hotMultiplier =
    Number.isFinite(player?.hotMultiplier) && player.hotMultiplier > 0
      ? player.hotMultiplier
      : 1;

  if (id === 'bahnwaerter_thiel') {
    const pokePrice = Math.round(120 * scale);
    const superPrice = Math.round(280 * scale);
    const matePrice = Math.round(85 * scale);
    const vinylGift = EXPANSION_GIFTS[0];
    const vinylPrice = Math.round(vinylGift.price * scale);
    const useHotVinyl = hotMoney >= vinylPrice;
    const graffitiPrice = Math.round(60 * scale);
    const waggonPrice = Math.round(120 * scale);

    const handpanPrice = Math.round(1480 * scale);
    const useHotHandpan = hotMoney >= handpanPrice;
    const harmonicaPrice = Math.round(280 * scale);
    const useHotHarmonica = hotMoney >= harmonicaPrice;

    // Clean kiosk inventory: balls, mate, vinyl, Mundharmonika & Handpan.
    const kioskChoices = [
      {
        id: 'pokeshop_pokeball',
        title: '🔴 Pokéball-Vorrat',
        desc: 'Sauber verpackter Standard-Ball aus dem Container-Kiosk.',
        tag: `${pokePrice} €`,
        badges: [{ text: `-${pokePrice} €`, tone: 'amber' }],
        disabled: totalMoney < pokePrice,
      },
      {
        id: 'pokeshop_superball',
        title: '🔵 Superball-Upgrade',
        desc: 'Deutlich höhere Fangchance für seltene Straßen-Pokémon!',
        tag: `${superPrice} €`,
        badges: [{ text: `-${superPrice} €`, tone: 'ocean' }],
        disabled: totalMoney < superPrice,
      },
      {
        id: 'thiel_buy_mate',
        title: '🧉 Kalte Club-Mate',
        desc: 'Der Münchner Festival-Wachmacher für lange Nächte!',
        tag: `${matePrice} € 💚`,
        badges: [
          { text: `-${matePrice} € 💚`, tone: 'amber' },
          { text: '+25 HP & +4 Schritte', tone: 'emerald' },
        ],
        disabled: totalMoney < matePrice,
      },
      {
        id: 'buy_mundharmonika',
        title: '🎶 Mundharmonika',
        desc: useHotHarmonica
          ? `Bezahlt mit Heißem Geld zündet der ${hotMultiplier}×-Turbo in der Almbachstraße 14!`
          : 'Blues-Harp im Messinggehäuse für spontane Ständchen!',
        tag: `${harmonicaPrice} €`,
        badges: useHotHarmonica
          ? [
              { text: `🔥 -${harmonicaPrice} €`, tone: 'amber' },
              { text: `❤️ ~${Math.round(245 * hotMultiplier)}`, tone: 'emerald' },
            ]
          : [
              { text: `-${harmonicaPrice} €`, tone: 'amber' },
              { text: '❤️ +245', tone: 'emerald' },
            ],
        disabled: totalMoney < harmonicaPrice,
      },
      {
        id: 'buy_indie_vinyl',
        title: `${vinylGift.emoji} ${vinylGift.name}`,
        desc: useHotVinyl
          ? `Bezahlt mit Heißem Geld zündet der ${hotMultiplier}×-Turbo in der Almbachstraße 14!`
          : vinylGift.storyNoteProllo,
        tag: `${vinylPrice} €`,
        badges: useHotVinyl
          ? [
              { text: `🔥 -${vinylPrice} €`, tone: 'amber' },
              { text: `❤️ ~${Math.round(vinylGift.baseLovePoints * hotMultiplier)}`, tone: 'emerald' },
            ]
          : [
              { text: `-${vinylPrice} €`, tone: 'amber' },
              { text: `❤️ +${vinylGift.baseLovePoints}`, tone: 'emerald' },
            ],
        disabled: totalMoney < vinylPrice,
      },
      {
        id: 'buy_handpan',
        title: '🛸 Handpan',
        desc: useHotHandpan
          ? `Bezahlt mit Heißem Geld zündet der ${hotMultiplier}×-Turbo in der Almbachstraße 14!`
          : 'Handgehämmerte Stahlklang-Schale mit schwebenden Obertönen!',
        tag: `${handpanPrice} €`,
        badges: useHotHandpan
          ? [
              { text: `🔥 -${handpanPrice} €`, tone: 'amber' },
              { text: `❤️ ~${Math.round(1320 * hotMultiplier)}`, tone: 'emerald' },
            ]
          : [
              { text: `-${handpanPrice} €`, tone: 'amber' },
              { text: '❤️ +1320', tone: 'emerald' },
            ],
        disabled: totalMoney < handpanPrice,
      },
    ];

    return [
      {
        id: 'thiel_pfandbons',
        activityId: 'thiel_pfandbons',
        title: '♻️ Pfandbons & Flaschen sammeln',
        desc: 'Streife übers Festival-Gelände, schnapp Flaschen, Dosen & goldene Pfandbons!',
        tag: '🎮 MINI-SPIEL',
        badges: [
          { text: '+160–340 € 💚', tone: 'emerald' },
          { text: '♻️ Mini-Spiel', tone: 'ocean' },
        ],
        customChallenge: { type: 'pfandbon_hunt' },
      },
      {
        id: 'submenu_thiel_shop',
        title: '🛍️ Container-Kiosk & Vintage-Shop',
        desc: 'Pokébälle, eiskalte Mate, Mundharmonika, Handpan & Bahnwärter-Vinyl ohne Risiko!',
        tag: 'KIOSK ▸',
        badges: [
          { text: '🛸 Handpan & Vinyl', tone: 'ocean' },
          { text: '🧉 Mate-Boost', tone: 'emerald' },
        ],
        submenuTitle: '🛍️ Bahnwärter Thiel – Container-Kiosk',
        submenuChoices: kioskChoices,
      },
      {
        id: 'thiel_graffiti',
        activityId: 'thiel_graffiti',
        title: '🎨 Container-Kunstwerk',
        desc: 'Sprühe in 3 Schablonen-Schichten ein knalliges Pop-Art-Mural auf den Frachtcontainer!',
        tag: `-${graffitiPrice} € · 🎮 SPRAY`,
        badges: [
          { text: `-${graffitiPrice} €`, tone: 'amber' },
          { text: '+6 ✨ Charme & +110 ❤️', tone: 'emerald' },
        ],
        cutsceneOneLiner: '„Dose kräftig schütteln – heute bekommt der Stahlcontainer ein echtes Pop-Art-Meisterwerk!“',
        customChallenge: { type: 'container_kunstwerk' },
        disabled: totalMoney < graffitiPrice,
      },
      {
        id: 'thiel_waggon_date',
        activityId: 'thiel_waggon_date',
        title: '🚇 U-Bahn-Waggon-Nachtdate',
        desc: 'Unter Lichterketten im schwebenden Waggon anstoßen — mit Chance auf Schepperlinge!',
        tag: `-${waggonPrice} € 💚`,
        badges: [
          { text: `-${waggonPrice} € 💚`, tone: 'amber' },
          { text: '+240 ❤️ & Schepperlinge-Chance', tone: 'emerald' },
        ],
        disabled: totalMoney < waggonPrice,
      },
    ];
  }

  if (id === 'sonebite') {
    const hsPrice = Math.round(110 * scale);
    const choreoPrice = Math.round(120 * scale);
    const tantraPrice = Math.round(890 * scale);
    const useHotTantra = hotMoney >= tantraPrice;

    return [
      {
        id: 'sonebite_handstand',
        activityId: 'sonebite_handstand',
        title: '🤸 Handstand-Kurs',
        desc: 'Halte das Gleichgewicht gegen die Lüftungsböen!',
        tag: `-${hsPrice} € 💚 · 🎮 BALANCE`,
        badges: [
          { text: `-${hsPrice} € 💚`, tone: 'amber' },
          { text: '+4 💪 Kraft & +6 ✨ Charme', tone: 'emerald' },
        ],
        customChallenge: { type: 'handstand_class' },
        disabled: totalMoney < hsPrice,
      },
      {
        id: 'sonebite_choreo',
        activityId: 'sonebite_choreo',
        title: '💃 Choreografie üben',
        desc: 'Synchroner Partner-Flow im Takt vor der großen Spiegelwand mit Coach Alina!',
        tag: `-${choreoPrice} € 💚 · 🎮 RHYTHMUS`,
        badges: [
          { text: `-${choreoPrice} € 💚`, tone: 'amber' },
          { text: '+6 ✨ Charme · +6 💪 Kraft · +195 ❤️', tone: 'emerald' },
        ],
        cutsceneOneLiner: '„Musik ab aufs Eichenparkett – jede Drehung vor dem Studio-Spiegel im perfekten Beat!“',
        customChallenge: { type: 'sonebite_choreo' },
        disabled: totalMoney < choreoPrice,
      },
      {
        id: 'buy_tantra_gutschein',
        title: '🧘 Tantra-Kurs Gutschein',
        desc: useHotTantra
          ? `Bezahlt mit Heißem Geld zündet der ${hotMultiplier}×-Turbo in der Almbachstraße 14!`
          : 'Exklusiver Abend-Workshop zu zweit für tiefe Nähe & Gänsehaut!',
        tag: `${tantraPrice} €`,
        badges: useHotTantra
          ? [
              { text: `🔥 -${tantraPrice} €`, tone: 'amber' },
              { text: `❤️ ~${Math.round(790 * hotMultiplier)}`, tone: 'emerald' },
            ]
          : [
              { text: `-${tantraPrice} €`, tone: 'amber' },
              { text: '❤️ +790', tone: 'emerald' },
            ],
        disabled: totalMoney < tantraPrice,
      },
    ];
  }

  if (id === 'therme_erding') {
    const oasisPrice = Math.round(140 * scale);

    return [
      {
        id: 'therme_spanner_defense',
        activityId: 'therme_spanner_defense',
        title: '👀 Spanner in der Palmenlagune abwehren',
        desc: 'Vertreibe neugierige Spanner per Wasserstrahl – schone die entspannten Gäste!',
        tag: '🎮 MINI-SPIEL',
        badges: [
          { text: '+180 € 💚 · +6 ✨ Charme · +4 💪 Kraft · +210 ❤️', tone: 'emerald' },
        ],
        customChallenge: { type: 'therme_spanner' },
      },
      {
        id: 'therme_vital_oase',
        title: '♨️ Vital-Oase & Aufguss-Sauna',
        desc: 'Maximale Erholung unter der Glaskuppel – auch dein komplettes Team tankt voll!',
        tag: `-${oasisPrice} € 💚`,
        badges: [
          { text: `-${oasisPrice} € 💚`, tone: 'amber' },
          { text: '100 % 🩺 HP + komplettes Gang- & Pokémon-Team geheilt!', tone: 'emerald' },
        ],
        disabled: totalMoney < oasisPrice,
      },
    ];
  }

  return [];
}

// ---------------------------------------------------------------------------
// Compressed Algarve Coast Scenery Extras (world pixel coords = tile * 140)
// Road at y=19; shoreline y≈20.8..21.3; open sea y=21.3..23.8
// ---------------------------------------------------------------------------

function drawFarolLighthouse(ctx, px, py, t) {
  ctx.save();
  ctx.translate(px, py);

  // Rocky headland base
  ctx.fillStyle = '#d97706';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(0, 22, 46, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.ellipse(-6, 17, 32, 12, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Warm rotating light beam
  const beamAngle = Math.sin(t * 0.9) * 0.65 + 0.35;
  ctx.save();
  ctx.translate(0, -68);
  ctx.rotate(beamAngle);
  const beamGrad = ctx.createRadialGradient(0, 0, 4, 80, 0, 120);
  beamGrad.addColorStop(0, 'rgba(254, 240, 138, 0.52)');
  beamGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.lineTo(135, -34);
  ctx.lineTo(135, 34);
  ctx.lineTo(0, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Tapered striped tower body
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-20, 16);
  ctx.lineTo(-12, -56);
  ctx.lineTo(12, -56);
  ctx.lineTo(20, 16);
  ctx.closePath();
  ctx.clip();

  const stripes = [
    { y0: -56, h: 18, c: '#ef4444' },
    { y0: -38, h: 18, c: '#f8fafc' },
    { y0: -20, h: 18, c: '#ef4444' },
    { y0: -2, h: 20, c: '#f8fafc' },
  ];
  for (const s of stripes) {
    ctx.fillStyle = s.c;
    ctx.fillRect(-24, s.y0, 48, s.h);
  }
  ctx.restore();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-20, 16);
  ctx.lineTo(-12, -56);
  ctx.lineTo(12, -56);
  ctx.lineTo(20, 16);
  ctx.closePath();
  ctx.stroke();

  // Small door & slit window
  ctx.fillStyle = '#0f172a';
  rr(ctx, -6, 1, 12, 15, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fde047';
  ctx.fillRect(-3, -29, 6, 8);
  ctx.strokeRect(-3, -29, 6, 8);

  // Gallery balcony ring
  ctx.fillStyle = '#1e293b';
  rr(ctx, -17, -60, 34, 7, 2);
  ctx.fill();
  ctx.stroke();

  // Glowing lantern room
  ctx.fillStyle = '#fef08a';
  rr(ctx, -10, -76, 20, 16, 2);
  ctx.fill();
  ctx.stroke();

  // Red cupola cap
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(0, -76, 11.5, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tip finial
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(0, -89, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawChiringuitoBar(ctx, px, py) {
  ctx.save();
  ctx.translate(px, py);

  // Deck shadow & planks
  ctx.fillStyle = 'rgba(9, 13, 22, 0.25)';
  rr(ctx, -50, -6, 108, 48, 8);
  ctx.fill();

  ctx.fillStyle = '#d97706';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  rr(ctx, -54, -10, 108, 46, 6);
  ctx.fill();
  ctx.stroke();

  // Wooden counter wall
  ctx.fillStyle = '#b45309';
  rr(ctx, -40, 2, 80, 24, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fde68a';
  rr(ctx, -44, -2, 88, 8, 3);
  ctx.fill();
  ctx.stroke();

  // Striped coastal awning roof
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-52, -2);
  ctx.lineTo(-40, -32);
  ctx.lineTo(40, -32);
  ctx.lineTo(52, -2);
  ctx.closePath();
  ctx.clip();
  for (let i = -4; i <= 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#0ea5e9' : '#fffbeb';
    ctx.fillRect(i * 12 - 6, -34, 12, 34);
  }
  ctx.restore();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-52, -2);
  ctx.lineTo(-40, -32);
  ctx.lineTo(40, -32);
  ctx.lineTo(52, -2);
  ctx.closePath();
  ctx.stroke();

  // Roof crest finial
  ctx.fillStyle = '#fbbf24';
  rr(ctx, -38, -36, 76, 6, 3);
  ctx.fill();
  ctx.stroke();

  // Bar stools along the front
  for (const sx of [-28, -10, 10, 28]) {
    ctx.fillStyle = '#f43f5e';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(sx, 29, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Tiny tropical drink glasses on bar
  for (const [gx, gc] of [[-18, '#fb7185'], [14, '#2dd4bf']]) {
    ctx.fillStyle = gc;
    ctx.fillRect(gx - 2.5, -8, 5, 6);
    ctx.strokeRect(gx - 2.5, -8, 5, 6);
  }

  ctx.restore();
}

function drawBeachVolleyballCourt(ctx, px, py) {
  ctx.save();
  ctx.translate(px, py);

  // Darker groomed sand court pad
  ctx.fillStyle = '#fcd34d';
  ctx.strokeStyle = '#fffbeb';
  ctx.lineWidth = 3.2;
  rr(ctx, -56, -24, 112, 48, 4);
  ctx.fill();
  ctx.stroke();

  // Outer crisp ink shadow frame
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  rr(ctx, -58, -26, 116, 52, 5);
  ctx.stroke();

  // Net posts & center mesh line
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -28);
  ctx.lineTo(0, 28);
  ctx.stroke();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(0, 26);
  ctx.stroke();
  ctx.setLineDash([]);

  for (const pyOff of [-28, 28]) {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, pyOff, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tiny Pop-Art volleyball resting on sand
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(24, -6, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(24, -6, 4.2, -0.5, 1.5);
  ctx.stroke();

  ctx.restore();
}

function drawBeachUmbrellaSet(ctx, px, py, colorA, colorB, angle, hasSurfboard, idx) {
  ctx.save();
  ctx.translate(px, py);

  // Rolled towel beside umbrella
  ctx.save();
  ctx.translate(15, 6);
  ctx.rotate(angle * 0.5 + 0.15);
  ctx.fillStyle = colorB;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  rr(ctx, -12, -6, 24, 12, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fffbeb';
  ctx.fillRect(-10, -2.5, 20, 5);
  ctx.restore();

  // Optional colorful surfboard resting in sand
  if (hasSurfboard) {
    ctx.save();
    ctx.translate(-17, 7);
    ctx.rotate(idx % 2 === 0 ? -0.45 : 0.35);
    ctx.fillStyle = idx % 2 === 0 ? '#38bdf8' : '#fb7185';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(12, 0);
    ctx.stroke();
    ctx.restore();
  }

  // Umbrella cast shadow
  ctx.fillStyle = 'rgba(9, 13, 22, 0.22)';
  ctx.beginPath();
  ctx.ellipse(5, 5, 16, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Striped octagon beach umbrella
  const slices = 8;
  const r = 16;
  ctx.save();
  ctx.rotate(angle);
  for (let i = 0; i < slices; i++) {
    const a0 = (i / slices) * Math.PI * 2;
    const a1 = ((i + 1) / slices) * Math.PI * 2;
    ctx.fillStyle = i % 2 === 0 ? colorA : '#fffbeb';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, a0, a1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(0, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function drawWoodenOceanPier(ctx, px, py) {
  ctx.save();
  ctx.translate(px, py);

  const w = 54;
  const h = 132;

  // Water shadow beneath pier
  ctx.fillStyle = 'rgba(9, 13, 22, 0.28)';
  rr(ctx, -w / 2 + 5, 4, w, h, 5);
  ctx.fill();

  // Pilings sticking into water
  ctx.fillStyle = '#78350f';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  for (const sy of [16, 48, 82, 118]) {
    for (const sx of [-w / 2 - 2, w / 2 - 6]) {
      rr(ctx, sx, sy, 8, 12, 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Planked timber deck
  ctx.fillStyle = '#b45309';
  ctx.lineWidth = 2.4;
  rr(ctx, -w / 2, 0, w, h, 4);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1.5;
  for (let y = 10; y < h; y += 10) {
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 2, y);
    ctx.lineTo(w / 2 - 2, y);
    ctx.stroke();
  }

  // Side rope railing
  ctx.strokeStyle = '#fef3c7';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 4, 4);
  ctx.lineTo(-w / 2 + 4, h - 6);
  ctx.moveTo(w / 2 - 4, 4);
  ctx.lineTo(w / 2 - 4, h - 6);
  ctx.stroke();

  // End platform bollards
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  for (const bx of [-w / 2 + 9, w / 2 - 9]) {
    ctx.beginPath();
    ctx.arc(bx, h - 10, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawAlgarveSeaStack(ctx, px, py, scale, t, phase) {
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(scale, scale);

  // Pulsing white surf foam ring
  const pulse = 1 + Math.sin(t * 2.1 + phase) * 0.06;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.ellipse(0, 14, 44 * pulse, 15 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Sculpted terracotta cliff arch (Ponta da Piedade)
  const rockGrad = ctx.createLinearGradient(-34, -40, 34, 18);
  rockGrad.addColorStop(0, '#fb923c');
  rockGrad.addColorStop(0.55, '#c2410c');
  rockGrad.addColorStop(1, '#7c2d12');
  ctx.fillStyle = rockGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-36, 14);
  ctx.lineTo(-30, -24);
  ctx.quadraticCurveTo(-18, -42, 0, -38);
  ctx.quadraticCurveTo(22, -40, 32, -16);
  ctx.lineTo(36, 14);
  ctx.lineTo(14, 14);
  ctx.arc(0, 14, 14, 0, Math.PI, true);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Stratified sandstone bands
  ctx.strokeStyle = 'rgba(254, 215, 170, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-26, -12);
  ctx.quadraticCurveTo(-4, -18, 26, -10);
  ctx.moveTo(-28, -2);
  ctx.quadraticCurveTo(-10, -7, -14, 0);
  ctx.moveTo(14, -2);
  ctx.quadraticCurveTo(24, -4, 30, 0);
  ctx.stroke();

  // Green coastal scrub cap on top
  ctx.fillStyle = '#4d7c0f';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(-6, -34, 14, 6.5, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawSailboat(ctx, px, py, hullColor, sailColor, t, phase, scale = 1) {
  const bob = Math.sin(t * 1.7 + phase) * 3.5;
  ctx.save();
  ctx.translate(px, py + bob);
  ctx.scale(scale, scale);

  // Subtle trailing wake
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-30, 12);
  ctx.quadraticCurveTo(-44, 16, -54, 10);
  ctx.moveTo(-24, 17);
  ctx.quadraticCurveTo(-38, 21, -48, 18);
  ctx.stroke();

  // Hull
  ctx.fillStyle = hullColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-26, 2);
  ctx.lineTo(28, 2);
  ctx.lineTo(18, 15);
  ctx.lineTo(-20, 15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hull accent stripe
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-19, 6, 39, 3);

  // Mast
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(0, -42);
  ctx.stroke();

  // Main billowing sail
  ctx.fillStyle = sailColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(1, -40);
  ctx.quadraticCurveTo(22, -22, 19, -4);
  ctx.lineTo(1, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Jib sail
  ctx.fillStyle = '#fffbeb';
  ctx.beginPath();
  ctx.moveTo(-2, -33);
  ctx.quadraticCurveTo(-18, -18, -18, -2);
  ctx.lineTo(-2, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tiny masthead pennant
  ctx.fillStyle = '#f43f5e';
  ctx.beginPath();
  ctx.moveTo(0, -42);
  ctx.lineTo(10, -39);
  ctx.lineTo(0, -36);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawWoodenDinghy(ctx, px, py, t) {
  const bob = Math.sin(t * 2.3 + 1.2) * 2;
  ctx.save();
  ctx.translate(px, py + bob);
  ctx.rotate(Math.sin(t * 1.4) * 0.04);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 22, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#b45309';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 17, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#78350f';
  ctx.fillRect(-10, -3, 20, 6);
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-1, -6);
  ctx.lineTo(-1, 6);
  ctx.stroke();

  ctx.restore();
}

export function drawCompressedAlgarveCoastExtras(ctx) {
  const t = typeof performance !== 'undefined' ? performance.now() * 0.001 : 0;
  ctx.save();

  // Palm clusters along upper coastal boulevard y = 18.3..18.6
  // Avoiding buildings at (7, 18), (29, 18), chiringuito at (15.2, 18.42), and bridges at x=5 & x=25
  const palmSpots = [
    [9.1, 18.45, 0.92, -0.35],
    [10.2, 18.52, 0.78, 0.4],
    [13.4, 18.42, 0.88, -0.25],
    [17.1, 18.48, 0.95, 0.3],
    [19.2, 18.4, 0.84, -0.4],
    [21.4, 18.5, 0.9, 0.35],
    [22.8, 18.42, 0.76, -0.2],
    [27.2, 18.44, 0.92, 0.28],
    [31.0, 18.56, 0.82, -0.3],
  ];
  for (const [tx, ty, sc, ln] of palmSpots) {
    drawMiniPalm(ctx, tx * TILE, ty * TILE, sc, ln);
  }

  // Wooden Chiringuito Tiki-Bar (15.2, 18.42)
  drawChiringuitoBar(ctx, 15.2 * TILE, 18.42 * TILE);

  // Beach Volleyball Court (9.4, 20.42)
  drawBeachVolleyballCourt(ctx, 9.4 * TILE, 20.42 * TILE);

  // 12 colorful striped beach umbrellas, rolled towels & surfboards along y = 20.55..20.92
  // Skipping doorways of (12,20), (18,20), (23,20), (27,20)
  const umbrellas = [
    [6.6, 20.66, '#f43f5e', '#facc15', 0.2, true],
    [7.8, 20.78, '#0ea5e9', '#38bdf8', -0.4, false],
    [10.7, 20.62, '#10b981', '#fb7185', 0.6, true],
    [13.6, 20.72, '#f97316', '#2dd4bf', -0.2, false],
    [14.6, 20.84, '#a855f7', '#fde047', 0.5, true],
    [16.5, 20.68, '#ec4899', '#38bdf8', -0.5, false],
    [19.6, 20.75, '#eab308', '#ef4444', 0.3, true],
    [20.8, 20.88, '#14b8a6', '#f97316', -0.3, false],
    [21.7, 20.60, '#ef4444', '#a855f7', 0.4, false],
    [24.6, 20.74, '#0284c7', '#fbbf24', -0.6, true],
    [25.7, 20.86, '#f43f5e', '#2dd4bf', 0.25, false],
    [29.3, 20.70, '#8b5cf6', '#4ade80', -0.25, true],
  ];
  umbrellas.forEach(([ux, uy, cA, cB, ang, surf], idx) => {
    drawBeachUmbrellaSet(ctx, ux * TILE, uy * TILE, cA, cB, ang, surf, idx);
  });

  // Wooden ocean pier stretching south into turquoise water (15.4, 21.18)
  drawWoodenOceanPier(ctx, 15.4 * TILE, 21.18 * TILE);

  // Small wooden coastal dinghy bobbing near the pier
  drawWoodenDinghy(ctx, 16.3 * TILE, 21.85 * TILE, t);

  // Striped Algarve Farol Lighthouse on eastern headland (31.4, 19.55)
  drawFarolLighthouse(ctx, 31.4 * TILE, 19.55 * TILE, t);

  // 4 sculpted Algarve terracotta sea-stack arches (Ponta da Piedade)
  const seaStacks = [
    [6.2, 22.35, 0.96, 0.2],
    [11.4, 22.58, 1.08, 1.8],
    [21.2, 22.42, 0.94, 3.1],
    [32.8, 22.25, 1.12, 4.4],
  ];
  for (const [sx, sy, sc, ph] of seaStacks) {
    drawAlgarveSeaStack(ctx, sx * TILE, sy * TILE, sc, t, ph);
  }

  // 3 Pop-Art sailboats / catamarans with billowing sails
  drawSailboat(ctx, 8.4 * TILE, 22.48 * TILE, '#ef4444', '#fef08a', t, 0.3, 1.0);
  drawSailboat(ctx, 19.2 * TILE, 22.72 * TILE, '#0284c7', '#f472b6', t, 2.0, 1.08);
  drawSailboat(ctx, 28.6 * TILE, 22.32 * TILE, '#0d9488', '#fb923c', t, 3.7, 0.96);

  ctx.restore();
}
