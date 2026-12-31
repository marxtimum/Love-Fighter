// Project Love Fighter v4.0 — Wave 4 Wimmelbild Expansion (8 New Pop-Art Crowd & „Wo ist Tobi / Anni / Soso?“ Scenes)
// + Caribbean Landscape & Vehicle Collision Damage Helpers for „Schmuggelfahrt“ (gta_topdown)

const INK = '#090d16';

function seededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// 8 Brand-New High-Detail Pop-Art Wimmelbild Variations (including „Wo ist Tobi / Anni / Soso?“)
export const WAVE4_WIMMEL_VARIATIONS = [
  {
    id: 'wimmel_v4_festival_soso',
    imageKey: 'wimmel_v4_festival_soso',
    poolGroup: 'festival',
    seed: 10401,
    palette: { sky1: '#312e81', sky2: '#ec4899', ground: '#15803d', tent: '#f59e0b', accent: '#f472b6' },
    title: '🎪 WIMMELBILD: Wo ist Soso auf dem Isle-of-Summer-Festival?',
    subtitle: '150 Raver, Konfetti, Bühne & Foodtrucks — Soso, Tobi und 4 Festival-Schätze sind verschwunden!',
    icon: '🎪',
    accent: '#ec4899',
    goalDesc:
      'Auf dem bunten <strong>Festival-Wimmelbild</strong> ist Soso mal wieder im Getümmel abgetaucht! Finde mit der Lupe <strong>Soso, Tobi, Anni</strong> und alle <strong>6 markierten Highlights</strong>!',
    objects: [
      { name: 'Soso mit Sonnenbrille', emoji: '🕶️', kind: 'soso', nx: 0.21, ny: 0.44, r: 0.064 },
      { name: 'Tobi im Tanktop', emoji: '🧢', kind: 'tobi', nx: 0.77, ny: 0.63, r: 0.064 },
      { name: 'Anni beim Tanzen', emoji: '💃', kind: 'anni', nx: 0.52, ny: 0.39, r: 0.064 },
      { name: 'Goldene Handpan', emoji: '🛸', kind: 'handpan', nx: 0.36, ny: 0.76, r: 0.064 },
      { name: 'Versteckter Pokéball', emoji: '🔴', kind: 'pokeball', nx: 0.86, ny: 0.37, r: 0.06 },
      { name: 'Eiskalte Club-Mate', emoji: '🧉', kind: 'mate', nx: 0.14, ny: 0.77, r: 0.062 },
    ],
  },
  {
    id: 'wimmel_v4_wiesn_waldo',
    imageKey: 'wimmel_v4_wiesn_waldo',
    poolGroup: 'festival',
    seed: 20402,
    palette: { sky1: '#0284c7', sky2: '#fde68a', ground: '#ca8a04', tent: '#0ea5e9', accent: '#f59e0b' },
    title: '🥨 WIMMELBILD: Wo sind Tobi & Anni auf der Wiesn?',
    subtitle: 'Bierbänke, Riesenrad, Schießbude & Blasmusik im großen Münchner Festzelt-Getümmel!',
    icon: '🥨',
    accent: '#f59e0b',
    goalDesc:
      'Echtes <strong>„Wo-ist-Tobi-&amp;-Anni“-Wimmelbild</strong> zwischen tausend Trachten-Gästen! Spüre alle <strong>6 gesuchten Personen &amp; Wiesn-Schätze</strong> mit der Lupe auf!',
    objects: [
      { name: 'Tobi mit Lebkuchenherz', emoji: '🥨', kind: 'tobi', nx: 0.68, ny: 0.48, r: 0.064 },
      { name: 'Anni am Rosenstand', emoji: '🌹', kind: 'anni', nx: 0.27, ny: 0.61, r: 0.064 },
      { name: 'Soso auf der Bierbank', emoji: '🍻', kind: 'soso', nx: 0.83, ny: 0.72, r: 0.064 },
      { name: 'Riesen-Breze', emoji: '🥨', kind: 'breze', nx: 0.44, ny: 0.78, r: 0.062 },
      { name: 'Rote Schießbuden-Rose', emoji: '🌹', kind: 'rose', nx: 0.16, ny: 0.41, r: 0.062 },
      { name: 'Blauer Superball', emoji: '🔵', kind: 'superball', nx: 0.56, ny: 0.34, r: 0.06 },
    ],
  },
  {
    id: 'wimmel_v4_ganswoanders',
    imageKey: 'wimmel_v4_ganswoanders',
    poolGroup: 'piano',
    seed: 30403,
    palette: { sky1: '#451a03', sky2: '#d97706', ground: '#365314', tent: '#b45309', accent: '#fb923c' },
    title: '🍕 WIMMELBILD: Lichterketten-Abend im Ganswoanders',
    subtitle: 'Verwinkelte Baumterrassen, Hexenhaus-Giebel, Holzofen-Pizza & Schwabinger Nachtschwärmer!',
    icon: '🍕',
    accent: '#fb923c',
    goalDesc:
      'Im warmen Honey-Abendlicht am <strong>Ganswoanders-Hexenhaus</strong> wimmelt es auf allen Etagen! Finde alle <strong>6 gesuchten Freunde &amp; Gegenstände</strong>!',
    objects: [
      { name: 'Anni unterm Lichterdach', emoji: '✨', kind: 'anni', nx: 0.33, ny: 0.46, r: 0.064 },
      { name: 'Tobi am Pizzaofen', emoji: '🍕', kind: 'tobi', nx: 0.74, ny: 0.52, r: 0.064 },
      { name: 'Heißer Steinofen-Teller', emoji: '🍕', kind: 'pizza', nx: 0.49, ny: 0.74, r: 0.064 },
      { name: 'Monstera im Tontopf', emoji: '🪴', kind: 'monstera', nx: 0.17, ny: 0.69, r: 0.064 },
      { name: 'Liebesbrief mit Siegel', emoji: '💌', kind: 'letter', nx: 0.85, ny: 0.38, r: 0.062 },
      { name: 'Goldene Mundharmonika', emoji: '🎶', kind: 'harmonica', nx: 0.61, ny: 0.81, r: 0.062 },
    ],
  },
  {
    id: 'wimmel_v4_bahnwaerter',
    imageKey: 'wimmel_v4_bahnwaerter',
    poolGroup: 'flohmarkt',
    seed: 40404,
    palette: { sky1: '#0f172a', sky2: '#0d9488', ground: '#334155', tent: '#e11d48', accent: '#2dd4bf' },
    title: '🚂 WIMMELBILD: Container-Rave & Nachtflohmarkt Bahnwärter Thiel',
    subtitle: 'Schwebender U-Bahn-Waggon, Graffiti-Container, Vinyl-Kisten & verschwundene Soso!',
    icon: '🚂',
    accent: '#2dd4bf',
    goalDesc:
      'Zwischen U-Bahn-Waggon und bunten Frachtcontainern herrscht dichtes Treiben! Spüre <strong>Soso, Tobi</strong> und alle <strong>6 Kultur-Raritäten</strong> auf!',
    objects: [
      { name: 'Soso vorm U-Bahn-Waggon', emoji: '🚇', kind: 'soso', nx: 0.62, ny: 0.41, r: 0.064 },
      { name: 'Tobi mit Spraydose', emoji: '🎨', kind: 'tobi', nx: 0.23, ny: 0.57, r: 0.064 },
      { name: 'Limitierte Bahnwärter-Vinyl', emoji: '💿', kind: 'vinyl', nx: 0.46, ny: 0.77, r: 0.064 },
      { name: 'Stahl-Handpan', emoji: '🛸', kind: 'handpan', nx: 0.82, ny: 0.66, r: 0.064 },
      { name: 'Seltener Pokéball', emoji: '🔴', kind: 'pokeball', nx: 0.14, ny: 0.38, r: 0.06 },
      { name: 'Goldener Pfandbon', emoji: '♻️', kind: 'letter', nx: 0.73, ny: 0.82, r: 0.062 },
    ],
  },
  {
    id: 'wimmel_v4_karibik_strand',
    imageKey: 'wimmel_v4_karibik_strand',
    poolGroup: 'hotel',
    seed: 50405,
    palette: { sky1: '#0284c7', sky2: '#38bdf8', ground: '#fde047', tent: '#f43f5e', accent: '#06b6d4' },
    title: '🏝️ WIMMELBILD: Karibik-Lagune & Barranco-Strandfest',
    subtitle: 'Türkises Korallenmeer, Sonnenschirme, Tiki-Bars & hunderte Badegäste!',
    icon: '🏝️',
    accent: '#06b6d4',
    goalDesc:
      'Unter Palmen und bunten Strand-Sonnenschirmen verstecken sich <strong>Anni, Tobi, Soso</strong> und brisante Schmuggel-Indizien — finde alle <strong>6 Ziele</strong>!',
    objects: [
      { name: 'Anni unterm Sonnenschirm', emoji: '🏖️', kind: 'anni', nx: 0.29, ny: 0.54, r: 0.064 },
      { name: 'Tobi an der Tiki-Bar', emoji: '🍹', kind: 'tobi', nx: 0.79, ny: 0.46, r: 0.064 },
      { name: 'Soso auf dem Surfbrett', emoji: '🏄‍♀️', kind: 'soso', nx: 0.48, ny: 0.35, r: 0.064 },
      { name: 'Versiegelte Geheimakte', emoji: '📂', kind: 'dossier', nx: 0.64, ny: 0.77, r: 0.064 },
      { name: 'Funkelnder Ohrring', emoji: '💎', kind: 'ring', nx: 0.17, ny: 0.76, r: 0.062 },
      { name: 'Versteckter Superball', emoji: '🔵', kind: 'superball', nx: 0.87, ny: 0.74, r: 0.06 },
    ],
  },
  {
    id: 'wimmel_v4_isar_sommer',
    imageKey: 'wimmel_v4_isar_sommer',
    poolGroup: 'flohmarkt',
    seed: 60406,
    palette: { sky1: '#0369a1', sky2: '#7dd3fc', ground: '#4ade80', tent: '#facc15', accent: '#10b981' },
    title: '🚲 WIMMELBILD: Sommer-Sonntag an den Isar-Kiesbänken',
    subtitle: 'Schlauchboote, Picknickdecken, Radler, Sommerrollen & Gitarren am Flaucher!',
    icon: '🚲',
    accent: '#10b981',
    goalDesc:
      'Ganz München liegt auf den Isar-Kiesbänken! Finde im bunten Pop-Art-Gewimmel <strong>Tobi, Anni</strong> und alle <strong>6 Picknick-Schätze</strong>!',
    objects: [
      { name: 'Tobi auf der Picknickdecke', emoji: '🧺', kind: 'tobi', nx: 0.38, ny: 0.58, r: 0.064 },
      { name: 'Anni mit Sommerrollen', emoji: '🌯', kind: 'anni', nx: 0.67, ny: 0.44, r: 0.064 },
      { name: '99% Kakao Schoki', emoji: '🍫', kind: 'choco', nx: 0.21, ny: 0.75, r: 0.062 },
      { name: 'Selbstgebautes Schachbrett', emoji: '♟️', kind: 'chess', nx: 0.55, ny: 0.79, r: 0.064 },
      { name: 'Mundharmonika im Gras', emoji: '🎶', kind: 'harmonica', nx: 0.84, ny: 0.61, r: 0.062 },
      { name: 'Roter Pokéball', emoji: '🔴', kind: 'pokeball', nx: 0.15, ny: 0.43, r: 0.06 },
    ],
  },
  {
    id: 'wimmel_v4_glockenbach_fest',
    imageKey: 'wimmel_v4_glockenbach_fest',
    poolGroup: 'hotel',
    seed: 70407,
    palette: { sky1: '#4c1d95', sky2: '#f43f5e', ground: '#475569', tent: '#a855f7', accent: '#c084fc' },
    title: '🌈 WIMMELBILD: Glockenbach-Straßenfest & Rooftop-Balkone',
    subtitle: 'Altbau-Fassaden, Cafés, Regenbogen-Wimpel, Soso im Getümmel & geheime Dossiers!',
    icon: '🌈',
    accent: '#c084fc',
    goalDesc:
      'Mitten auf dem <strong>Glockenbacher Straßenfest</strong> gilt es <strong>Soso, Anni</strong> und alle <strong>6 versteckten VIP-Fundstücke</strong> mit der Detektiv-Lupe zu erspähen!',
    objects: [
      { name: 'Soso am Café-Tisch', emoji: '🥂', kind: 'soso', nx: 0.44, ny: 0.49, r: 0.064 },
      { name: 'Anni mit Mausi Halskette', emoji: '📿', kind: 'anni', nx: 0.76, ny: 0.42, r: 0.064 },
      { name: 'Geheimakte im Umschlag', emoji: '📂', kind: 'dossier', nx: 0.22, ny: 0.68, r: 0.064 },
      { name: 'Monstera am Balkon', emoji: '🪴', kind: 'monstera', nx: 0.85, ny: 0.73, r: 0.064 },
      { name: 'Pastéis-Schachtel', emoji: '🥧', kind: 'breze', nx: 0.59, ny: 0.78, r: 0.062 },
      { name: 'Tantra-Gutschein-Rolle', emoji: '🧘', kind: 'letter', nx: 0.16, ny: 0.39, r: 0.062 },
    ],
  },
  {
    id: 'wimmel_v4_hunding_dorflauf',
    imageKey: 'wimmel_v4_hunding_dorflauf',
    poolGroup: 'piano',
    seed: 80408,
    palette: { sky1: '#1e3a8a', sky2: '#fbbf24', ground: '#166534', tent: '#dc2626', accent: '#facc15' },
    title: '🚜 WIMMELBILD: Bayerwald-Dorffest & Traktortreffen',
    subtitle: 'Eicher-Traktoren, Kuchenbuffet, Musikkapelle & das ganze Dorf auf den Beinen!',
    icon: '🚜',
    accent: '#facc15',
    goalDesc:
      'Auf dem fröhlichen <strong>Bayerwald-Dorffest</strong> stehen hunderte Besucher zwischen Traktoren und Kuchentischen — finde <strong>Tobi, Anni</strong> und alle <strong>6 Schätze</strong>!',
    objects: [
      { name: 'Tobi beim Eicher-Traktor', emoji: '🚜', kind: 'tobi', nx: 0.26, ny: 0.53, r: 0.064 },
      { name: 'Anni am Kuchenbuffet', emoji: '🍰', kind: 'anni', nx: 0.71, ny: 0.58, r: 0.064 },
      { name: 'Meister-Schachbrett', emoji: '♟️', kind: 'chess', nx: 0.49, ny: 0.78, r: 0.064 },
      { name: 'Rote Pracht-Rose', emoji: '🌹', kind: 'rose', nx: 0.86, ny: 0.41, r: 0.062 },
      { name: 'Knusprige Breze', emoji: '🥨', kind: 'breze', nx: 0.15, ny: 0.76, r: 0.062 },
      { name: 'Glänzender Pokéball', emoji: '🔴', kind: 'pokeball', nx: 0.58, ny: 0.36, r: 0.06 },
    ],
  },
];

const _generatedWimmelCache = new Map();

function drawCrowdPerson(ctx, x, y, scale, shirt, hair, skin, hatColor = null, rng = Math.random) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;

  // Legs
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-5, 8, 4, 10);
  ctx.fillRect(1, 8, 4, 10);

  // Body
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.roundRect(-8, -6, 16, 15, 5);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, -13, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair or hat
  ctx.fillStyle = hatColor || hair;
  ctx.beginPath();
  ctx.arc(0, -15, 7.2, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (rng() < 0.35) {
    // Sunglasses
    ctx.fillStyle = INK;
    ctx.fillRect(-5, -15, 4, 2.5);
    ctx.fillRect(1, -15, 4, 2.5);
  }
  ctx.restore();
}

function drawDistinctTargetObject(ctx, kind, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;

  if (kind === 'tobi') {
    // Tobi in signature amber/yellow cap & tanktop
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(-6, 9, 5, 11);
    ctx.fillRect(1, 9, 5, 11);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.roundRect(-10, -7, 20, 17, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-3, -5, 6, 13);
    ctx.fillStyle = '#f5cba7';
    ctx.beginPath();
    ctx.arc(0, -15, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(0, -17, 8.6, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(2, -18, 10, 3.2);
  } else if (kind === 'anni') {
    // Anni with shoulder-length chestnut hair & rose-pink outfit
    ctx.fillStyle = '#475569';
    ctx.fillRect(-5, 9, 4.5, 11);
    ctx.fillRect(1, 9, 4.5, 11);
    ctx.fillStyle = '#5c3317';
    ctx.beginPath();
    ctx.roundRect(-11, -21, 22, 16, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.roundRect(-9, -7, 18, 17, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f5cba7';
    ctx.beginPath();
    ctx.arc(0, -15, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6b3a19';
    ctx.beginPath();
    ctx.arc(0, -17, 8.2, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();
  } else if (kind === 'soso') {
    // Soso in vibrant turquoise festival jacket & oversized pink star sunglasses!
    ctx.fillStyle = '#2dd4bf';
    ctx.beginPath();
    ctx.roundRect(-10, -7, 20, 18, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f5cba7';
    ctx.beginPath();
    ctx.arc(0, -15, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(0, -17, 9, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ec4899';
    ctx.fillRect(-7, -17, 6, 4);
    ctx.fillRect(1, -17, 6, 4);
  } else if (kind === 'pokeball' || kind === 'superball') {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = kind === 'superball' ? '#2563eb' : '#ef4444';
    ctx.beginPath();
    ctx.arc(0, 0, 13, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'chess') {
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.roundRect(-15, -12, 30, 24, 4);
    ctx.fill();
    ctx.stroke();
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#fef3c7' : '#451a03';
        ctx.fillRect(-12 + c * 6, -9 + r * 6, 6, 6);
      }
    }
  } else if (kind === 'handpan') {
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, -2, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'monstera') {
    ctx.fillStyle = '#c2410c';
    ctx.fillRect(-8, 3, 16, 12);
    ctx.strokeRect(-8, 3, 16, 12);
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.arc(-6, -5, 8, 0, Math.PI * 2);
    ctx.arc(6, -5, 8, 0, Math.PI * 2);
    ctx.arc(0, -10, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'dossier' || kind === 'letter') {
    ctx.fillStyle = kind === 'dossier' ? '#fbbf24' : '#fff1f2';
    ctx.beginPath();
    ctx.roundRect(-15, -10, 30, 20, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.arc(4, 2, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'vinyl') {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'pizza' || kind === 'breze') {
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(-4, -3, 3, 0, Math.PI * 2);
    ctx.arc(4, 2, 3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function getOrBuildWave4WimmelDataUrl(variation) {
  if (!variation || typeof document === 'undefined') return '';
  if (_generatedWimmelCache.has(variation.id)) {
    return _generatedWimmelCache.get(variation.id);
  }

  const W = 1152;
  const H = 648;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');
  const rng = seededRng(variation.seed || 12345);
  const pal = variation.palette;

  // 1. Sky & Horizon
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.34);
  sky.addColorStop(0, pal.sky1);
  sky.addColorStop(1, pal.sky2);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H * 0.34);

  // 2. Ground lawn / plaza / beach
  ctx.fillStyle = pal.ground;
  ctx.fillRect(0, H * 0.3, W, H * 0.7);

  // Subtle pathways across ground
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.56);
  ctx.quadraticCurveTo(W * 0.5, H * 0.44, W, H * 0.62);
  ctx.lineTo(W, H * 0.72);
  ctx.quadraticCurveTo(W * 0.5, H * 0.54, 0, H * 0.68);
  ctx.closePath();
  ctx.fill();

  // 3. Pop-Art Tents, Market Stalls, Umbrellas & Trees in background/midground
  const stallColors = [pal.tent, pal.accent, '#38bdf8', '#facc15', '#f43f5e', '#a855f7'];
  for (let i = 0; i < 11; i++) {
    const sx = 65 + i * 98 + (rng() - 0.5) * 24;
    const sy = H * 0.28 + (i % 2) * 34;
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.fillStyle = stallColors[i % stallColors.length];
    ctx.beginPath();
    ctx.moveTo(sx - 38, sy + 26);
    ctx.lineTo(sx, sy - 16);
    ctx.lineTo(sx + 38, sy + 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fffbeb';
    ctx.fillRect(sx - 30, sy + 26, 60, 26);
    ctx.strokeRect(sx - 30, sy + 26, 60, 26);
    ctx.restore();
  }

  // Fairy-light garlands across top
  for (let g = 0; g < 2; g++) {
    const gy = 84 + g * 58;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.quadraticCurveTo(W * 0.5, gy + 44, W, gy);
    ctx.stroke();
    for (let b = 1; b <= 18; b++) {
      const t = b / 19;
      const bx = W * t;
      const by = gy + 4 * t * (1 - t) * 44;
      ctx.fillStyle = b % 2 === 0 ? '#fde047' : pal.accent;
      ctx.beginPath();
      ctx.arc(bx, by + 4, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 4. Dense Waldo-style Pop-Art Crowd (135 unique characters, leaving clear breathing room around the 6 target coordinates!)
  const shirts = ['#3b82f6', '#10b981', '#8b5cf6', '#f97316', '#eab308', '#14b8a6', '#64748b', '#e11d48'];
  const hairs = ['#1e293b', '#78350f', '#d97706', '#475569', '#92400e'];
  const skins = ['#f5cba7', '#fde68a', '#d6a57a', '#8d5524'];

  const crowdPts = [];
  for (let i = 0; i < 135; i++) {
    const cx = 42 + rng() * (W - 84);
    const cy = H * 0.34 + rng() * (H * 0.58);
    // Keep slight clearance directly over target objects so they are genuinely visible under the magnifying glass!
    const tooClose = variation.objects.some((obj) => Math.hypot(cx - obj.nx * W, cy - obj.ny * H) < 34);
    if (!tooClose) crowdPts.push({ x: cx, y: cy });
  }
  crowdPts.sort((a, b) => a.y - b.y);

  for (const pt of crowdPts) {
    drawCrowdPerson(
      ctx,
      pt.x,
      pt.y,
      1.15 + ((pt.y / H) * 0.35),
      shirts[Math.floor(rng() * shirts.length)],
      hairs[Math.floor(rng() * hairs.length)],
      skins[Math.floor(rng() * skins.length)],
      rng() < 0.3 ? stallColors[Math.floor(rng() * stallColors.length)] : null,
      rng
    );
  }

  // 5. Render the 6 crisp target characters & treasures at their exact normalized coordinates!
  for (const obj of variation.objects) {
    drawDistinctTargetObject(ctx, obj.kind, obj.nx * W, obj.ny * H);
  }

  const url = cv.toDataURL('image/jpeg', 0.9);
  _generatedWimmelCache.set(variation.id, url);
  _generatedWimmelCanvasCache.set(variation.imageKey, cv);
  return url;
}

const _generatedWimmelCanvasCache = new Map();

export function getWave4WimmelCanvas(imageKey) {
  return _generatedWimmelCanvasCache.get(imageKey) || null;
}

export function registerWave4WimmelImages(niMap) {
  if (!niMap || typeof document === 'undefined') return;
  for (const v of WAVE4_WIMMEL_VARIATIONS) {
    if (!niMap[v.imageKey]) {
      niMap[v.imageKey] = getOrBuildWave4WimmelDataUrl(v);
    }
  }
}

let _wimmelRotationCursor = 0;

export function resolveWave4WimmelConfig(scenario, niMap, legacyResolver) {
  registerWave4WimmelImages(niMap);

  // Direct explicit Wave 4 scenario ID (e.g. from F9 Developer Center!)
  const direct = WAVE4_WIMMEL_VARIATIONS.find((v) => v.id === scenario);
  if (direct) return direct;

  // Otherwise rotate richly across both classic & brand-new Wave 4 Wimmelbilder!
  _wimmelRotationCursor++;
  if (_wimmelRotationCursor % 3 === 0 && typeof legacyResolver === 'function') {
    return legacyResolver(scenario);
  }

  let group = 'flohmarkt';
  const s = String(scenario || '').toLowerCase();
  if (s.includes('festival')) group = 'festival';
  else if (s.includes('hotel') || s.includes('scandal')) group = 'hotel';
  else if (s.includes('piano') || s.includes('christiane') || s.includes('helmut')) group = 'piano';

  const groupMatches = WAVE4_WIMMEL_VARIATIONS.filter((v) => v.poolGroup === group);
  const pool = groupMatches.length > 0 ? groupMatches : WAVE4_WIMMEL_VARIATIONS;
  return pool[_wimmelRotationCursor % pool.length];
}

// ===========================================================================
// CARIBBEAN LANDSCAPE & VEHICLE COLLISION DAMAGE FOR „SCHMUGGELFAHRT“ (zi)
// ===========================================================================

export function drawCaribbeanSmugglerBlock(ctx, block, nowMs) {
  const { x, y, w, h, isWaterBasin } = block;
  ctx.save();

  // Golden Caribbean coral-sand shoreline apron
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(x - 12, y - 12, w + 24, h + 24, 14);
  ctx.fill();
  ctx.stroke();

  if (isWaterBasin) {
    // Crystal-clear turquoise Caribbean coral lagoon!
    const lag = ctx.createLinearGradient(x, y, x + w, y + h);
    lag.addColorStop(0, '#06b6d4');
    lag.addColorStop(0.55, '#0ea5e9');
    lag.addColorStop(1, '#0284c7');
    ctx.fillStyle = lag;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();

    ctx.save();
    ctx.clip();
    // White surf ripples
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
    ctx.lineWidth = 2.2;
    const waveShift = (nowMs / 42) % 46;
    for (let wy = y + 18; wy < y + h - 10; wy += 26) {
      for (let wx = x - 24 + waveShift; wx < x + w; wx += 46) {
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.quadraticCurveTo(wx + 10, wy - 4, wx + 20, wy);
        ctx.stroke();
      }
    }

    // Anchored white-sail Caribbean smuggling sloop
    if (w > 110 && h > 90) {
      const bx = x + w * 0.52 + Math.sin(nowMs / 650) * 4;
      const by = y + h * 0.52;
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(bx, by, 22, 9, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.moveTo(bx - 4, by - 2);
      ctx.lineTo(bx + 12, by - 14);
      ctx.lineTo(bx + 10, by + 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.stroke();
  } else {
    // Lush emerald tropical palm island block + colorful Caribbean beach shack
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Colorful Caribbean Tiki / Rum Shack
    for (const b of block.buildings || []) {
      ctx.fillStyle = b.wallColor || '#fef3c7';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 7);
      ctx.fill();
      ctx.stroke();

      const shackColors = ['#f43f5e', '#f59e0b', '#06b6d4', '#a855f7'];
      const roofCol = shackColors[Math.abs(Math.round(b.x + b.y)) % shackColors.length];
      ctx.fillStyle = roofCol;
      ctx.beginPath();
      ctx.roundRect(b.x + 5, b.y + 5, b.w - 10, b.h - 10, 5);
      ctx.fill();
      ctx.stroke();

      if (b.label) {
        ctx.fillStyle = '#fef08a';
        ctx.font = '900 10px "Space Grotesk", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(b.label, b.x + b.w * 0.5, b.y + b.h * 0.5 + 3.5);
      }
    }

    // Swaying Coconut Palm Trees
    const palmSpots = [
      [x + 22, y + 22],
      [x + w - 22, y + 24],
      [x + 24, y + h - 22],
      [x + w - 24, y + h - 24],
    ];
    for (const [px, py] of palmSpots) {
      const sway = Math.sin(nowMs / 520 + px * 0.03) * 0.12;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(sway);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.fillStyle = '#15803d';
      for (let f = 0; f < 5; f++) {
        ctx.save();
        ctx.rotate((f * Math.PI * 2) / 5);
        ctx.beginPath();
        ctx.ellipse(9, 0, 10, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.restore();
}

export function computeCollisionDamageAmount(baseHit, vehicleSpec) {
  const chaseBonus = Math.max(0, Number(vehicleSpec?.chaseBonus) || 0);
  // Sturdier/higher-tier vehicles absorb up to 35% of crash damage!
  const armorScale = Math.max(0.62, 1 - chaseBonus * 0.012);
  return Math.max(8, Math.round(baseHit * armorScale));
}

export function drawVehicleDamageOverlayBar(ctx, hullPct) {
  const pct = Math.max(0, Math.min(100, Math.round(hullPct)));
  const barW = 168;
  const barH = 14;
  const bx = 760 - barW - 14;
  const by = 12;

  ctx.save();
  ctx.fillStyle = 'rgba(9, 13, 22, 0.86)';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(bx - 6, by - 4, barW + 12, barH + 22, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '900 10px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`🚗 FAHRZEUG: ${pct}%`, bx, by + 8);

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(bx, by + 12, barW, 6);
  ctx.fillStyle = pct > 60 ? '#22c55e' : pct > 30 ? '#f59e0b' : '#ef4444';
  ctx.fillRect(bx, by + 12, (barW * pct) / 100, 6);
  ctx.restore();
}
