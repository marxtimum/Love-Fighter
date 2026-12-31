// Project Love Fighter v1.4 – 20-Member Gang Pool, Real Retro Pop-Art Portraits, Roster Helpers & 6-Location Rotation
import { GANG_PORTRAITS } from '../assets/gangPortraits.js';

function svgDataUri(svg) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

function makePortrait({ bg1, bg2, skin, hair, outfit, accent, emoji, name, extraSvg = '' }) {
  return svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bg1}"/>
      <stop offset="100%" stop-color="${bg2}"/>
    </linearGradient>
    <pattern id="d" width="10" height="10" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1.4" fill="rgba(15,23,42,0.18)"/>
    </pattern>
  </defs>
  <rect width="120" height="120" rx="14" fill="url(#g)"/>
  <rect width="120" height="120" rx="14" fill="url(#d)"/>
  <!-- shoulders -->
  <path d="M16,120 C20,84 100,84 104,120 Z" fill="${outfit}" stroke="#0f172a" stroke-width="5"/>
  <!-- neck -->
  <rect x="50" y="72" width="20" height="18" rx="4" fill="${skin}" stroke="#0f172a" stroke-width="4"/>
  <!-- head -->
  <circle cx="60" cy="54" r="26" fill="${skin}" stroke="#0f172a" stroke-width="5"/>
  <!-- hair base -->
  <path d="M34,52 C34,26 86,26 86,52 C80,38 40,38 34,52 Z" fill="${hair}" stroke="#0f172a" stroke-width="3.5"/>
  <!-- eyes -->
  <circle cx="50" cy="54" r="3.2" fill="#0f172a"/>
  <circle cx="70" cy="54" r="3.2" fill="#0f172a"/>
  <path d="M51,66 Q60,72 69,66" fill="none" stroke="#0f172a" stroke-width="3.2" stroke-linecap="round"/>
  ${extraSvg}
  <rect x="4" y="4" width="112" height="112" rx="12" fill="none" stroke="#0f172a" stroke-width="5"/>
  <rect x="8" y="92" width="104" height="20" rx="5" fill="#0f172a" stroke="${accent}" stroke-width="1.8"/>
  <text x="60" y="106" text-anchor="middle" font-family="Bangers, Impact, sans-serif" font-size="11.5" letter-spacing="0.8" fill="#fef08a">${name}</text>
  <text x="98" y="24" text-anchor="middle" font-size="16">${emoji}</text>
</svg>`);
}

export const GANG_CATALOG = {
  // ===== 6 LEGACY CLASSICS (IDs preserved for full backwards compatibility) =====
  kneipenschlaeger: {
    id: 'kneipenschlaeger',
    name: 'Brecher-Berti',
    shortName: 'Berti',
    emoji: '🍺',
    price: 590,
    startWeapon: 'schlagring',
    kraft: 68,
    hirn: 36,
    charme: 40,
    maxHp: 115,
    combatBonus: 20,
    ability: 'Kneipen-Schwinger (+15 % Nahkampf)',
    homeLocation: 'hafenpub',
    isLegacy: true,
    spriteStyle: { shirt: '#b45309', pants: '#1e293b', skin: '#eab676', hair: '#78350f', accessory: 'cap' },
    portrait: makePortrait({ bg1: '#f59e0b', bg2: '#78350f', skin: '#eab676', hair: '#451a03', outfit: '#b45309', accent: '#fde047', emoji: '🍺', name: 'BRECHER-BERTI', extraSvg: `<rect x="44" y="60" width="32" height="7" rx="3" fill="#451a03"/>` }),
  },
  tuersteher: {
    id: 'tuersteher',
    name: 'Eisen-Igor',
    shortName: 'Igor',
    emoji: '🥊',
    price: 980,
    startWeapon: 'klappstuhl',
    kraft: 82,
    hirn: 42,
    charme: 34,
    maxHp: 145,
    combatBonus: 30,
    ability: 'Kugelfang (+30 Max-HP & Deckung)',
    homeLocation: 'hafenpub',
    isLegacy: true,
    spriteStyle: { shirt: '#111827', pants: '#0f172a', skin: '#f1c27d', hair: '#1e293b', accessory: 'shades' },
    portrait: makePortrait({ bg1: '#334155', bg2: '#0f172a', skin: '#f1c27d', hair: '#0f172a', outfit: '#111827', accent: '#ef4444', emoji: '🥊', name: 'EISEN-IGOR', extraSvg: `<rect x="42" y="49" width="15" height="9" rx="2" fill="#0f172a"/><rect x="63" y="49" width="15" height="9" rx="2" fill="#0f172a"/><line x1="57" y1="53" x2="63" y2="53" stroke="#0f172a" stroke-width="3"/>` }),
  },
  fluchtfahrer: {
    id: 'fluchtfahrer',
    name: 'Zündschloss-Zoran',
    shortName: 'Zoran',
    emoji: '🔧',
    price: 1080,
    startWeapon: 'pistole',
    kraft: 58,
    hirn: 68,
    charme: 55,
    maxHp: 105,
    combatBonus: 15,
    ability: 'Flucht- & Autoklau-Profi',
    homeLocation: 'hafenpub',
    isLegacy: true,
    spriteStyle: { shirt: '#0369a1', pants: '#1e293b', skin: '#d9a066', hair: '#0f172a', accessory: 'bandana' },
    portrait: makePortrait({ bg1: '#0284c7', bg2: '#172554', skin: '#d9a066', hair: '#0f172a', outfit: '#0369a1', accent: '#38bdf8', emoji: '🔧', name: 'ZORAN', extraSvg: `<rect x="36" y="34" width="48" height="8" rx="3" fill="#ef4444" stroke="#0f172a" stroke-width="2"/>` }),
  },
  danny_chris: {
    id: 'danny_chris',
    name: 'Danny & Chris',
    shortName: 'Danny',
    emoji: '🎧',
    price: 540,
    startWeapon: 'paintball',
    kraft: 52,
    hirn: 64,
    charme: 70,
    maxHp: 100,
    combatBonus: 15,
    ability: 'Umzugs-Boost & Paintball-Support',
    homeLocation: 'festival',
    isLegacy: true,
    portraitKey: 'danny',
    spriteStyle: { shirt: '#7c3aed', pants: '#1e293b', skin: '#f5cba7', hair: '#451a03', accessory: 'headphones' },
    portrait: makePortrait({ bg1: '#7c3aed', bg2: '#312e81', skin: '#f5cba7', hair: '#451a03', outfit: '#6d28d9', accent: '#4ade80', emoji: '🎧', name: 'DANNY & CHRIS', extraSvg: `<path d="M32,52 C32,20 88,20 88,52" fill="none" stroke="#22d3ee" stroke-width="5"/><rect x="28" y="46" width="9" height="18" rx="4" fill="#22d3ee" stroke="#0f172a" stroke-width="2"/><rect x="83" y="46" width="9" height="18" rx="4" fill="#22d3ee" stroke="#0f172a" stroke-width="2"/>` }),
  },
  soso: {
    id: 'soso',
    name: 'Soso',
    shortName: 'Soso',
    emoji: '🗣️',
    price: 640,
    startWeapon: 'handtasche',
    kraft: 44,
    hirn: 72,
    charme: 92,
    maxHp: 95,
    combatBonus: 12,
    ability: 'Charme-Offensive: Lenkt Kontrollen & Gegner geschickt ab!',
    homeLocation: 'festival',
    isLegacy: true,
    portraitKey: 'soso',
    spriteStyle: { shirt: '#ec4899', pants: '#312e81', skin: '#f5cba7', hair: '#581c87', accessory: 'sunglasses_pink' },
    portrait: makePortrait({ bg1: '#ec4899', bg2: '#831843', skin: '#f5cba7', hair: '#78350f', outfit: '#db2777', accent: '#fde047', emoji: '🗣️', name: 'SOSO', extraSvg: `<path d="M32,48 Q26,76 38,80" fill="#78350f" stroke="#0f172a" stroke-width="2"/><path d="M88,48 Q94,76 82,80" fill="#78350f" stroke="#0f172a" stroke-width="2"/>` }),
  },
  patrick: {
    id: 'patrick',
    name: 'Patrick',
    shortName: 'Patrick',
    emoji: '🍻',
    price: 850,
    startWeapon: 'verbogene_schrotflinte',
    kraft: 64,
    hirn: 56,
    charme: 82,
    maxHp: 112,
    combatBonus: 22,
    ability: 'Loyaler Freund (+22 Kampfkraft)',
    homeLocation: 'hafenpub',
    isLegacy: true,
    portraitKey: 'patrick',
    spriteStyle: { shirt: '#16a34a', pants: '#1e293b', skin: '#f5cba7', hair: '#78350f', accessory: 'cap' },
    portrait: makePortrait({ bg1: '#16a34a', bg2: '#14532d', skin: '#f5cba7', hair: '#78350f', outfit: '#15803d', accent: '#fde047', emoji: '🍻', name: 'PATRICK' }),
  },

  // ===== 14 NEW POP-CULTURE ICONS =====
  harley_quinn: {
    id: 'harley_quinn',
    name: 'Harley Quinn',
    shortName: 'Harley',
    emoji: '🃏',
    price: 1240,
    startWeapon: 'holzhammer',
    kraft: 74,
    hirn: 58,
    charme: 86,
    maxHp: 115,
    combatBonus: 28,
    ability: 'Chaos-Crit (+25 % Crit-Chance)',
    spriteStyle: { shirt: '#ec4899', pants: '#1d4ed8', skin: '#fef2f2', hair: '#fde047', accessory: 'harley_pigtails' },
    portrait: makePortrait({ bg1: '#ef4444', bg2: '#2563eb', skin: '#fff1f2', hair: '#fde047', outfit: '#ec4899', accent: '#fde047', emoji: '🃏', name: 'HARLEY QUINN', extraSvg: `<circle cx="30" cy="40" r="10" fill="#ef4444" stroke="#0f172a" stroke-width="3"/><circle cx="90" cy="40" r="10" fill="#2563eb" stroke="#0f172a" stroke-width="3"/><circle cx="48" cy="54" r="6" fill="none" stroke="#ef4444" stroke-width="2"/><circle cx="72" cy="54" r="6" fill="none" stroke="#2563eb" stroke-width="2"/>` }),
  },
  john_cena: {
    id: 'john_cena',
    name: 'John Cena',
    shortName: 'Cena',
    emoji: '💪',
    price: 1380,
    startWeapon: 'klappstuhl',
    kraft: 90,
    hirn: 52,
    charme: 76,
    maxHp: 155,
    combatBonus: 32,
    ability: 'You Can’t See Me (+20 % Ausweichen)',
    spriteStyle: { shirt: '#15803d', pants: '#1e3a8a', skin: '#e8be9e', hair: '#451a03', accessory: 'cena_cap' },
    portrait: makePortrait({ bg1: '#22c55e', bg2: '#14532d', skin: '#e8be9e', hair: '#451a03', outfit: '#15803d', accent: '#fde047', emoji: '💪', name: 'JOHN CENA', extraSvg: `<path d="M33,40 Q60,22 87,40 Z" fill="#f97316" stroke="#0f172a" stroke-width="3"/><rect x="33" y="38" width="54" height="7" rx="3" fill="#0f172a"/>` }),
  },
  john_wick: {
    id: 'john_wick',
    name: 'John Wick',
    shortName: 'Wick',
    emoji: '🕶️',
    price: 2150,
    startWeapon: 'schalldaempfer_pistol',
    kraft: 80,
    hirn: 88,
    charme: 74,
    maxHp: 130,
    combatBonus: 40,
    ability: 'Baba Yaga (+20 % Präzision & Doppel-Crit)',
    spriteStyle: { shirt: '#0f172a', pants: '#020617', skin: '#f1c27d', hair: '#0f172a', accessory: 'wick_suit' },
    portrait: makePortrait({ bg1: '#1e293b', bg2: '#020617', skin: '#f1c27d', hair: '#0f172a', outfit: '#0f172a', accent: '#fbbf24', emoji: '🕶️', name: 'JOHN WICK', extraSvg: `<path d="M30,44 Q28,72 36,76 M90,44 Q92,72 84,76" stroke="#0f172a" stroke-width="7" stroke-linecap="round"/><path d="M44,64 Q60,78 76,64" fill="none" stroke="#1e293b" stroke-width="6"/><polygon points="56,88 64,88 62,100 58,100" fill="#0f172a"/>` }),
  },
  cyber_arnie: {
    id: 'cyber_arnie',
    name: 'Cyber-Arnie',
    shortName: 'Arnie',
    emoji: '🤖',
    price: 1890,
    startWeapon: 'pump_schrotflinte',
    kraft: 94,
    hirn: 68,
    charme: 45,
    maxHp: 165,
    combatBonus: 38,
    ability: 'Chrom-Panzer (-25 % erlittener Schaden)',
    spriteStyle: { shirt: '#334155', pants: '#0f172a', skin: '#cbd5e1', hair: '#1e293b', accessory: 'terminator_eye' },
    portrait: makePortrait({ bg1: '#475569', bg2: '#0f172a', skin: '#d6d3d1', hair: '#1e293b', outfit: '#111827', accent: '#ef4444', emoji: '🤖', name: 'CYBER-ARNIE', extraSvg: `<rect x="40" y="48" width="18" height="10" rx="2" fill="#0f172a"/><rect x="62" y="48" width="18" height="10" rx="2" fill="#0f172a"/><circle cx="71" cy="53" r="3.5" fill="#ef4444"/>` }),
  },
  beatrix: {
    id: 'beatrix',
    name: 'Beatrix „Die Braut“',
    shortName: 'Beatrix',
    emoji: '⚔️',
    price: 1580,
    startWeapon: 'katana',
    kraft: 78,
    hirn: 74,
    charme: 68,
    maxHp: 120,
    combatBonus: 34,
    ability: 'Fünf-Punkt-Herzschlag (Klingen-Crit)',
    spriteStyle: { shirt: '#facc15', pants: '#eab308', skin: '#f5cba7', hair: '#fde047', accessory: 'beatrix_stripe' },
    portrait: makePortrait({ bg1: '#facc15', bg2: '#a16207', skin: '#f5cba7', hair: '#fef08a', outfit: '#eab308', accent: '#ef4444', emoji: '⚔️', name: 'BEATRIX', extraSvg: `<rect x="48" y="88" width="8" height="30" fill="#0f172a"/><rect x="64" y="88" width="8" height="30" fill="#0f172a"/>` }),
  },
  lara_croft: {
    id: 'lara_croft',
    name: 'Lara Croft',
    shortName: 'Lara',
    emoji: '🏹',
    price: 1480,
    startWeapon: 'dual_pistols',
    kraft: 70,
    hirn: 80,
    charme: 82,
    maxHp: 118,
    combatBonus: 30,
    ability: 'Schatzjägerin (+20 % Beutegeld)',
    spriteStyle: { shirt: '#0d9488', pants: '#78350f', skin: '#e8be9e', hair: '#451a03', accessory: 'lara_braid' },
    portrait: makePortrait({ bg1: '#0d9488', bg2: '#134e4a', skin: '#e8be9e', hair: '#451a03', outfit: '#14b8a6', accent: '#fde047', emoji: '🏹', name: 'LARA CROFT', extraSvg: `<line x1="84" y1="44" x2="94" y2="80" stroke="#451a03" stroke-width="8" stroke-linecap="round"/>` }),
  },
  chuck_norris: {
    id: 'chuck_norris',
    name: 'Chuck Norris',
    shortName: 'Chuck',
    emoji: '🤠',
    price: 2450,
    startWeapon: 'schlagring',
    kraft: 98,
    hirn: 76,
    charme: 70,
    maxHp: 170,
    combatBonus: 45,
    ability: 'Roundhouse-Konter (Schlägt hart zurück!)',
    spriteStyle: { shirt: '#1d4ed8', pants: '#1e3a8a', skin: '#e8be9e', hair: '#92400e', accessory: 'cowboy_hat' },
    portrait: makePortrait({ bg1: '#b45309', bg2: '#451a03', skin: '#e8be9e', hair: '#92400e', outfit: '#1e40af', accent: '#fde047', emoji: '🤠', name: 'CHUCK NORRIS', extraSvg: `<ellipse cx="60" cy="30" rx="34" ry="8" fill="#78350f" stroke="#0f172a" stroke-width="3"/><path d="M40,28 L46,12 L74,12 L80,28 Z" fill="#92400e" stroke="#0f172a" stroke-width="3"/><path d="M40,62 Q60,82 80,62" fill="#92400e" stroke="#0f172a" stroke-width="2.5"/>` }),
  },
  ba_baracus: {
    id: 'ba_baracus',
    name: 'B.A. Baracus',
    shortName: 'B.A.',
    emoji: '🚐',
    price: 1420,
    startWeapon: 'sturmgewehr',
    kraft: 88,
    hirn: 60,
    charme: 58,
    maxHp: 148,
    combatBonus: 31,
    ability: 'Schrauber-A-Team (Flucht- & Auto-Boost)',
    spriteStyle: { shirt: '#111827', pants: '#1e3a8a', skin: '#8d5524', hair: '#0f172a', accessory: 'mohawk' },
    portrait: makePortrait({ bg1: '#374151', bg2: '#111827', skin: '#8d5524', hair: '#0f172a', outfit: '#1f2937', accent: '#facc15', emoji: '🚐', name: 'B.A. BARACUS', extraSvg: `<rect x="52" y="18" width="16" height="16" rx="4" fill="#0f172a"/><path d="M42,84 Q60,104 78,84" fill="none" stroke="#facc15" stroke-width="5"/><path d="M44,89 Q60,110 76,89" fill="none" stroke="#fde047" stroke-width="4"/>` }),
  },
  rambo: {
    id: 'rambo',
    name: 'Rambo',
    shortName: 'Rambo',
    emoji: '🔥',
    price: 1790,
    startWeapon: 'tommy_gun',
    kraft: 90,
    hirn: 64,
    charme: 42,
    maxHp: 145,
    combatBonus: 36,
    ability: 'Dauerfeuer-Wut (+1 Extra-Projektil)',
    spriteStyle: { shirt: '#4d7c0f', pants: '#14532d', skin: '#d9a066', hair: '#0f172a', accessory: 'red_headband' },
    portrait: makePortrait({ bg1: '#166534', bg2: '#1c1917', skin: '#d9a066', hair: '#0f172a', outfit: '#3f6212', accent: '#ef4444', emoji: '🔥', name: 'RAMBO', extraSvg: `<rect x="33" y="36" width="54" height="9" rx="2" fill="#dc2626" stroke="#0f172a" stroke-width="2.5"/><path d="M84,40 L102,48" stroke="#dc2626" stroke-width="6" stroke-linecap="round"/>` }),
  },
  bud_spencer: {
    id: 'bud_spencer',
    name: 'Bud Spencer',
    shortName: 'Bud',
    emoji: '👊',
    price: 1320,
    startWeapon: 'holzhammer',
    kraft: 92,
    hirn: 54,
    charme: 76,
    maxHp: 162,
    combatBonus: 33,
    ability: 'Dampfhammer-Schelle (Betäubung!)',
    spriteStyle: { shirt: '#b45309', pants: '#3b82f6', skin: '#e8be9e', hair: '#451a03', accessory: 'full_beard' },
    portrait: makePortrait({ bg1: '#d97706', bg2: '#7c2d12', skin: '#e8be9e', hair: '#451a03', outfit: '#92400e', accent: '#fde047', emoji: '👊', name: 'BUD SPENCER', extraSvg: `<path d="M36,58 Q60,88 84,58 L80,76 Q60,86 40,76 Z" fill="#451a03" stroke="#0f172a" stroke-width="2"/>` }),
  },
  wednesday: {
    id: 'wednesday',
    name: 'Wednesday',
    shortName: 'Wednesday',
    emoji: '🕷️',
    price: 1180,
    startWeapon: 'taser',
    kraft: 48,
    hirn: 86,
    charme: 62,
    maxHp: 100,
    combatBonus: 26,
    ability: 'Eiskalter Schock (+Stun-Chance)',
    spriteStyle: { shirt: '#0f172a', pants: '#020617', skin: '#f8fafc', hair: '#020617', accessory: 'wednesday_braids' },
    portrait: makePortrait({ bg1: '#4c1d95', bg2: '#0f172a', skin: '#f8fafc', hair: '#020617', outfit: '#0f172a', accent: '#c084fc', emoji: '🕷️', name: 'WEDNESDAY', extraSvg: `<rect x="29" y="52" width="7" height="34" rx="3" fill="#020617"/><rect x="84" y="52" width="7" height="34" rx="3" fill="#020617"/><polygon points="48,86 60,96 72,86 60,90" fill="#f8fafc"/>` }),
  },
  heisenberg_jr: {
    id: 'heisenberg_jr',
    name: 'Heisenberg Jr.',
    shortName: 'Heisen-Jr',
    emoji: '🧪',
    price: 1690,
    startWeapon: 'flammenwerfer',
    kraft: 58,
    hirn: 92,
    charme: 52,
    maxHp: 112,
    combatBonus: 34,
    ability: '99,1 % Chemie-AoE (+Flächenschaden)',
    spriteStyle: { shirt: '#facc15', pants: '#ca8a04', skin: '#f1c27d', hair: '#1e293b', accessory: 'heisenberg_hat' },
    portrait: makePortrait({ bg1: '#0284c7', bg2: '#0f172a', skin: '#f1c27d', hair: '#451a03', outfit: '#eab308', accent: '#38bdf8', emoji: '🧪', name: 'HEISENBERG JR', extraSvg: `<ellipse cx="60" cy="30" rx="30" ry="6" fill="#0f172a"/><rect x="42" y="14" width="36" height="16" rx="4" fill="#1e293b" stroke="#0f172a" stroke-width="2.5"/><rect x="42" y="48" width="16" height="10" rx="2" fill="none" stroke="#0f172a" stroke-width="3"/><rect x="62" y="48" width="16" height="10" rx="2" fill="none" stroke="#0f172a" stroke-width="3"/>` }),
  },
  wade: {
    id: 'wade',
    name: 'Wade (Rot-Maske)',
    shortName: 'Wade',
    emoji: '🌮',
    price: 1640,
    startWeapon: 'katana',
    kraft: 78,
    hirn: 72,
    charme: 84,
    maxHp: 132,
    combatBonus: 35,
    ability: 'Heilfaktor (+10 HP jede Kampfrunde)',
    spriteStyle: { shirt: '#dc2626', pants: '#991b1b', skin: '#dc2626', hair: '#0f172a', accessory: 'wade_mask' },
    portrait: makePortrait({ bg1: '#dc2626', bg2: '#1e293b', skin: '#dc2626', hair: '#dc2626', outfit: '#991b1b', accent: '#fde047', emoji: '🌮', name: 'WADE', extraSvg: `<ellipse cx="48" cy="52" rx="10" ry="7" fill="#0f172a"/><ellipse cx="72" cy="52" rx="10" ry="7" fill="#0f172a"/><ellipse cx="48" cy="52" rx="4" ry="2.5" fill="#f8fafc"/><ellipse cx="72" cy="52" rx="4" ry="2.5" fill="#f8fafc"/>` }),
  },
  furiosa: {
    id: 'furiosa',
    name: 'Furiosa',
    shortName: 'Furiosa',
    emoji: '🏜️',
    price: 1740,
    startWeapon: 'gewehr',
    kraft: 78,
    hirn: 84,
    charme: 62,
    maxHp: 126,
    combatBonus: 36,
    ability: 'Ödland-Scharfschützin: +15 % Fern-Schaden',
    spriteStyle: { shirt: '#44403c', pants: '#292524', skin: '#e8be9e', hair: '#1c1917', accessory: 'war_paint' },
    portrait: makePortrait({ bg1: '#ea580c', bg2: '#431407', skin: '#e8be9e', hair: '#1c1917', outfit: '#44403c', accent: '#facc15', emoji: '🏜️', name: 'FURIOSA', extraSvg: `<rect x="34" y="42" width="52" height="14" rx="4" fill="#1c1917" opacity="0.72"/><circle cx="50" cy="50" r="3.5" fill="#f8fafc"/><circle cx="70" cy="50" r="3.5" fill="#f8fafc"/>` }),
  },
  dark_magician_girl: {
    id: 'dark_magician_girl',
    name: 'Dunkles Magier-Mädchen',
    shortName: 'Magier-Mädchen',
    emoji: '🪄',
    price: 1850,
    startWeapon: 'taser',
    kraft: 74,
    hirn: 88,
    charme: 94,
    maxHp: 124,
    combatBonus: 37,
    ability: 'Schwarze-Magie-Salve: +25 % Krit- & Zauberschaden',
    npcModelKey: 'npc_dark_magician_girl',
    spriteStyle: { shirt: '#38bdf8', pants: '#ec4899', skin: '#fde8d7', hair: '#fde047', accessory: 'mage_hat' },
    portrait: './assets/portraits/gang_dark_magician_girl.jpg',
  },
  yugi_muto: {
    id: 'yugi_muto',
    name: 'Yugi Muto',
    shortName: 'Yugi',
    emoji: '🃏',
    price: 1920,
    startWeapon: 'dual_pistols',
    kraft: 68,
    hirn: 96,
    charme: 82,
    maxHp: 118,
    combatBonus: 39,
    ability: 'Herz der Karten: Taktik-Crit & +20 % Beutegeld',
    npcModelKey: 'npc_yugi_muto',
    spriteStyle: { shirt: '#1e1b4b', pants: '#0f172a', skin: '#f5cba7', hair: '#be185d', accessory: 'millennium_puzzle' },
    portrait: './assets/portraits/gang_yugi_muto.jpg',
  },
  stewie_griffin: {
    id: 'stewie_griffin',
    name: 'Stewie Griffin',
    shortName: 'Stewie',
    emoji: '🔫',
    price: 1780,
    startWeapon: 'flammenwerfer',
    kraft: 66,
    hirn: 98,
    charme: 64,
    maxHp: 112,
    combatBonus: 38,
    ability: 'Weltherrschafts-Blaster: +30 % Tech- & Flächenschaden',
    npcModelKey: 'npc_stewie_griffin',
    spriteStyle: { shirt: '#facc15', pants: '#dc2626', skin: '#fbd5b5', hair: '#451a03', accessory: 'raygun_goggles' },
    portrait: './assets/portraits/gang_stewie_griffin.jpg',
  },
  peter_griffin: {
    id: 'peter_griffin',
    name: 'Peter Griffin',
    shortName: 'Peter',
    emoji: '🍻',
    price: 1460,
    startWeapon: 'klappstuhl',
    kraft: 93,
    hirn: 38,
    charme: 74,
    maxHp: 168,
    combatBonus: 34,
    ability: 'Riesen-Hahn-Prügelei: +35 Max-HP & Wucht-Konter',
    npcModelKey: 'npc_peter_griffin',
    spriteStyle: { shirt: '#f8fafc', pants: '#15803d', skin: '#f3c6a5', hair: '#78350f', accessory: 'round_glasses' },
    portrait: './assets/portraits/gang_peter_griffin.jpg',
  },
};

export const ALL_GANG_IDS = Object.keys(GANG_CATALOG);

// Replace SVG placeholders with real Retro Pop-Art JPEG portraits
for (const gid of ALL_GANG_IDS) {
  if (GANG_PORTRAITS[gid]) {
    GANG_CATALOG[gid].portrait = GANG_PORTRAITS[gid];
  }
}

export const RECRUIT_LOCATIONS = [
  'hafenpub',
  'festival',
  'mcfit',
  'schmuggel_bucht',
  'strand_waffen',
  'oktoberfest',
];

export const RECRUIT_LOCATION_LABELS = {
  hafenpub: '🍺 Hafen-Pub',
  festival: '🎪 Festival / Gleis 44',
  mcfit: '💪 McFit / Park',
  schmuggel_bucht: '🏝️ Schmuggel-Bucht',
  strand_waffen: '🏝️🔫 Strand-Waffen',
  oktoberfest: '🎡 Oktoberfest',
};

export function getGangPortrait(id, legacyPortraits) {
  const def = GANG_CATALOG[id];
  if (!def) return '';
  if (def.portraitKey && legacyPortraits && legacyPortraits[def.portraitKey]) {
    return legacyPortraits[def.portraitKey];
  }
  if (GANG_PORTRAITS[id]) {
    return GANG_PORTRAITS[id];
  }
  return def.portrait;
}

export function ensureGangRoster(player) {
  if (!player) return {};
  if (!Array.isArray(player.gangMembers)) player.gangMembers = [];
  if (!player.gangRoster || typeof player.gangRoster !== 'object') {
    player.gangRoster = {};
  }
  for (const id of player.gangMembers) {
    const def = GANG_CATALOG[id];
    if (!def) continue;
    if (!player.gangRoster[id]) {
      player.gangRoster[id] = {
        id,
        weaponId: def.startWeapon,
        kraft: def.kraft,
        hirn: def.hirn,
        charme: def.charme,
        maxHp: def.maxHp,
        kills: 0,
        activeSquad: true,
      };
    }
    // Guarantee start weapon is in player weapons inventory
    if (Array.isArray(player.weapons) && !player.weapons.includes(def.startWeapon)) {
      player.weapons.push(def.startWeapon);
    }
  }
  // Ensure max 4 in activeSquad by default
  const active = player.gangMembers.filter((id) => player.gangRoster[id]?.activeSquad);
  if (active.length === 0 && player.gangMembers.length > 0) {
    player.gangMembers.slice(0, 4).forEach((id) => {
      if (player.gangRoster[id]) player.gangRoster[id].activeSquad = true;
    });
  }
  return player.gangRoster;
}

export function hireGangMember(player, id) {
  const def = GANG_CATALOG[id];
  if (!def) return { ok: false, msg: 'Unbekanntes Gangmitglied.' };
  ensureGangRoster(player);
  if (player.gangMembers.includes(id)) {
    return { ok: false, msg: `${def.name} ist bereits in deiner Crew!` };
  }
  player.gangMembers.push(id);
  const currentActiveCount = player.gangMembers.filter((mid) => player.gangRoster[mid]?.activeSquad).length;
  player.gangRoster[id] = {
    id,
    weaponId: def.startWeapon,
    kraft: def.kraft,
    hirn: def.hirn,
    charme: def.charme,
    maxHp: def.maxHp,
    kills: 0,
    activeSquad: currentActiveCount < 4,
  };
  if (Array.isArray(player.weapons) && !player.weapons.includes(def.startWeapon)) {
    player.weapons.push(def.startWeapon);
  }
  return { ok: true, def, member: player.gangRoster[id] };
}

export function equipGangMemberWeapon(player, memberId, weaponId, weaponsCatalog) {
  ensureGangRoster(player);
  const entry = player.gangRoster[memberId];
  const def = GANG_CATALOG[memberId];
  const wpn = weaponsCatalog?.[weaponId];
  if (!entry || !def || !wpn) return { ok: false, msg: 'Mitglied oder Waffe nicht gefunden!' };
  if (entry.hirn < wpn.minHirn) {
    return {
      ok: false,
      msg: `${def.shortName} braucht 🧠 Hirn ${wpn.minHirn}+ für ${wpn.shortName} (aktuell: ${entry.hirn})! Schule an der TUM!`,
    };
  }
  if (Array.isArray(player.weapons) && !player.weapons.includes(weaponId)) {
    player.weapons.push(weaponId);
  }
  entry.weaponId = weaponId;
  return { ok: true, msg: `${wpn.emoji} ${def.shortName} trägt jetzt ${wpn.shortName}!` };
}

export function toggleSquadMember(player, memberId, maxSquad = 4) {
  ensureGangRoster(player);
  const entry = player.gangRoster[memberId];
  if (!entry) return { ok: false, msg: 'Nicht in deiner Crew.' };
  if (entry.activeSquad) {
    entry.activeSquad = false;
    return { ok: true, active: false, msg: `${GANG_CATALOG[memberId]?.shortName || memberId} in die Reserve versetzt.` };
  }
  const activeCount = player.gangMembers.filter((id) => player.gangRoster[id]?.activeSquad).length;
  if (activeCount >= maxSquad) {
    return { ok: false, active: false, msg: `Maximal ${maxSquad} aktive Begleiter! Nimm erst jemand anderen raus.` };
  }
  entry.activeSquad = true;
  return { ok: true, active: true, msg: `${GANG_CATALOG[memberId]?.shortName || memberId} steht in der Kampf-Aufstellung!` };
}

export function trainGangMember(player, memberId, stat, amount = 6) {
  ensureGangRoster(player);
  const entry = player.gangRoster[memberId];
  const def = GANG_CATALOG[memberId];
  if (!entry || !def) return { ok: false, msg: 'Mitglied nicht gefunden.' };
  if (stat === 'hirn') {
    entry.hirn = Math.min(110, entry.hirn + amount);
    return { ok: true, msg: `🧠 ${def.shortName}: Hirn +${amount} → jetzt ${entry.hirn}!` };
  }
  if (stat === 'kraft') {
    entry.kraft = Math.min(120, entry.kraft + amount);
    const hpBoost = Math.round(amount * 3);
    entry.maxHp = Math.min(260, entry.maxHp + hpBoost);
    return { ok: true, msg: `💪 ${def.shortName}: Kraft +${amount} (${entry.kraft}) & Max-HP +${hpBoost} (${entry.maxHp})!` };
  }
  entry.charme = Math.min(115, entry.charme + amount);
  return { ok: true, msg: `💗 ${def.shortName}: Charme +${amount} → jetzt ${entry.charme}!` };
}

export function getActiveSquad(player, maxCount = 4) {
  ensureGangRoster(player);
  const chosen = player.gangMembers
    .filter((id) => GANG_CATALOG[id] && player.gangRoster[id]?.activeSquad)
    .slice(0, maxCount);
  const list = chosen.length > 0 ? chosen : player.gangMembers.filter((id) => GANG_CATALOG[id]).slice(0, maxCount);
  return list.map((id) => ({
    ...GANG_CATALOG[id],
    ...player.gangRoster[id],
  }));
}

export function getGangCombatBonus(player) {
  if (!player || !Array.isArray(player.gangMembers)) return 0;
  let total = 0;
  for (const id of player.gangMembers) {
    const def = GANG_CATALOG[id];
    if (def) {
      total += def.combatBonus || 18;
    }
  }
  return total;
}

// Deterministic monthly rotation across the 6 recruiting locations
export function getLocationRecruits(buildingId, roundMonth = 1, player = null) {
  const idx = RECRUIT_LOCATIONS.indexOf(buildingId);
  if (idx < 0) return [];
  const month = Math.max(1, Math.floor(roundMonth || 1));
  const pool = Object.keys(GANG_CATALOG);
  const result = [];
  // Keep core classics available at their home location
  for (const id of pool) {
    if (GANG_CATALOG[id].homeLocation === buildingId && !result.includes(id) && result.length < 2) {
      result.push(id);
    }
  }
  // Rotate 2-3 new pop-culture icons per location each month
  const popPool = pool.filter((id) => !GANG_CATALOG[id].isLegacy);
  const shift = (month * 3 + idx * 5) % popPool.length;
  for (let i = 0; i < popPool.length && result.length < 4; i++) {
    const candidate = popPool[(shift + i * 2) % popPool.length];
    if (!result.includes(candidate)) {
      result.push(candidate);
    }
  }
  return result.map((id) => ({
    ...GANG_CATALOG[id],
    owned: !!player?.gangMembers?.includes(id),
  }));
}

export function getAllLocationRotations(roundMonth = 1, player = null) {
  return RECRUIT_LOCATIONS.map((locId) => ({
    locationId: locId,
    label: RECRUIT_LOCATION_LABELS[locId] || locId,
    recruits: getLocationRecruits(locId, roundMonth, player),
  }));
}
