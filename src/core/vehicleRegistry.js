// Project Love Fighter v4.0 — Central Vehicle Registry (22 Active Vehicles, 47 Pop-Art Top-Down Variants)
// Single source of truth for all 22 optimized 3D GLB vehicles & 47 2D Pop-Art top-down illustrations across
// Autohaus (monthly 4-car rotation), Flohmarkt, AI city traffic, 3D-Chase, Showroom, Developer Mode & Save Migration.

export const FOOT_SPEC = Object.freeze({
  id: 'foot',
  name: 'Zu Fuß',
  shortName: 'Zu Fuß',
  emoji: '👟',
  category: 'Zu Fuß',
  steps: 7,
  price: 0,
  stealDifficulty: 0,
  stealBadge: 'AKTIV',
  chaseBonus: 0,
  smuggleDurability: 60,
  citySpeed: 0,
  highwaySpeed: 0,
  handling: 1.0,
  trafficWeight: 0,
  bodyColor: '#64748b',
  accentColor: '#cbd5e1',
  desc: 'Nur 7 Schritte Reichweite – schnapp dir im Autohaus oder auf der Straße ein echtes Auto!',
});

const RAW_VEHICLES = [
  // --- 1. Einsteiger & Alltag (8 Fahrzeuge) ---
  {
    id: 'suzuki_carry',
    name: 'Suzuki Carry Minivan',
    shortName: 'Suzuki Carry',
    emoji: '🚐',
    category: 'Alltag',
    trafficClass: 'van',
    targetLength: 3.48,
    targetWidth: 1.56,
    price: 320,
    steps: 9,
    stealDifficulty: 12,
    stealBadge: 'LEICHTER KLAU',
    chaseBonus: 12,
    smuggleDurability: 85,
    citySpeed: 0.96,
    highwaySpeed: 1.46,
    handling: 0.88,
    trafficWeight: 9,
    bodyColor: '#f1f5f9',
    accentColor: '#475569',
    paintMaterialNames: ['S_Boya'],
    paintVariants: ['#f1f5f9', '#60a5fa', '#facc15'],
    desc: 'Ultrawendiger japanischer Kei-Van – passt in jede Münchner Parklücke und schluckt reichlich Beute.',
  },
  {
    id: 'renault_logan',
    name: 'Renault Logan',
    shortName: 'Renault Logan',
    emoji: '🚗',
    category: 'Alltag',
    trafficClass: 'sedan',
    targetLength: 4.25,
    targetWidth: 1.76,
    price: 460,
    steps: 10,
    stealDifficulty: 18,
    stealBadge: 'LEICHTER KLAU',
    chaseBonus: 16,
    smuggleDurability: 92,
    citySpeed: 1.02,
    highwaySpeed: 1.56,
    handling: 0.82,
    trafficWeight: 11,
    bodyColor: '#cbd5e1',
    accentColor: '#334155',
    paintMaterialNames: ['Kuzov1'],
    paintVariants: ['#cbd5e1', '#b91c1c', '#2563eb'],
    desc: 'Ehrliche Vernunft-Limousine ohne Schnickschnack – unauffällig bei jeder Polizeikontrolle.',
  },
  {
    id: 'hyundai_pony',
    name: 'Hyundai Pony Sedan',
    shortName: 'Hyundai Pony',
    emoji: '🚙',
    category: 'Alltag',
    trafficClass: 'sedan',
    targetLength: 3.98,
    targetWidth: 1.66,
    price: 590,
    steps: 11,
    stealDifficulty: 22,
    stealBadge: 'LEICHTER KLAU',
    chaseBonus: 19,
    smuggleDurability: 96,
    citySpeed: 1.04,
    highwaySpeed: 1.58,
    handling: 0.84,
    trafficWeight: 10,
    bodyColor: '#2563eb',
    accentColor: '#cbd5e1',
    paintMaterialNames: ['CarPaint'],
    paintVariants: ['#2563eb', '#eab308', '#15803d'],
    desc: 'Kantiger 80s-Alltagsklassiker mit Kultcharakter – leicht kurzzuschließen und erstaunlich zäh.',
  },
  {
    id: 'vw_beetle',
    name: 'Volkswagen Käfer „53“',
    shortName: 'VW Käfer',
    emoji: '🪲',
    category: 'Klassiker',
    trafficClass: 'classic',
    targetLength: 4.08,
    targetWidth: 1.58,
    price: 740,
    steps: 12,
    stealDifficulty: 26,
    stealBadge: 'LEICHTER KLAU',
    chaseBonus: 23,
    smuggleDurability: 102,
    citySpeed: 1.05,
    highwaySpeed: 1.60,
    handling: 0.86,
    trafficWeight: 8,
    bodyColor: '#f5efe6',
    accentColor: '#1e293b',
    paintMaterialNames: [],
    paintVariants: ['#f5efe6'],
    desc: 'Luftgekühlter Kult-Käfer mit Startnummer 53 – läuft und läuft und läuft.',
  },
  {
    id: 'fiat_punto_gt',
    name: 'Fiat Punto GT',
    shortName: 'Fiat Punto GT',
    emoji: '🚗',
    category: 'Alltag',
    trafficClass: 'compact',
    targetLength: 3.78,
    targetWidth: 1.66,
    price: 920,
    steps: 13,
    stealDifficulty: 32,
    stealBadge: 'LEICHTER KLAU',
    chaseBonus: 28,
    smuggleDurability: 104,
    citySpeed: 1.12,
    highwaySpeed: 1.70,
    handling: 0.90,
    trafficWeight: 10,
    bodyColor: '#dc2626',
    accentColor: '#111827',
    paintMaterialNames: ['gt_body'],
    paintVariants: ['#dc2626', '#facc15', '#1e293b'],
    desc: 'Italienischer Turbo-Zwerg aus den 90ern – frech im Antritt und super beliebt im Stadtverkehr.',
  },
  {
    id: 'vw_golf_gti',
    name: 'Volkswagen Golf GTI Mk1',
    shortName: 'VW Golf GTI',
    emoji: '🏁',
    category: 'Alltag',
    trafficClass: 'compact',
    targetLength: 3.82,
    targetWidth: 1.66,
    price: 1180,
    steps: 14,
    stealDifficulty: 38,
    stealBadge: 'LEICHTER KLAU',
    chaseBonus: 34,
    smuggleDurability: 108,
    citySpeed: 1.15,
    highwaySpeed: 1.74,
    handling: 0.92,
    trafficWeight: 12,
    bodyColor: '#dc2626',
    accentColor: '#111827',
    paintMaterialNames: ['vM_CarPaint_Max1'],
    paintVariants: ['#dc2626', '#f8fafc', '#16a34a'],
    desc: 'Der Ur-GTI mit rotem Grillrahmen – leicht, knackig und perfekt für enge Altstadt-Kurven.',
  },
  {
    id: 'mini_jcw',
    name: 'Mini John Cooper Works R56',
    shortName: 'Mini JCW',
    emoji: '🏎️',
    category: 'Alltag',
    trafficClass: 'compact',
    targetLength: 3.74,
    targetWidth: 1.72,
    price: 1420,
    steps: 15,
    stealDifficulty: 44,
    stealBadge: 'MITTEL-KLAU',
    chaseBonus: 40,
    smuggleDurability: 112,
    citySpeed: 1.18,
    highwaySpeed: 1.78,
    handling: 0.96,
    trafficWeight: 9,
    bodyColor: '#dc2626',
    accentColor: '#f8fafc',
    paintMaterialNames: ['Doorrfok0011Mtl', 'Bumprearok1Mtl', 'Bumpfrontok0071Mtl', 'Bootok0051Mtl'],
    paintVariants: ['#dc2626', '#166534', '#f1f5f9'],
    desc: 'Kompakter Kurvenräuber mit Go-Kart-Feeling – ideal für Slalom um Münchner Streifenwagen.',
  },
  {
    id: 'bmw_315_da2',
    name: 'BMW 3/15 DA2',
    shortName: 'BMW 3/15 DA2',
    emoji: '🎩',
    category: 'Klassiker',
    trafficClass: 'classic',
    targetLength: 3.45,
    targetWidth: 1.48,
    price: 1580,
    steps: 13,
    stealDifficulty: 36,
    stealBadge: 'LEICHTER KLAU',
    chaseBonus: 26,
    smuggleDurability: 98,
    citySpeed: 0.95,
    highwaySpeed: 1.42,
    handling: 0.78,
    trafficWeight: 4,
    bodyColor: '#7f1d1d',
    accentColor: '#111827',
    paintMaterialNames: ['carpaint_black_main'],
    paintVariants: ['#7f1d1d', '#1e293b', '#1e3a8a'],
    desc: 'Historischer Oldtimer aus Münchens Gründungszeit – ein echter Hingucker vor dem Schloss.',
  },

  // --- 2. Klassiker, Nutzfahrzeug & Sportliche Mittelklasse (7 Fahrzeuge) ---
  {
    id: 'fairheaven_lt80',
    name: "Fairheaven LT '80",
    shortName: "Fairheaven LT '80",
    emoji: '🚘',
    category: 'Klassiker',
    trafficClass: 'classic',
    targetLength: 4.85,
    targetWidth: 1.88,
    price: 1750,
    steps: 16,
    stealDifficulty: 46,
    stealBadge: 'MITTEL-KLAU',
    chaseBonus: 42,
    smuggleDurability: 125,
    citySpeed: 1.12,
    highwaySpeed: 1.72,
    handling: 0.78,
    trafficWeight: 6,
    bodyColor: '#881337',
    accentColor: '#e2e8f0',
    paintMaterialNames: ['Fairheaven_LT80_Bodymat'],
    paintVariants: ['#881337', '#1d4ed8', '#d6c3a5'],
    desc: 'Breiter 80er-US-Kreuzer mit Chromstoßstange – schaukelt lässig über die Isarbrücken.',
  },
  {
    id: 'mercedes_lp608',
    name: 'Mercedes-Benz LP 608 Kipper',
    shortName: 'Mercedes LP 608',
    emoji: '🚚',
    category: 'Nutzfahrzeug',
    trafficClass: 'truck',
    targetLength: 5.80,
    targetWidth: 2.18,
    price: 2050,
    steps: 16,
    stealDifficulty: 50,
    stealBadge: 'MITTEL-KLAU',
    chaseBonus: 46,
    smuggleDurability: 165,
    citySpeed: 0.94,
    highwaySpeed: 1.48,
    handling: 0.68,
    trafficWeight: 4,
    bodyColor: '#ea580c',
    accentColor: '#334155',
    paintMaterialNames: ['Body', 'dumpster'],
    paintVariants: ['#ea580c', '#15803d', '#2563eb'],
    desc: 'Massiver Rundhauber-Kipper – unverwüstlicher Stahlpanzer bei jeder Schmuggelfahrt.',
  },
  {
    id: 'toyota_land_cruiser',
    name: 'Toyota Land Cruiser',
    shortName: 'Land Cruiser',
    emoji: '🚙',
    category: 'SUV / Offroad',
    trafficClass: 'suv',
    targetLength: 4.88,
    targetWidth: 1.98,
    price: 2350,
    steps: 18,
    stealDifficulty: 54,
    stealBadge: 'MITTEL-KLAU',
    chaseBonus: 50,
    smuggleDurability: 150,
    citySpeed: 1.10,
    highwaySpeed: 1.70,
    handling: 0.78,
    trafficWeight: 7,
    bodyColor: '#e2e8f0',
    accentColor: '#1e293b',
    paintMaterialNames: [],
    paintVariants: ['#e2e8f0'],
    desc: 'Unverwüstlicher Offroad-Gigant – ideal für den Schlosshügel, den Bayerischen Wald und die Dünen.',
  },
  {
    id: 'honda_integra',
    name: 'Honda Integra DB8 Type-R',
    shortName: 'Honda Integra',
    emoji: '🏁',
    category: 'Sport',
    trafficClass: 'sedan',
    targetLength: 4.52,
    targetWidth: 1.76,
    price: 2680,
    steps: 19,
    stealDifficulty: 58,
    stealBadge: 'MITTEL-KLAU',
    chaseBonus: 58,
    smuggleDurability: 116,
    citySpeed: 1.22,
    highwaySpeed: 1.84,
    handling: 0.94,
    trafficWeight: 6,
    bodyColor: '#f8fafc',
    accentColor: '#dc2626',
    paintMaterialNames: ['paint'],
    paintVariants: ['#f8fafc', '#dc2626', '#1e293b'],
    desc: 'Hochdrehender JDM-Geheimtipp mit Type-R-Badge – messerscharf auf jedem Sprint.',
  },
  {
    id: 'bmw_e36_m3',
    name: 'BMW E36 M3 Coupé',
    shortName: 'BMW E36 M3',
    emoji: '🔵',
    category: 'Sport',
    trafficClass: 'sedan',
    targetLength: 4.46,
    targetWidth: 1.78,
    price: 3050,
    steps: 20,
    stealDifficulty: 62,
    stealBadge: 'PROFI-KLAU',
    chaseBonus: 64,
    smuggleDurability: 120,
    citySpeed: 1.24,
    highwaySpeed: 1.88,
    handling: 0.93,
    trafficWeight: 8,
    bodyColor: '#2563eb',
    accentColor: '#0f172a',
    paintMaterialNames: ['CarPaint'],
    paintVariants: ['#2563eb', '#facc15', '#6d28d9'],
    desc: 'Münchner Kult-Sportcoupé mit Reihensechszylinder – quer durch Schwabing wie zu Hause.',
  },
  {
    id: 'mustang_fastback',
    name: 'Ford Mustang Fastback',
    shortName: 'Mustang Fastback',
    emoji: '🐎',
    category: 'Klassiker',
    trafficClass: 'sport',
    targetLength: 4.72,
    targetWidth: 1.88,
    price: 3850,
    steps: 22,
    stealDifficulty: 70,
    stealBadge: 'PROFI-KLAU',
    chaseBonus: 74,
    smuggleDurability: 128,
    citySpeed: 1.28,
    highwaySpeed: 1.94,
    handling: 0.86,
    trafficWeight: 4,
    bodyColor: '#475569',
    accentColor: '#111827',
    paintMaterialNames: ['MustangFord_WeaverCustomsMustangFastback_1968Paint_Material1'],
    paintVariants: ['#475569', '#14532d'],
    desc: 'Breitbau-Fastback mit V8-Donner – Tobis klassisches Traum-Coupé.',
  },
  {
    id: 'mazda_rx7_fd',
    name: 'Mazda RX-7 FD3S',
    shortName: 'Mazda RX-7 FD',
    emoji: '🔥',
    category: 'Sport',
    trafficClass: 'sport',
    targetLength: 4.32,
    targetWidth: 1.78,
    price: 4250,
    steps: 23,
    stealDifficulty: 74,
    stealBadge: 'PROFI-KLAU',
    chaseBonus: 79,
    smuggleDurability: 118,
    citySpeed: 1.30,
    highwaySpeed: 1.96,
    handling: 0.96,
    trafficWeight: 4,
    bodyColor: '#eab308',
    accentColor: '#111827',
    paintMaterialNames: ['Material.007'],
    paintVariants: ['#eab308', '#dc2626', '#2563eb'],
    desc: 'Biturbo-Wankel-Ikone mit Heckflügel – kreischt wie ein Düsenjet durch die Nacht.',
  },

  // --- 3. High-End, Supersport & Exoten (7 Fahrzeuge) ---
  {
    id: 'hotrod',
    name: 'V8 Custom Hotrod',
    shortName: 'Hotrod V8',
    emoji: '💀',
    category: 'Supersport & Exoten',
    trafficClass: 'super',
    targetLength: 4.18,
    targetWidth: 1.96,
    price: 4700,
    steps: 24,
    stealDifficulty: 78,
    stealBadge: 'PROFI-KLAU',
    chaseBonus: 82,
    smuggleDurability: 132,
    citySpeed: 1.31,
    highwaySpeed: 1.96,
    handling: 0.85,
    trafficWeight: 2,
    bodyColor: '#b91c1c',
    accentColor: '#f59e0b',
    paintMaterialNames: [],
    paintVariants: ['#b91c1c'],
    desc: 'Offene V8-Höllenmaschine mit breiten Hinterwalzen – pure Show auf dem Mittleren Ring.',
  },
  {
    id: 'bmw_e38_cyber',
    name: 'BMW E38 Cyberbody',
    shortName: 'BMW E38 Cyber',
    emoji: '🤖',
    category: 'Supersport & Exoten',
    trafficClass: 'super',
    targetLength: 4.92,
    targetWidth: 2.02,
    price: 5150,
    steps: 25,
    stealDifficulty: 82,
    stealBadge: 'TRESOR-ALARM',
    chaseBonus: 86,
    smuggleDurability: 140,
    citySpeed: 1.32,
    highwaySpeed: 2.00,
    handling: 0.88,
    trafficWeight: 1.8,
    bodyColor: '#e2e8f0',
    accentColor: '#a3e635',
    paintMaterialNames: [],
    paintVariants: ['#e2e8f0'],
    desc: 'Radikaler Widebody-7er in Neon-Graffiti – sieht aus, als käme er direkt aus dem Jahr 2077.',
  },
  {
    id: 'jaguar_project_xe',
    name: 'Jaguar Project XE SV8',
    shortName: 'Jaguar Project XE',
    emoji: '🐆',
    category: 'Supersport & Exoten',
    trafficClass: 'super',
    targetLength: 4.71,
    targetWidth: 1.96,
    price: 5550,
    steps: 26,
    stealDifficulty: 85,
    stealBadge: 'TRESOR-ALARM',
    chaseBonus: 90,
    smuggleDurability: 136,
    citySpeed: 1.34,
    highwaySpeed: 2.02,
    handling: 0.93,
    trafficWeight: 1.6,
    bodyColor: '#1e293b',
    accentColor: '#facc15',
    paintMaterialNames: [],
    paintVariants: ['#1e293b'],
    desc: 'Stealth-Schwarze Track-Limousine mit Riesenheckflügel und gelben Bremssätteln.',
  },
  {
    id: 'jaguar_xe_sv_p8',
    name: 'Jaguar XE SV Project 8',
    shortName: 'Jaguar XE SV P8',
    emoji: '🟠',
    category: 'Supersport & Exoten',
    trafficClass: 'super',
    targetLength: 4.71,
    targetWidth: 1.96,
    price: 5900,
    steps: 27,
    stealDifficulty: 88,
    stealBadge: 'TRESOR-ALARM',
    chaseBonus: 92,
    smuggleDurability: 138,
    citySpeed: 1.35,
    highwaySpeed: 2.04,
    handling: 0.94,
    trafficWeight: 1.5,
    bodyColor: '#ea580c',
    accentColor: '#111827',
    paintMaterialNames: [],
    paintVariants: ['#ea580c'],
    desc: '600-PS-Nürburgring-Edition in knalligem Valencia-Orange – hängt fast alles ab.',
  },
  {
    id: 'porsche_gt3_rs',
    name: 'Porsche 911 GT3 RS',
    shortName: 'Porsche GT3 RS',
    emoji: '🏆',
    category: 'Supersport & Exoten',
    trafficClass: 'super',
    targetLength: 4.57,
    targetWidth: 1.98,
    price: 6400,
    steps: 28,
    stealDifficulty: 91,
    stealBadge: 'TRESOR-ALARM',
    chaseBonus: 95,
    smuggleDurability: 134,
    citySpeed: 1.38,
    highwaySpeed: 2.08,
    handling: 0.98,
    trafficWeight: 1.4,
    bodyColor: '#f8fafc',
    accentColor: '#dc2626',
    paintMaterialNames: [],
    paintVariants: ['#f8fafc'],
    desc: 'DRS-Schwanenhalsflügel und 9.000 Touren – das ultimative Präzisions-Geschoss aus Zuffenhausen.',
  },
  {
    id: 'lamborghini_diablo_sv',
    name: 'Lamborghini Diablo SV Coupé',
    shortName: 'Diablo SV',
    emoji: '⚡',
    category: 'Supersport & Exoten',
    trafficClass: 'super',
    targetLength: 4.48,
    targetWidth: 2.04,
    price: 6950,
    steps: 29,
    stealDifficulty: 94,
    stealBadge: 'TRESOR-ALARM',
    chaseBonus: 98,
    smuggleDurability: 136,
    citySpeed: 1.40,
    highwaySpeed: 2.12,
    handling: 0.92,
    trafficWeight: 1.2,
    bodyColor: '#facc15',
    accentColor: '#111827',
    paintMaterialNames: [],
    paintVariants: ['#facc15'],
    desc: 'V12-Keillegende der 90er – kompromissloses Endgame-Statussymbol.',
  },
  {
    id: 'hoonicorn_v2',
    name: 'Hoonicorn V2 Twin-Turbo',
    shortName: 'Hoonicorn V2',
    emoji: '🦄',
    category: 'Supersport & Exoten',
    trafficClass: 'super',
    targetLength: 4.76,
    targetWidth: 2.04,
    price: 7500,
    steps: 30,
    stealDifficulty: 96,
    stealBadge: 'TRESOR-ALARM',
    chaseBonus: 100,
    smuggleDurability: 148,
    citySpeed: 1.42,
    highwaySpeed: 2.16,
    handling: 0.97,
    trafficWeight: 1.0,
    bodyColor: '#111827',
    accentColor: '#f43f5e',
    paintMaterialNames: [],
    paintVariants: ['#111827'],
    desc: '1.400 PS Allrad-Drift-Monster mit offenen Turbos – kein Streifenwagen sieht dich je wieder.',
  },
];

// Padding around exact vehicle length/width in meters used when baking 2D Pop-Art top-down sprites (1 m = 14 px)
export const TOPDOWN_SPRITE_PAD_M = 0.24;
export const TOPDOWN_WORLD_PX_PER_M = 14;

export const VEHICLE_ORDER = Object.freeze(RAW_VEHICLES.map((v) => v.id));

export const VEHICLE_REGISTRY = Object.freeze(
  Object.fromEntries(
    RAW_VEHICLES.map((v) => {
      const variants = [...(v.paintVariants || [v.bodyColor])];
      const topdownUrls = variants.map((_, idx) => `./assets/vehicles/topdown/${v.id}_v${idx}.webp`);
      return [
        v.id,
        Object.freeze({
          ...v,
          glbFile: `${v.id}.glb`,
          url: `./assets/models/vehicles/${v.id}.glb`,
          previewUrl: `./assets/vehicles/${v.id}.webp`,
          topdownUrl: topdownUrls[0],
          topdownUrls: Object.freeze(topdownUrls),
          rotationYOffset: v.rotationYOffset ?? 0,
          scaleMultiplier: v.scaleMultiplier ?? 1.0,
          yOffset: v.yOffset ?? 0,
          label: v.name,
          subtitle: `${v.category} · ${v.steps} Schr. · Alarm ${v.stealDifficulty}`,
          paintMaterialNames: Object.freeze([...(v.paintMaterialNames || [])]),
          paintVariants: Object.freeze(variants),
        }),
      ];
    })
  )
);

export const TOPDOWN_VEHICLE_MANIFEST = Object.freeze(
  VEHICLE_ORDER.flatMap((id) => {
    const v = VEHICLE_REGISTRY[id];
    return v.paintVariants.map((color, variantIndex) =>
      Object.freeze({
        id,
        variantIndex,
        color,
        accentColor: v.accentColor,
        url: v.topdownUrls[variantIndex],
        lengthM: v.targetLength,
        widthM: v.targetWidth,
      })
    );
  })
);

export const VEHICLE_CATALOG = Object.freeze({
  foot: FOOT_SPEC,
  ...VEHICLE_REGISTRY,
});

export const CAR_MODEL_CONFIGS = Object.freeze(
  Object.fromEntries(
    VEHICLE_ORDER.map((id) => {
      const v = VEHICLE_REGISTRY[id];
      return [
        id,
        {
          id: v.id,
          url: v.url,
          previewUrl: v.previewUrl,
          topdownUrl: v.topdownUrl,
          topdownUrls: v.topdownUrls,
          targetLength: v.targetLength,
          targetWidth: v.targetWidth,
          rotationYOffset: v.rotationYOffset,
          scaleMultiplier: v.scaleMultiplier,
          yOffset: v.yOffset,
          label: v.name,
          subtitle: v.subtitle,
          paintMaterialNames: v.paintMaterialNames,
          paintVariants: v.paintVariants,
        },
      ];
    })
  )
);

const FOOT_PREVIEW_SVG =
  'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20160%2090%22%3E%3Crect%20width%3D%22160%22%20height%3D%2290%22%20fill%3D%22%231e293b%22%2F%3E%3Ctext%20x%3D%2280%22%20y%3D%2256%22%20font-size%3D%2242%22%20text-anchor%3D%22middle%22%3E%F0%9F%91%9F%3C%2Ftext%3E%3C%2Fsvg%3E';

export const VEHICLE_PREVIEW_URLS = Object.freeze({
  foot: FOOT_PREVIEW_SVG,
  ...Object.fromEntries(VEHICLE_ORDER.map((id) => [id, VEHICLE_REGISTRY[id].previewUrl])),
});

export const LEGACY_VEHICLE_FALLBACK_MAP = Object.freeze({
  foot: 'foot',
  fahrrad: 'suzuki_carry',
  go_kart: 'mini_jcw',
  opel_corsa_b: 'renault_logan',
  fiat_panda: 'fiat_punto_gt',
  vw_golf_3: 'vw_golf_gti',
  mazda_mx5: 'mazda_rx7_fd',
  vw_eos: 'hyundai_pony',
  bmw_e36: 'bmw_e36_m3',
  jaguar_xe: 'jaguar_project_xe',
  jaguar_xe_2020: 'jaguar_project_xe',
  ford_mustang: 'mustang_fastback',
  dodge_challenger: 'hotrod',
  porsche_911: 'porsche_gt3_rs',
  lotus_esprit_v8: 'bmw_e38_cyber',
  audi_etron_gt_rs: 'jaguar_project_xe',
  jaguar_ftype: 'jaguar_xe_sv_p8',
  ferrari_testarossa: 'mazda_rx7_fd',
  lamborghini_diablo: 'lamborghini_diablo_sv',
  ferrari_f40: 'hoonicorn_v2',
  police: 'bmw_e36_m3',
});

export function resolveValidVehicleId(id, fallback = 'foot') {
  if (!id) return fallback;
  if (id === 'foot') return 'foot';
  if (VEHICLE_REGISTRY[id]) return id;
  const mapped = LEGACY_VEHICLE_FALLBACK_MAP[id];
  if (mapped && (mapped === 'foot' || VEHICLE_REGISTRY[mapped])) return mapped;
  return fallback;
}

export function resolveVehicleVariantIndex(id, bodyColor = null, variantIndex = null) {
  const validId = resolveValidVehicleId(id, 'renault_logan');
  const spec = VEHICLE_REGISTRY[validId];
  if (!spec) return 0;
  const variants = spec.paintVariants || [spec.bodyColor];
  if (Number.isInteger(variantIndex) && variantIndex >= 0 && variantIndex < variants.length) {
    return variantIndex;
  }
  if (bodyColor) {
    const norm = String(bodyColor).trim().toLowerCase();
    const idx = variants.findIndex((c) => String(c).trim().toLowerCase() === norm);
    if (idx >= 0) return idx;
  }
  return 0;
}

export function getVehicleTopdownSpriteUrl(id, variantIndex = 0, bodyColor = null) {
  const validId = resolveValidVehicleId(id, 'renault_logan');
  const spec = VEHICLE_REGISTRY[validId];
  if (!spec) return './assets/vehicles/topdown/renault_logan_v0.webp';
  const idx = resolveVehicleVariantIndex(validId, bodyColor, variantIndex);
  return spec.topdownUrls[idx] || spec.topdownUrl;
}

const _topdownImgCache = new Map();

export function getTopdownVehicleImage(id, { variantIndex = null, bodyColor = null } = {}) {
  if (typeof Image === 'undefined') return null;
  const url = getVehicleTopdownSpriteUrl(id, variantIndex, bodyColor);
  let entry = _topdownImgCache.get(url);
  if (!entry) {
    const img = new Image();
    entry = { img, loaded: false, errored: false };
    img.onload = () => {
      entry.loaded = true;
    };
    img.onerror = () => {
      entry.errored = true;
    };
    img.src = url;
    _topdownImgCache.set(url, entry);
  }
  return entry.loaded && !entry.errored ? entry.img : null;
}

export function preloadAllTopdownVehicleSprites() {
  if (typeof Image === 'undefined') return;
  for (const item of TOPDOWN_VEHICLE_MANIFEST) {
    getTopdownVehicleImage(item.id, { variantIndex: item.variantIndex });
  }
}

/**
 * Picks `count` (default 4) randomly rotating distinct vehicles from the 22 active models
 * for the monthly dealership Buy / Steal offer.
 */
export function pickMonthlyVehicleRotation(count = 4, excludeId = null, rng = Math.random) {
  const cleanCount = Math.max(1, Math.min(VEHICLE_ORDER.length, Math.floor(Number(count) || 4)));
  const resolvedExclude = excludeId && excludeId !== 'foot' ? resolveValidVehicleId(excludeId, null) : null;
  const pool = VEHICLE_ORDER.filter((id) => id !== resolvedExclude);
  const working = pool.length >= cleanCount ? [...pool] : [...VEHICLE_ORDER];
  for (let i = working.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = working[i];
    working[i] = working[j];
    working[j] = tmp;
  }
  return working.slice(0, cleanCount).sort((a, b) => (VEHICLE_REGISTRY[a].price || 0) - (VEHICLE_REGISTRY[b].price || 0));
}

const TOTAL_TRAFFIC_WEIGHT = VEHICLE_ORDER.reduce(
  (sum, id) => sum + (VEHICLE_REGISTRY[id].trafficWeight || 0),
  0
);

export function pickWeightedTrafficSpec(rng = Math.random) {
  let r = rng() * TOTAL_TRAFFIC_WEIGHT;
  let pickedId = VEHICLE_ORDER[0];
  for (let i = 0; i < VEHICLE_ORDER.length; i++) {
    const id = VEHICLE_ORDER[i];
    r -= VEHICLE_REGISTRY[id].trafficWeight || 0;
    if (r <= 0) {
      pickedId = id;
      break;
    }
  }
  const spec = VEHICLE_REGISTRY[pickedId];
  const variants = spec.paintVariants || [spec.bodyColor];
  const variantIndex = Math.floor(rng() * variants.length) % variants.length;
  const bodyColor = variants[variantIndex] || spec.bodyColor;
  return {
    id: spec.id,
    vehicleId: spec.id,
    vehicleIdForHijack: spec.id,
    kind: spec.trafficClass || 'sedan',
    color: bodyColor,
    bodyColor,
    accentColor: spec.accentColor,
    variantIndex,
    citySpeed: spec.citySpeed,
    highwaySpeed: spec.highwaySpeed,
    vehicleLengthM: spec.targetLength,
    vehicleWidthM: spec.targetWidth,
  };
}
