// Project Love Fighter v1.1 – 24-Weapon Catalog with Pop-Art SVG Illustrations

function svgDataUri(svg) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

function popArtWeaponCard({ bg1, bg2, accent, burst, label, subLabel, drawing }) {
  return svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 160" width="240" height="160">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bg1}"/>
      <stop offset="100%" stop-color="${bg2}"/>
    </linearGradient>
    <pattern id="dots" width="12" height="12" patternUnits="userSpaceOnUse">
      <circle cx="3" cy="3" r="1.7" fill="rgba(15,23,42,0.18)"/>
    </pattern>
  </defs>
  <rect width="240" height="160" fill="url(#bg)"/>
  <rect width="240" height="160" fill="url(#dots)"/>
  <polygon points="120,10 144,44 190,26 170,66 216,80 170,96 188,136 142,118 120,150 98,118 52,136 70,96 24,80 70,66 50,26 96,44"
           fill="${burst}" stroke="#0f172a" stroke-width="3.5" opacity="0.92"/>
  <g transform="translate(0, -2)">
    ${drawing}
  </g>
  <rect x="6" y="6" width="228" height="148" rx="10" fill="none" stroke="#0f172a" stroke-width="6"/>
  <rect x="10" y="124" width="150" height="24" rx="5" fill="#0f172a" stroke="${accent}" stroke-width="2"/>
  <text x="18" y="141" font-family="Bangers, Impact, sans-serif" font-size="14" letter-spacing="1" fill="#fef08a">${label}</text>
  <rect x="166" y="14" width="60" height="20" rx="5" fill="${accent}" stroke="#0f172a" stroke-width="2.5"/>
  <text x="196" y="28" text-anchor="middle" font-family="monospace" font-weight="900" font-size="10.5" fill="#0f172a">${subLabel}</text>
</svg>`);
}

export const NEW_WEAPON_IMAGES = {
  handtasche: popArtWeaponCard({
    bg1: '#be185d', bg2: '#701a75', accent: '#fde047', burst: '#f472b6', label: 'LEDER-HANDTASCHE', subLabel: 'BONK!',
    drawing: `
      <path d="M88,68 C88,36 152,36 152,68" fill="none" stroke="#0f172a" stroke-width="11" stroke-linecap="round"/>
      <path d="M88,68 C88,40 152,40 152,68" fill="none" stroke="#92400e" stroke-width="6" stroke-linecap="round"/>
      <rect x="64" y="64" width="112" height="58" rx="12" fill="#78350f" stroke="#0f172a" stroke-width="5"/>
      <path d="M64,74 L120,96 L176,74" fill="#92400e" stroke="#0f172a" stroke-width="4"/>
      <rect x="110" y="88" width="20" height="16" rx="3" fill="#facc15" stroke="#0f172a" stroke-width="3"/>
      <text x="80" y="114" font-size="18" fill="#fde68a">Brick!</text>
      <circle cx="78" cy="76" r="3" fill="#fde047"/><circle cx="162" cy="76" r="3" fill="#fde047"/>
    `,
  }),
  nudelholz: popArtWeaponCard({
    bg1: '#d97706', bg2: '#78350f', accent: '#fef08a', burst: '#fbbf24', label: 'EICHEN-NUDELHOLZ', subLabel: 'WHACK!',
    drawing: `
      <g transform="rotate(-24 120 76)">
        <rect x="34" y="68" width="26" height="14" rx="6" fill="#b91c1c" stroke="#0f172a" stroke-width="4"/>
        <rect x="180" y="68" width="26" height="14" rx="6" fill="#b91c1c" stroke="#0f172a" stroke-width="4"/>
        <rect x="58" y="56" width="124" height="38" rx="10" fill="#fde68a" stroke="#0f172a" stroke-width="5"/>
        <line x1="74" y1="64" x2="168" y2="64" stroke="#d97706" stroke-width="3" opacity="0.6"/>
        <line x1="68" y1="84" x2="155" y2="84" stroke="#92400e" stroke-width="3" opacity="0.5"/>
      </g>
    `,
  }),
  gehstock: popArtWeaponCard({
    bg1: '#334155', bg2: '#0f172a', accent: '#38bdf8', burst: '#94a3b8', label: 'STAHL-GEHSTOCK', subLabel: 'ZACK!',
    drawing: `
      <g transform="rotate(-32 120 82)">
        <path d="M58,64 C40,64 40,94 60,94" fill="none" stroke="#0f172a" stroke-width="17" stroke-linecap="round"/>
        <path d="M58,64 C40,64 40,94 60,94" fill="none" stroke="#cbd5e1" stroke-width="9" stroke-linecap="round"/>
        <line x1="58" y1="64" x2="194" y2="64" stroke="#0f172a" stroke-width="17" stroke-linecap="round"/>
        <line x1="58" y1="64" x2="194" y2="64" stroke="#e2e8f0" stroke-width="9" stroke-linecap="round"/>
        <rect x="184" y="55" width="16" height="18" rx="3" fill="#ef4444" stroke="#0f172a" stroke-width="3.5"/>
        <line x1="78" y1="59" x2="90" y2="59" stroke="#facc15" stroke-width="5"/>
      </g>
    `,
  }),
  klappstuhl: popArtWeaponCard({
    bg1: '#dc2626', bg2: '#450a0a', accent: '#fde047', burst: '#fb923c', label: 'WWE-KLAPPSTUHL', subLabel: 'CLANG!',
    drawing: `
      <g transform="rotate(-14 120 78)">
        <line x1="80" y1="30" x2="72" y2="120" stroke="#0f172a" stroke-width="10" stroke-linecap="round"/>
        <line x1="80" y1="30" x2="72" y2="120" stroke="#cbd5e1" stroke-width="5" stroke-linecap="round"/>
        <line x1="158" y1="30" x2="168" y2="120" stroke="#0f172a" stroke-width="10" stroke-linecap="round"/>
        <line x1="158" y1="30" x2="168" y2="120" stroke="#cbd5e1" stroke-width="5" stroke-linecap="round"/>
        <rect x="78" y="34" width="82" height="32" rx="6" fill="#64748b" stroke="#0f172a" stroke-width="4.5"/>
        <rect x="72" y="76" width="96" height="18" rx="4" fill="#94a3b8" stroke="#0f172a" stroke-width="4.5"/>
        <line x1="92" y1="94" x2="148" y2="112" stroke="#0f172a" stroke-width="6"/>
        <line x1="148" y1="94" x2="92" y2="112" stroke="#0f172a" stroke-width="6"/>
      </g>
    `,
  }),
  holzhammer: popArtWeaponCard({
    bg1: '#ea580c', bg2: '#7c2d12', accent: '#fef08a', burst: '#fde047', label: 'BONK-3000 HAMMER', subLabel: 'POW!',
    drawing: `
      <g transform="rotate(-28 120 78)">
        <rect x="108" y="54" width="16" height="86" rx="5" fill="#d97706" stroke="#0f172a" stroke-width="4.5"/>
        <rect x="64" y="28" width="104" height="46" rx="10" fill="#dc2626" stroke="#0f172a" stroke-width="5.5"/>
        <rect x="64" y="28" width="18" height="46" rx="6" fill="#facc15" stroke="#0f172a" stroke-width="4"/>
        <rect x="150" y="28" width="18" height="46" rx="6" fill="#facc15" stroke="#0f172a" stroke-width="4"/>
        <text x="116" y="57" text-anchor="middle" font-family="Impact" font-size="16" fill="#fef08a">BONK!</text>
      </g>
    `,
  }),
  taser: popArtWeaponCard({
    bg1: '#0284c7', bg2: '#172554', accent: '#facc15', burst: '#38bdf8', label: 'ELEKTRO-TASER', subLabel: 'BZZT!',
    drawing: `
      <g transform="translate(-8, -4)">
        <rect x="52" y="54" width="96" height="34" rx="7" fill="#facc15" stroke="#0f172a" stroke-width="5"/>
        <rect x="58" y="84" width="32" height="38" rx="6" fill="#1e293b" stroke="#0f172a" stroke-width="4.5"/>
        <rect x="148" y="58" width="16" height="8" rx="2" fill="#94a3b8" stroke="#0f172a" stroke-width="3"/>
        <rect x="148" y="76" width="16" height="8" rx="2" fill="#94a3b8" stroke="#0f172a" stroke-width="3"/>
        <polyline points="164,62 184,48 176,70 206,56 188,82 212,78" fill="none" stroke="#fef08a" stroke-width="5" stroke-linejoin="round"/>
        <polyline points="164,62 184,48 176,70 206,56 188,82 212,78" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linejoin="round"/>
      </g>
    `,
  }),
  katana: popArtWeaponCard({
    bg1: '#eab308', bg2: '#713f12', accent: '#ef4444', burst: '#fef08a', label: 'HATTORI-KATANA', subLabel: 'SLICE!',
    drawing: `
      <g transform="rotate(-24 120 78)">
        <path d="M84,68 L216,58 L196,74 L84,78 Z" fill="#e2e8f0" stroke="#0f172a" stroke-width="4.5" stroke-linejoin="round"/>
        <line x1="90" y1="72" x2="200" y2="63" stroke="#ffffff" stroke-width="2.5"/>
        <rect x="76" y="54" width="10" height="38" rx="3" fill="#facc15" stroke="#0f172a" stroke-width="4"/>
        <rect x="28" y="65" width="48" height="16" rx="4" fill="#1e293b" stroke="#0f172a" stroke-width="4"/>
        <path d="M36,66 L44,80 M50,66 L58,80 M64,66 L72,80" stroke="#ef4444" stroke-width="3"/>
      </g>
    `,
  }),
  dual_pistols: popArtWeaponCard({
    bg1: '#0d9488', bg2: '#134e4a', accent: '#fde047', burst: '#5eead4', label: 'DUAL-PISTOLEN', subLabel: '2X!',
    drawing: `
      <g transform="translate(-26,-8) rotate(-14 100 72)">
        <rect x="52" y="52" width="76" height="22" rx="4" fill="#cbd5e1" stroke="#0f172a" stroke-width="4.5"/>
        <rect x="58" y="74" width="24" height="34" rx="5" fill="#1e293b" stroke="#0f172a" stroke-width="4"/>
      </g>
      <g transform="translate(26,12) rotate(14 140 72)">
        <rect x="112" y="52" width="76" height="22" rx="4" fill="#f8fafc" stroke="#0f172a" stroke-width="4.5"/>
        <rect x="158" y="74" width="24" height="34" rx="5" fill="#1e293b" stroke="#0f172a" stroke-width="4"/>
      </g>
    `,
  }),
  uzi: popArtWeaponCard({
    bg1: '#7c3aed', bg2: '#2e1065', accent: '#4ade80', burst: '#c084fc', label: 'SENDLING-UZI', subLabel: 'RATATA!',
    drawing: `
      <g transform="translate(0, -4)">
        <rect x="58" y="48" width="110" height="34" rx="5" fill="#334155" stroke="#0f172a" stroke-width="5"/>
        <rect x="168" y="56" width="32" height="12" rx="3" fill="#0f172a"/>
        <rect x="94" y="82" width="26" height="44" rx="4" fill="#475569" stroke="#0f172a" stroke-width="4.5"/>
        <rect x="98" y="106" width="18" height="24" rx="3" fill="#1e293b" stroke="#0f172a" stroke-width="3.5"/>
        <line x1="74" y1="60" x2="148" y2="60" stroke="#94a3b8" stroke-width="4"/>
        <polygon points="200,62 222,48 214,62 226,72 200,68" fill="#fef08a" stroke="#f97316" stroke-width="2"/>
      </g>
    `,
  }),
  tommy_gun: popArtWeaponCard({
    bg1: '#b45309', bg2: '#1c1917', accent: '#fde047', burst: '#f59e0b', label: 'TOMMY-GUN', subLabel: '1920s!',
    drawing: `
      <g transform="translate(-4, -2)">
        <polygon points="26,72 78,60 78,86 28,96" fill="#92400e" stroke="#0f172a" stroke-width="4.5"/>
        <rect x="76" y="54" width="102" height="24" rx="4" fill="#334155" stroke="#0f172a" stroke-width="4.5"/>
        <rect x="178" y="59" width="38" height="12" rx="2" fill="#1e293b" stroke="#0f172a" stroke-width="3.5"/>
        <circle cx="136" cy="96" r="24" fill="#475569" stroke="#0f172a" stroke-width="5"/>
        <circle cx="136" cy="96" r="10" fill="#94a3b8" stroke="#0f172a" stroke-width="3"/>
        <rect x="86" y="78" width="18" height="28" rx="4" fill="#78350f" stroke="#0f172a" stroke-width="4"/>
      </g>
    `,
  }),
  flammenwerfer: popArtWeaponCard({
    bg1: '#ef4444', bg2: '#7c2d12', accent: '#fde047', burst: '#fb923c', label: 'FLAMMENWERFER', subLabel: 'BBQ!',
    drawing: `
      <g transform="translate(-8, -2)">
        <rect x="38" y="64" width="44" height="52" rx="12" fill="#dc2626" stroke="#0f172a" stroke-width="5"/>
        <rect x="50" y="74" width="20" height="8" fill="#fef08a"/>
        <rect x="82" y="56" width="84" height="16" rx="4" fill="#475569" stroke="#0f172a" stroke-width="4.5"/>
        <rect x="92" y="72" width="18" height="26" rx="3" fill="#1e293b" stroke="#0f172a" stroke-width="4"/>
        <path d="M166,64 C188,36 218,46 226,64 C218,86 184,96 166,64 Z" fill="#f97316" stroke="#0f172a" stroke-width="3.5"/>
        <path d="M168,64 C184,48 202,54 208,64 C202,76 184,82 168,64 Z" fill="#fef08a"/>
      </g>
    `,
  }),
  minigun: popArtWeaponCard({
    bg1: '#b91c1c', bg2: '#0f172a', accent: '#fde047', burst: '#ef4444', label: 'MINIGUN BRZZT!', subLabel: 'JACKPOT',
    drawing: `
      <g transform="translate(-6, 0)">
        <rect x="36" y="50" width="66" height="46" rx="7" fill="#334155" stroke="#0f172a" stroke-width="5"/>
        <rect x="56" y="96" width="34" height="24" rx="4" fill="#f59e0b" stroke="#0f172a" stroke-width="4"/>
        <rect x="102" y="52" width="104" height="9" rx="3" fill="#94a3b8" stroke="#0f172a" stroke-width="3.5"/>
        <rect x="102" y="66" width="104" height="9" rx="3" fill="#cbd5e1" stroke="#0f172a" stroke-width="3.5"/>
        <rect x="102" y="80" width="104" height="9" rx="3" fill="#64748b" stroke="#0f172a" stroke-width="3.5"/>
        <rect x="166" y="48" width="14" height="46" rx="3" fill="#1e293b" stroke="#0f172a" stroke-width="3.5"/>
        <polygon points="206,70 232,48 220,70 234,90 206,76" fill="#fef08a" stroke="#f97316" stroke-width="3"/>
      </g>
    `,
  }),
  railgun: popArtWeaponCard({
    bg1: '#0ea5e9', bg2: '#1e1b4b', accent: '#22d3ee', burst: '#38bdf8', label: 'TUM-RAILGUN', subLabel: 'ZAP!!',
    drawing: `
      <g transform="translate(-4, 0)">
        <rect x="34" y="52" width="76" height="44" rx="6" fill="#1e293b" stroke="#0f172a" stroke-width="5"/>
        <rect x="110" y="48" width="104" height="14" rx="3" fill="#e2e8f0" stroke="#0f172a" stroke-width="4"/>
        <rect x="110" y="82" width="104" height="14" rx="3" fill="#e2e8f0" stroke="#0f172a" stroke-width="4"/>
        <rect x="108" y="64" width="114" height="16" rx="6" fill="#22d3ee" stroke="#0284c7" stroke-width="2.5"/>
        <line x1="112" y1="72" x2="230" y2="72" stroke="#ffffff" stroke-width="5"/>
        <circle cx="72" cy="74" r="11" fill="#22d3ee" stroke="#0f172a" stroke-width="3"/>
      </g>
    `,
  }),
  rpg: popArtWeaponCard({
    bg1: '#15803d', bg2: '#14532d', accent: '#fde047', burst: '#ef4444', label: 'PANZERFAUST RPG', subLabel: 'BOOM!',
    drawing: `
      <g transform="rotate(-14 120 76)">
        <rect x="28" y="62" width="146" height="22" rx="4" fill="#4d7c0f" stroke="#0f172a" stroke-width="5"/>
        <rect x="64" y="56" width="52" height="34" rx="6" fill="#92400e" stroke="#0f172a" stroke-width="4"/>
        <rect x="78" y="88" width="18" height="24" rx="4" fill="#1e293b" stroke="#0f172a" stroke-width="4"/>
        <polygon points="174,56 226,73 174,90 162,73" fill="#dc2626" stroke="#0f172a" stroke-width="5" stroke-linejoin="round"/>
        <polygon points="200,64 226,73 200,82" fill="#facc15"/>
      </g>
    `,
  }),
  schalldaempfer_pistol: popArtWeaponCard({
    bg1: '#0f172a', bg2: '#334155', accent: '#fbbf24', burst: '#64748b', label: 'BABA-YAGA 9MM', subLabel: 'PEW!',
    drawing: `
      <g transform="translate(-4, 0)">
        <rect x="46" y="52" width="84" height="24" rx="4" fill="#1e293b" stroke="#0f172a" stroke-width="4.5"/>
        <rect x="130" y="54" width="76" height="16" rx="4" fill="#475569" stroke="#0f172a" stroke-width="4.5"/>
        <rect x="52" y="76" width="26" height="40" rx="5" fill="#0f172a" stroke="#94a3b8" stroke-width="3"/>
        <circle cx="198" cy="62" r="5" fill="#fde047"/>
        <line x1="60" y1="58" x2="116" y2="58" stroke="#fbbf24" stroke-width="3"/>
      </g>
    `,
  }),
};

// Extra metadata merged onto existing 9 weapons
export const LEGACY_WEAPON_META = {
  faust: { range: 1, accuracyBonus: 12, aoeRadius: 0, tier: 'silly', shopPool: 'both', cooldown: 0.34, spread: 0.02, specialTag: 'Immer dabei' },
  schlagring: { range: 1, accuracyBonus: 10, aoeRadius: 0, tier: 'street', shopPool: 'both', cooldown: 0.32, spread: 0.02, specialTag: 'Nahkampf-Crit' },
  paintball: { range: 4, accuracyBonus: 6, aoeRadius: 0, tier: 'silly', shopPool: 'both', cooldown: 0.24, spread: 0.06, specialTag: '🎨 Bremst' },
  verbogene_schrotflinte: { range: 4, accuracyBonus: -14, aoeRadius: 0, tier: 'silly', shopPool: 'both', cooldown: 0.48, spread: 0.22, specialTag: '🪃 Bogenlauf' },
  pistole: { range: 5, accuracyBonus: 8, aoeRadius: 0, tier: 'street', shopPool: 'both', cooldown: 0.28, spread: 0.04, specialTag: 'Zuverlässig' },
  pump_schrotflinte: { range: 3, accuracyBonus: 2, aoeRadius: 0, tier: 'pro', shopPool: 'both', cooldown: 0.48, spread: 0.14, specialTag: '5er-Schrot' },
  jagd_schrotflinte: { range: 3, accuracyBonus: -2, aoeRadius: 0, tier: 'pro', shopPool: 'both', cooldown: 0.56, spread: 0.18, specialTag: '7er-Fächer' },
  sturmgewehr: { range: 5, accuracyBonus: 4, aoeRadius: 0, tier: 'heavy', shopPool: 'both', cooldown: 0.15, spread: 0.07, specialTag: '3er-Salve' },
  gewehr: { range: 6, accuracyBonus: 18, aoeRadius: 0, tier: 'heavy', shopPool: 'both', cooldown: 0.52, spread: 0.01, specialTag: '🎯 Scharfschütze' },
};

// 15 brand-new weapons
export const NEW_WEAPONS = {
  handtasche: {
    id: 'handtasche',
    name: 'Schwere Leder-Handtasche',
    shortName: 'Handtasche',
    emoji: '👜',
    price: 90,
    minHirn: 10,
    combatPower: 15,
    fireStyle: 'handbag',
    desc: 'Mit Backstein & Kleingeld gefüllt – Omas Klassiker!',
    range: 1,
    accuracyBonus: 10,
    aoeRadius: 0,
    tier: 'silly',
    shopPool: 'both',
    cooldown: 0.36,
    spread: 0.04,
    specialTag: '👜 Backstein-Bonk',
  },
  nudelholz: {
    id: 'nudelholz',
    name: 'Omas Eichen-Nudelholz',
    shortName: 'Nudelholz',
    emoji: '🥖',
    price: 120,
    minHirn: 12,
    combatPower: 19,
    fireStyle: 'club',
    desc: 'Küchen-Justiz aus massivem Eichenholz.',
    range: 1,
    accuracyBonus: 8,
    aoeRadius: 0,
    tier: 'silly',
    shopPool: 'both',
    cooldown: 0.34,
    spread: 0.04,
    specialTag: 'Beule!',
  },
  gehstock: {
    id: 'gehstock',
    name: 'Stahl-Gehstock „Kniebrecher“',
    shortName: 'Gehstock',
    emoji: '🦯',
    price: 160,
    minHirn: 15,
    combatPower: 22,
    fireStyle: 'club',
    desc: 'Großer Schwungbogen gegen vordringende Schläger.',
    range: 2,
    accuracyBonus: 6,
    aoeRadius: 0,
    tier: 'silly',
    shopPool: 'both',
    cooldown: 0.36,
    spread: 0.05,
    specialTag: 'Reichweite 2',
  },
  klappstuhl: {
    id: 'klappstuhl',
    name: 'WWE-Stahlklappstuhl',
    shortName: 'Klappstuhl',
    emoji: '🪑',
    price: 240,
    minHirn: 18,
    combatPower: 29,
    fireStyle: 'chair',
    desc: 'Clang! Direkt aus dem SmackDown-Ring entführt.',
    range: 1,
    accuracyBonus: 4,
    aoeRadius: 0,
    tier: 'silly',
    shopPool: 'viktor',
    cooldown: 0.42,
    spread: 0.05,
    specialTag: '🪑 Schock-Clang',
  },
  holzhammer: {
    id: 'holzhammer',
    name: 'Riesen-Holzhammer „Bonk 3000“',
    shortName: 'Holzhammer',
    emoji: '🔨',
    price: 340,
    minHirn: 24,
    combatPower: 38,
    fireStyle: 'mallet',
    desc: 'Cartoon-Wucht: drückt Gegner kurz platt!',
    range: 1,
    accuracyBonus: 2,
    aoeRadius: 0,
    tier: 'street',
    shopPool: 'both',
    cooldown: 0.44,
    spread: 0.05,
    specialTag: '🔨 Betäubt',
  },
  taser: {
    id: 'taser',
    name: 'Hochspannungs-Elektro-Taser',
    shortName: 'Elektro-Taser',
    emoji: '⚡',
    price: 420,
    minHirn: 32,
    combatPower: 36,
    fireStyle: 'taser',
    desc: 'Verpasst Gegnern einen Stromstoß und bremst sie aus!',
    range: 3,
    accuracyBonus: 10,
    aoeRadius: 0,
    tier: 'street',
    shopPool: 'both',
    cooldown: 0.38,
    spread: 0.04,
    specialTag: '⚡ Stun/Slow',
  },
  katana: {
    id: 'katana',
    name: 'Hattori-Hanzo-Katana',
    shortName: 'Katana',
    emoji: '⚔️',
    price: 690,
    minHirn: 48,
    combatPower: 62,
    fireStyle: 'katana',
    desc: 'Rasiermesserscharf mit enormer Crit-Chance!',
    range: 2,
    accuracyBonus: 14,
    aoeRadius: 0,
    tier: 'pro',
    shopPool: 'strand',
    cooldown: 0.28,
    spread: 0.02,
    specialTag: '⚔️ Hoher Crit',
  },
  dual_pistols: {
    id: 'dual_pistols',
    name: 'Dual-Desert-Pistolen (Akimbo)',
    shortName: 'Dual-Pistolen',
    emoji: '🔫',
    price: 760,
    minHirn: 50,
    combatPower: 60,
    fireStyle: 'dual_pistol',
    desc: 'Zwei Läufe gleichzeitig im Hollywood-Stil!',
    range: 5,
    accuracyBonus: 4,
    aoeRadius: 0,
    tier: 'pro',
    shopPool: 'strand',
    cooldown: 0.26,
    spread: 0.09,
    specialTag: '2× Schuss',
  },
  uzi: {
    id: 'uzi',
    name: 'Kompakt-Uzi „Sendling Spray“',
    shortName: 'Uzi',
    emoji: '💨',
    price: 840,
    minHirn: 52,
    combatPower: 64,
    fireStyle: 'uzi',
    desc: 'Extrem schnelles Dauerfeuer – streut bei wenig Hirn.',
    range: 4,
    accuracyBonus: -4,
    aoeRadius: 0,
    tier: 'pro',
    shopPool: 'both',
    cooldown: 0.12,
    spread: 0.14,
    specialTag: 'Dauerfeuer',
  },
  schalldaempfer_pistol: {
    id: 'schalldaempfer_pistol',
    name: 'Baba-Yaga Taktik-Pistole',
    shortName: 'Taktik-Pistole',
    emoji: '🕶️',
    price: 920,
    minHirn: 58,
    combatPower: 72,
    fireStyle: 'tactical_pistol',
    desc: 'Flüsterleise, +15 % Präzision für Profikiller!',
    range: 5,
    accuracyBonus: 15,
    aoeRadius: 0,
    tier: 'pro',
    shopPool: 'viktor',
    cooldown: 0.22,
    spread: 0.02,
    specialTag: '+15% Ziel',
  },
  tommy_gun: {
    id: 'tommy_gun',
    name: 'Al-Capone Tommy-Gun',
    shortName: 'Tommy-Gun',
    emoji: '🎩',
    price: 1150,
    minHirn: 64,
    combatPower: 78,
    fireStyle: 'tommy',
    desc: 'Trommelmagazin-Salve im echten Gangster-Look.',
    range: 5,
    accuracyBonus: -2,
    aoeRadius: 0,
    tier: 'heavy',
    shopPool: 'viktor',
    cooldown: 0.14,
    spread: 0.12,
    specialTag: 'Trommel-Salve',
  },
  flammenwerfer: {
    id: 'flammenwerfer',
    name: 'Strand-Flammenwerfer „BBQ Deluxe“',
    shortName: 'Flammenwerfer',
    emoji: '🔥',
    price: 1480,
    minHirn: 70,
    combatPower: 88,
    fireStyle: 'flamethrower',
    desc: 'Grillt Deckung und Nachbarfelder im Flammenkegel!',
    range: 3,
    accuracyBonus: 6,
    aoeRadius: 1,
    tier: 'absurd',
    shopPool: 'strand',
    cooldown: 0.2,
    spread: 0.18,
    specialTag: '🔥 AoE-Feuer',
  },
  minigun: {
    id: 'minigun',
    name: 'Rotations-Minigun „Brzzt-9000“',
    shortName: 'Minigun',
    emoji: '⚙️',
    price: 2150,
    minHirn: 78,
    combatPower: 112,
    fireStyle: 'minigun',
    desc: '5er-Kugelhagel! Streut bei niedrigem Hirn völlig wild!',
    range: 5,
    accuracyBonus: -12,
    aoeRadius: 0,
    tier: 'absurd',
    shopPool: 'strand',
    cooldown: 0.09,
    spread: 0.24,
    specialTag: '⚙️ 5er-Hagel',
  },
  railgun: {
    id: 'railgun',
    name: 'Elektromagnet-Railgun „TUM-Prototyp“',
    shortName: 'Railgun',
    emoji: '🛸',
    price: 2450,
    minHirn: 88,
    combatPower: 124,
    fireStyle: 'railgun',
    desc: 'Durchdringt Deckung und ganze Gegner-Reihen!',
    range: 6,
    accuracyBonus: 16,
    aoeRadius: 0,
    tier: 'absurd',
    shopPool: 'strand',
    cooldown: 0.58,
    spread: 0.01,
    specialTag: '🛸 Durchschlag',
  },
  rpg: {
    id: 'rpg',
    name: 'Panzerfaust / Raketenwerfer RPG-7',
    shortName: 'RPG-7',
    emoji: '🚀',
    price: 2680,
    minHirn: 82,
    combatPower: 132,
    fireStyle: 'rpg',
    desc: 'Gewaltige Explosion + Riesenkrater in Love Worms!',
    range: 6,
    accuracyBonus: -4,
    aoeRadius: 1,
    tier: 'absurd',
    shopPool: 'strand',
    cooldown: 0.72,
    spread: 0.1,
    specialTag: '🚀 AoE-BOOM',
  },
};

export const FULL_WEAPON_ORDER = [
  'faust',
  'handtasche',
  'nudelholz',
  'schlagring',
  'gehstock',
  'klappstuhl',
  'paintball',
  'holzhammer',
  'verbogene_schrotflinte',
  'taser',
  'pistole',
  'katana',
  'dual_pistols',
  'pump_schrotflinte',
  'uzi',
  'schalldaempfer_pistol',
  'jagd_schrotflinte',
  'tommy_gun',
  'sturmgewehr',
  'flammenwerfer',
  'gewehr',
  'minigun',
  'rpg',
  'railgun',
];

export function mergeWeaponsCatalog(legacyWeapons, legacyImages) {
  for (const [id, meta] of Object.entries(LEGACY_WEAPON_META)) {
    if (legacyWeapons[id]) {
      Object.assign(legacyWeapons[id], meta);
    }
  }
  for (const [id, def] of Object.entries(NEW_WEAPONS)) {
    legacyWeapons[id] = { ...def };
  }
  for (const [id, uri] of Object.entries(NEW_WEAPON_IMAGES)) {
    legacyImages[id] = uri;
  }
  return FULL_WEAPON_ORDER;
}

export function getShopWeapons(shopKind) {
  if (shopKind === 'strand_waffen') {
    return FULL_WEAPON_ORDER.filter((id) => {
      const def = NEW_WEAPONS[id];
      const pool = def ? def.shopPool : LEGACY_WEAPON_META[id]?.shopPool;
      return pool === 'strand' || pool === 'both';
    });
  }
  return FULL_WEAPON_ORDER.filter((id) => {
    const def = NEW_WEAPONS[id];
    const pool = def ? def.shopPool : LEGACY_WEAPON_META[id]?.shopPool;
    return pool === 'viktor' || pool === 'both';
  });
}

export function tierBadgeHtml(tier) {
  const labels = {
    silly: 'ALBERN',
    street: 'STRASSE',
    pro: 'PROFI',
    heavy: 'SCHWER',
    absurd: 'ESKALATION',
  };
  return `<span class="plf-tier-badge plf-tier-${tier || 'street'}">${labels[tier] || 'WAFFE'}</span>`;
}
