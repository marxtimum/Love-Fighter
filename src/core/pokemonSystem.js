// Project Love Fighter V2 – Gen-1 & Kult Pokémon System (21 Pokémon Catalog, Pop-Art Vector Sprites, Spawns, Perks & Box Modal)

import { mountComicStageShell } from '../ui/comicStageShell.js';

export const POKEMON_ORDER = [
  'bisasam',
  'glumanda',
  'schiggy',
  'pikachu',
  'pummeluff',
  'mauzi',
  'enton',
  'fukano',
  'abra',
  'machollo',
  'gengar',
  'evoli',
  'relaxo',
  'dratini',
  'vulpix',
  'flegmon',
  'tragosso',
  'lapras',
  'mew',
  'die_maus',
  'saskia',
  'brian_griffin',
  'spongebob',
];

export const POKEMON_CATALOG = {
  pikachu: {
    id: 'pikachu',
    dexNo: '#025',
    name: 'Pikachu',
    emoji: '⚡',
    type: 'Elektro',
    typeColor: '#facc15',
    accentColor: '#ef4444',
    hp: 95,
    atk: 26,
    range: 3.4,
    moveName: 'Donnerblitz',
    moveDesc: 'Starker Elektro-Treffer mit Betäubungs-Schock (Stun).',
    moveEffect: 'stun',
    cooldown: 3,
    buddyPerkDesc: '+15 % Initiative & Erstschlag-Tempo im Kampf',
    biomes: ['park', 'street'],
    catchDifficulty: 0.42,
    rarity: 'Ungewöhnlich',
  },
  schiggy: {
    id: 'schiggy',
    dexNo: '#007',
    name: 'Schiggy',
    emoji: '💧',
    type: 'Wasser',
    typeColor: '#38bdf8',
    accentColor: '#92400e',
    hp: 112,
    atk: 21,
    range: 3.1,
    moveName: 'Aquaknarre',
    moveDesc: 'Druckvoller Wasserstrahl + schützender Wasserschild.',
    moveEffect: 'shield_push',
    cooldown: 3,
    buddyPerkDesc: 'Startet jeden Kampf mit einem Schutzschild',
    biomes: ['water', 'beach'],
    catchDifficulty: 0.4,
    rarity: 'Ungewöhnlich',
  },
  gengar: {
    id: 'gengar',
    dexNo: '#094',
    name: 'Gengar',
    emoji: '👻',
    type: 'Geist',
    typeColor: '#9333ea',
    accentColor: '#ef4444',
    hp: 102,
    atk: 29,
    range: 3.2,
    moveName: 'Schattenstoß',
    moveDesc: 'Durchdringt Deckung und verwirrt den Gegner.',
    moveEffect: 'pierce_confuse',
    cooldown: 3,
    buddyPerkDesc: '+20 % Stealth-Bonus bei Flucht & Einbruch',
    biomes: ['night'],
    catchDifficulty: 0.68,
    rarity: 'Selten',
  },
  glumanda: {
    id: 'glumanda',
    dexNo: '#004',
    name: 'Glumanda',
    emoji: '🔥',
    type: 'Feuer',
    typeColor: '#f97316',
    accentColor: '#facc15',
    hp: 96,
    atk: 27,
    range: 2.9,
    moveName: 'Glut',
    moveDesc: 'Feuersalve mit brennendem Nachschaden über 2 Runden.',
    moveEffect: 'burn',
    cooldown: 2,
    buddyPerkDesc: '+20 % Brandschaden durch Feuer-Attacken',
    biomes: ['street', 'beach'],
    catchDifficulty: 0.46,
    rarity: 'Ungewöhnlich',
  },
  bisasam: {
    id: 'bisasam',
    dexNo: '#001',
    name: 'Bisasam',
    emoji: '🌿',
    type: 'Pflanze',
    typeColor: '#22c55e',
    accentColor: '#14b8a6',
    hp: 116,
    atk: 20,
    range: 3.0,
    moveName: 'Rankenhieb',
    moveDesc: 'Treffer mit Ranken und sofortiger Selbstheilung.',
    moveEffect: 'root_heal',
    cooldown: 3,
    buddyPerkDesc: 'Heilt +12 HP automatisch nach jedem Kampf',
    biomes: ['park', 'forest'],
    catchDifficulty: 0.38,
    rarity: 'Ungewöhnlich',
  },
  evoli: {
    id: 'evoli',
    dexNo: '#133',
    name: 'Evoli',
    emoji: '🦊',
    type: 'Normal',
    typeColor: '#d97706',
    accentColor: '#fef3c7',
    hp: 100,
    atk: 22,
    range: 2.6,
    moveName: 'Moral-Boost',
    moveDesc: 'Angriff + Team-Moral (+25 % Schaden für 2 Runden).',
    moveEffect: 'morale',
    cooldown: 3,
    buddyPerkDesc: '+15 % Date- & Charme-Erfolg in der Stadt',
    biomes: ['park', 'street'],
    catchDifficulty: 0.44,
    rarity: 'Ungewöhnlich',
  },
  pummeluff: {
    id: 'pummeluff',
    dexNo: '#039',
    name: 'Pummeluff',
    emoji: '🎤',
    type: 'Normal/Fee',
    typeColor: '#f472b6',
    accentColor: '#2dd4bf',
    hp: 122,
    atk: 17,
    range: 2.9,
    moveName: 'Gesang',
    moveDesc: 'Wiegt den Gegner sanft für 1–2 Runden in den Schlaf.',
    moveEffect: 'sleep',
    cooldown: 4,
    buddyPerkDesc: '+18 % Chance, dass Gegner sofort aufgeben',
    biomes: ['park', 'night'],
    catchDifficulty: 0.35,
    rarity: 'Häufig',
  },
  mauzi: {
    id: 'mauzi',
    dexNo: '#052',
    name: 'Mauzi',
    emoji: '🪙',
    type: 'Normal',
    typeColor: '#fde68a',
    accentColor: '#eab308',
    hp: 92,
    atk: 23,
    range: 2.5,
    moveName: 'Zahltag!',
    moveDesc: 'Münzregen: Schaden + Extra-Euro bei Duellsieg!',
    moveEffect: 'payday',
    cooldown: 2,
    buddyPerkDesc: '+15 % Bargeld-Bonus aus Jobs & Duellen',
    biomes: ['street', 'night'],
    catchDifficulty: 0.32,
    rarity: 'Häufig',
  },
  enton: {
    id: 'enton',
    dexNo: '#054',
    name: 'Enton',
    emoji: '🦆',
    type: 'Wasser/Psycho',
    typeColor: '#fbbf24',
    accentColor: '#38bdf8',
    hp: 108,
    atk: 24,
    range: 3.1,
    moveName: 'Konfusion',
    moveDesc: 'Unberechenbarer Psycho-Schub mit Verwirrung.',
    moveEffect: 'chaos',
    cooldown: 3,
    buddyPerkDesc: '+12 % Glücks-Bonus bei Zufalls- & Beuteereignissen',
    biomes: ['water', 'park'],
    catchDifficulty: 0.3,
    rarity: 'Häufig',
  },
  fukano: {
    id: 'fukano',
    dexNo: '#058',
    name: 'Fukano',
    emoji: '🐕',
    type: 'Feuer',
    typeColor: '#fb923c',
    accentColor: '#fef3c7',
    hp: 106,
    atk: 28,
    range: 2.7,
    moveName: 'Flammensprint',
    moveDesc: 'Blitzschneller Treffer, der niemals verfehlt.',
    moveEffect: 'burst',
    cooldown: 2,
    buddyPerkDesc: 'Frühwarnung vor Polizei-Kontrollen in der Nähe',
    biomes: ['park', 'street'],
    catchDifficulty: 0.5,
    rarity: 'Ungewöhnlich',
  },
  machollo: {
    id: 'machollo',
    dexNo: '#066',
    name: 'Machollo',
    emoji: '💪',
    type: 'Kampf',
    typeColor: '#64748b',
    accentColor: '#ef4444',
    hp: 118,
    atk: 30,
    range: 2.1,
    moveName: 'Karateschlag',
    moveDesc: 'Harter Schlag, der die gegnerische Abwehr bricht.',
    moveEffect: 'armor_break',
    cooldown: 3,
    buddyPerkDesc: '+18 % Nahkampf-Schaden im Straßenkampf',
    biomes: ['street', 'forest'],
    catchDifficulty: 0.48,
    rarity: 'Ungewöhnlich',
  },
  abra: {
    id: 'abra',
    dexNo: '#063',
    name: 'Abra',
    emoji: '🔮',
    type: 'Psycho',
    typeColor: '#eab308',
    accentColor: '#a855f7',
    hp: 86,
    atk: 27,
    range: 3.6,
    moveName: 'Teleport',
    moveDesc: 'Weicht per Schild aus und kontert telekinetisch.',
    moveEffect: 'teleport',
    cooldown: 3,
    buddyPerkDesc: '1 gratis Flucht / Rückzug ohne Strafverlust',
    biomes: ['night', 'forest'],
    catchDifficulty: 0.72,
    rarity: 'Selten',
  },
  relaxo: {
    id: 'relaxo',
    dexNo: '#143',
    name: 'Relaxo',
    emoji: '😴',
    type: 'Normal',
    typeColor: '#0f766e',
    accentColor: '#fef3c7',
    hp: 148,
    atk: 24,
    range: 2.0,
    moveName: 'Bodyguard-Block',
    moveDesc: 'Massiver Schutzschild + Selbstheilung + Wuchtstoß.',
    moveEffect: 'block',
    cooldown: 4,
    buddyPerkDesc: 'Reduziert K.O.-Schaden & Verlust um 30 %',
    biomes: ['forest', 'park'],
    catchDifficulty: 0.7,
    rarity: 'Selten',
  },
  dratini: {
    id: 'dratini',
    dexNo: '#147',
    name: 'Dratini',
    emoji: '🐉',
    type: 'Drache',
    typeColor: '#3b82f6',
    accentColor: '#e0f2fe',
    hp: 108,
    atk: 31,
    range: 3.5,
    moveName: 'Drachenwut',
    moveDesc: 'Durchbohrende Drachenwelle mit konstant hohem Schaden.',
    moveEffect: 'dragon_pierce',
    cooldown: 3,
    buddyPerkDesc: '+25 % Stadt-Prestige & Respekt bei Banden',
    biomes: ['water', 'beach'],
    catchDifficulty: 0.78,
    rarity: 'Legendär Selten',
  },
  vulpix: {
    id: 'vulpix',
    dexNo: '#037',
    name: 'Vulpix',
    emoji: '🦊',
    type: 'Feuer',
    typeColor: '#f97316',
    accentColor: '#b45309',
    color: '#f97316',
    accent: '#fef3c7',
    hp: 94,
    baseHp: 94,
    atk: 26,
    def: 15,
    spd: 24,
    range: 3.3,
    moveName: 'Irrlicht-Tanz',
    moveDesc: 'Flotte Flammen-Finte, die Gegner verwirrt und anbrennt.',
    moveEffect: 'burn',
    cooldown: 2,
    buddyPerkDesc: '+15 % Ausweich-Flair & wärmerer Feuer-Krit',
    biomes: ['park', 'forest'],
    biome: 'park',
    catchDifficulty: 0.44,
    xpReward: 48,
    rarity: 'Ungewöhnlich',
    lore: 'Stolz wie ein Sendlinger Hofkater, nur mit sechs perfekt föhnten Feuerschweifen. Wärmt kalte Parkbänke im Handumdrehen auf angenehme Biergarten-Temperatur.',
  },
  flegmon: {
    id: 'flegmon',
    dexNo: '#079',
    name: 'Flegmon',
    emoji: '🦥',
    type: 'Wasser/Psycho',
    typeColor: '#f472b6',
    accentColor: '#38bdf8',
    color: '#f472b6',
    accent: '#bae6fd',
    hp: 128,
    baseHp: 128,
    atk: 19,
    def: 20,
    spd: 12,
    range: 2.5,
    moveName: 'Schlummer-Gähner',
    moveDesc: 'Ansteckender Mega-Gähner – schläfert Gegner verspätet ein.',
    moveEffect: 'sleep',
    cooldown: 4,
    buddyPerkDesc: '+15 % Entspannungs-Heilung nach verlorenen Runden',
    biomes: ['water', 'beach'],
    biome: 'water',
    catchDifficulty: 0.34,
    xpReward: 42,
    rarity: 'Häufig',
    lore: 'Bemerkt erst am Dienstag, dass ihm am Sonntag jemand in den Schwanz gezwickt hat. Sein Geheimnis für unerschütterliche Gelassenheit an der Isar.',
  },
  tragosso: {
    id: 'tragosso',
    dexNo: '#104',
    name: 'Tragosso',
    emoji: '🦴',
    type: 'Boden',
    typeColor: '#d97706',
    accentColor: '#f5f5f4',
    color: '#d97706',
    accent: '#f5f5f4',
    hp: 112,
    baseHp: 112,
    atk: 28,
    def: 22,
    spd: 17,
    range: 2.7,
    moveName: 'Knochenkeule',
    moveDesc: 'Wuchtiger Keulenhieb, der jede Deckung sprengt.',
    moveEffect: 'armor_break',
    cooldown: 3,
    buddyPerkDesc: '+15 % Abwehr-Bonus gegen Nahkampf-Treffer',
    biomes: ['street', 'night'],
    biome: 'street',
    catchDifficulty: 0.48,
    xpReward: 52,
    rarity: 'Ungewöhnlich',
    lore: 'Läuft mit seinem Glücksknochen durch dunkle Altbau-Gassen, als wäre jeder Bordstein ein Duellplatz. Hinter dem strengen Helm steckt ein extrem treues Herz.',
  },
  lapras: {
    id: 'lapras',
    dexNo: '#131',
    name: 'Lapras',
    emoji: '🦕',
    type: 'Wasser/Eis',
    typeColor: '#0ea5e9',
    accentColor: '#e0f2fe',
    color: '#0ea5e9',
    accent: '#e0f2fe',
    hp: 140,
    baseHp: 140,
    atk: 27,
    def: 23,
    spd: 18,
    range: 3.6,
    moveName: 'Surfer-Strahl',
    moveDesc: 'Riesige Welle + kühler Eiswind für den Team-Schutz.',
    moveEffect: 'shield_push',
    cooldown: 3,
    buddyPerkDesc: '+1 Gratis-Wasserfahrt & +10 % KP-Schutzschild im Kampf',
    biomes: ['water', 'beach'],
    biome: 'water',
    catchDifficulty: 0.66,
    xpReward: 74,
    rarity: 'Selten',
    lore: 'Das sanfteste Seemonster von der Isar bis zur Algarve. Trägt die ganze Crew entspannt über jede Strömung und summt dazu leise Meereslieder.',
  },
  mew: {
    id: 'mew',
    dexNo: '#151',
    name: 'Mew',
    emoji: '✨',
    type: 'Psycho',
    typeColor: '#f9a8d4',
    accentColor: '#c084fc',
    color: '#f9a8d4',
    accent: '#c084fc',
    hp: 122,
    baseHp: 122,
    atk: 32,
    def: 22,
    spd: 28,
    range: 3.8,
    moveName: 'Sternen-Teleport',
    moveDesc: 'Verspielter Psycho-Blitz mit kosmischer Treffgarantie.',
    moveEffect: 'teleport',
    cooldown: 2,
    buddyPerkDesc: '+20 % Extra-EP für das ganze Team & seltener Glücksboost',
    biomes: ['night', 'park'],
    biome: 'night',
    catchDifficulty: 0.84,
    xpReward: 110,
    rarity: 'Legendär Selten',
    lore: 'Schwebt kichernd in einer rosa Seifenblase über den Dächern der Stadt und verschwindet genau dann, wenn jemand die Handykamera scharfstellt.',
  },
  die_maus: {
    id: 'die_maus',
    dexNo: '#152',
    name: 'Die Maus',
    emoji: '🐭',
    type: 'Normal/Boden',
    typeColor: '#ea580c',
    accentColor: '#f59e0b',
    color: '#ea580c',
    accent: '#78350f',
    hp: 108,
    baseHp: 108,
    atk: 25,
    def: 19,
    spd: 23,
    range: 3.1,
    moveName: 'Augen-Klimpern',
    moveDesc: 'Legendäres Klimpern, das Gegner komplett aus dem Konzept bringt.',
    moveEffect: 'chaos',
    cooldown: 2,
    buddyPerkDesc: '+15 % Hirn-Bonus & clevere Trefferrate in knappen Duellen',
    biomes: ['street', 'park'],
    biome: 'park',
    catchDifficulty: 0.56,
    xpReward: 68,
    rarity: 'Selten',
    lore: 'Orange-braun, riesige runde Ohren und ein neugieriges Augen-Klimpern, das selbst den strengsten Türsteher entwaffnet. Hat immer eine Lach- & Sachgeschichte parat.',
  },
  saskia: {
    id: 'saskia',
    dexNo: '#153',
    name: 'Saskia',
    emoji: '🐒',
    type: 'Fee/Normal',
    typeColor: '#7dd3fc',
    accentColor: '#78350f',
    color: '#78350f',
    accent: '#7dd3fc',
    hp: 116,
    baseHp: 116,
    atk: 24,
    def: 21,
    spd: 22,
    range: 2.9,
    moveName: 'Kord-Knuddler',
    moveDesc: 'Kuschel-Chaos in hellblauer Kord-Latzhose – stärkt die Moral.',
    moveEffect: 'morale',
    cooldown: 2,
    buddyPerkDesc: '+20 % Crew-Laune & extra Kuschel-Resistenz gegen Stress',
    biomes: ['park', 'forest'],
    biome: 'park',
    catchDifficulty: 0.62,
    xpReward: 78,
    rarity: 'Selten',
    lore: 'Das flauschigste dunkelbraune Plüsch-Äffchen in hellblauer Rippenkord-Latzhose mit zwei weißen Knöpfen und Holzperlen-Kordelkette. Süß, kuschelig und liebenswert chaotisch.',
  },
  brian_griffin: {
    id: 'brian_griffin',
    dexNo: '#901',
    name: 'Brian Griffin',
    emoji: '🍸',
    type: 'Normal/Charme',
    typeColor: '#e2e8f0',
    accentColor: '#dc2626',
    color: '#f8fafc',
    accent: '#dc2626',
    hp: 110,
    baseHp: 110,
    atk: 27,
    def: 19,
    spd: 23,
    range: 3.3,
    moveName: 'Trockener Martini-Konter',
    moveDesc: 'Wirft ein eiskalt geschütteltes Martini-Glas samt bissigem Roman-Monolog – verwirrt Gegner & trifft kritisch.',
    moveEffect: 'pierce_confuse',
    cooldown: 3,
    buddyPerkDesc: '+18 % Charme- & Wortwitz-Bonus bei Verhandlungen & Dates',
    biomes: ['street', 'park', 'night'],
    biome: 'street',
    catchDifficulty: 0.58,
    xpReward: 76,
    rarity: 'Selten',
    lore: 'Aufrecht gehender weißer Beagle-Intellektueller mit rotem Halsband, Goldmarke und perfekt gerührtem Dry Martini. Schreibt seit Jahren an seinem großen Münchner Gesellschaftsroman.',
  },
  spongebob: {
    id: 'spongebob',
    dexNo: '#902',
    name: 'SpongeBob Schwammkopf',
    emoji: '🧽',
    type: 'Wasser/Spaß',
    typeColor: '#fde047',
    accentColor: '#38bdf8',
    color: '#facc15',
    accent: '#dc2626',
    hp: 116,
    baseHp: 116,
    atk: 28,
    def: 21,
    spd: 24,
    range: 3.4,
    moveName: 'Krabbenburger-Seifenblase',
    moveDesc: 'Feuert schillernde Seifenblasen-Salven & heißen Pfannenwender-Wirbel – betäubt Gegner in Schaum!',
    moveEffect: 'stun',
    cooldown: 2,
    buddyPerkDesc: '+20 % Gute-Laune-Schutzschild & Wasser-Resistenz im Gefecht',
    biomes: ['beach', 'water', 'park'],
    biome: 'beach',
    catchDifficulty: 0.56,
    xpReward: 78,
    rarity: 'Selten',
    lore: 'Immer bereit! Quadratisch, knallgelb, mit roter Krawatte und blitzblankem Grill-Pfannenwender verbreitet er von der Isar bis zur Algarve unzerstörbare Euphorie.',
  },
};

export const POKE_ITEMS = {
  pokeball: {
    id: 'pokeball',
    name: 'Pokéball',
    emoji: '🔴',
    price: 120,
    bonus: 1.0,
    desc: 'Standard-Fangball für wilde Pokémon',
  },
  superball: {
    id: 'superball',
    name: 'Superball',
    emoji: '🔵',
    price: 280,
    bonus: 1.55,
    desc: 'Deutlich höhere Fangchance für seltene Pokémon!',
  },
};

const BIOME_META = {
  park: { label: 'Park & Wiese', color: '#22c55e', bg: '#dcfce7', ring: 'rgba(34, 197, 94, 0.42)' },
  water: { label: 'Isar & Ufer', color: '#0ea5e9', bg: '#e0f2fe', ring: 'rgba(14, 165, 233, 0.42)' },
  forest: { label: 'Wald & Hain', color: '#15803d', bg: '#bbf7d0', ring: 'rgba(21, 128, 61, 0.42)' },
  beach: { label: 'Strand & Sand', color: '#f59e0b', bg: '#fef3c7', ring: 'rgba(245, 158, 11, 0.42)' },
  night: { label: 'Nachtviertel', color: '#9333ea', bg: '#f3e8ff', ring: 'rgba(147, 51, 234, 0.42)' },
  street: { label: 'Stadt & Straße', color: '#f97316', bg: '#ffedd5', ring: 'rgba(249, 115, 22, 0.42)' },
};

const DEFAULT_TILE_SIZE = 140;
const TARGET_WILD_COUNT = 6;
const INK = '#090d16';

export function getBiomeMeta(biome) {
  return BIOME_META[biome] || BIOME_META.street;
}

export const MAX_POKEMON_LEVEL = 15;

export const POKEDEX_SPECIES_LORE = {
  bisasam:
    'Schleppt seit seiner Geburt eine eigenwillige Knospe über Sendlinger Hinterhöfe und parkt sie gezielt im Nachmittagslicht. Nach zwei Minuten auf der Isarwiese riecht es nach frisch gemähtem Park und entspannter Urlaubsplanung.',
  glumanda:
    'Seine Schwanzflamme dient inoffiziell als mobiler Teelicht-Anzünder und zuverlässiger Stimmungsmesser an kühlen Biergarten-Abenden. Wer ihm im Regen einen Schirm hält, bekommt automatisch wärmende Begleitung für die ganze U-Bahn-Fahrt.',
  schiggy:
    'Gleitet am Flaucher mit makelloser Wassersport-Eleganz an jeder Strömung vorbei und trocknet sich danach stolz auf dem kleinsten Handtuch. Sein Panzer speichert beeindruckende Mengen Flusswasser und ein gesundes Maß an Coolness.',
  pikachu:
    'Lädt sich an Münchner Tram-Oberleitungen und zu lauten Basslines gleichermaßen begeistert auf. Im entscheidenden Moment verpasst es Gegnern eine hochkonzentrierte Elektro-Lektion, während es selbst noch nach einem weiteren Snack schielt.',
  pummeluff:
    'Betritt jede WG-Küche und jedes After-Hour-Wohnzimmer, als wäre sofort Karaoke-Zeit angesagt. Mit erstaunlich viel Bühnenpräsenz singt es selbst hartnäckige Nachteulen schneller in den Tiefschlaf als jede Vorlesung.',
  mauzi:
    'Wittert verlorene Zwei-Euro-Münzen in Sofaritzen und auf Flohmarkttischen über mehrere Häuserblocks hinweg. Seine Verhandlungstaktik besteht aus eleganter Arroganz, blitzschnellem Kralleneinsatz und perfektem Timing.',
  enton:
    'Starrt manchmal zwanzig Minuten lang tiefsinnig auf eine halbvolle Kaffeetasse, nur um im nächsten Augenblick unerwartete Psycho-Kräfte zu entfesseln. Niemand versteht ganz, was in seinem Kopf vorgeht — inklusive ihm selbst.',
  fukano:
    'Bewacht Rucksäcke, Haustüren und Picknickdecken mit vorbildlicher Münchner Nachbarschaftstreue. Sobald jemand verdächtig oft ums Eck schleicht, stehen seine Nackenhaare steiler als jede Alarmanlage in der Stadt.',
  abra:
    'Verschläft den Großteil des Tages im Schneidersitz auf dem sonnigsten Fensterbrett und verschwindet blitzartig, sobald jemand nach einem Gefallen fragt. Im Ernstfall kennt es immer den schnellsten Ausgang ohne lästige Rückfragen.',
  machollo:
    'Sieht jeden Umzugskarton, jede Wasserkiste und jedes schwere Einkaufspaket als persönlich adressierte Trainingsherausforderung. Es dehnt sich sogar vor dem Brötchenholen und hält seine Haltung tadellos gerade.',
  gengar:
    'Grinst aus dem Schatten von Altbau-Treppenhäusern und sorgt zuverlässig dafür, dass verschwundene Socken plötzlich an absurden Orten wieder auftauchen. Hinter seinem fiesen Grinsen steckt ein überraschend loyaler Sinn für trockenen Humor.',
  evoli:
    'Wechselt seine Laune schneller als der Münchner Himmel zwischen Sonne und Wolkenbruch und kommt damit irgendwie überall sympathisch durch. Ob Parkbank, Couch oder Altstadt-Spaziergang — es passt sich jeder Energie sofort an.',
  relaxo:
    'Verwandelt jeden freien Quadratmeter Wohnzimmerboden augenblicklich in eine geschützte Ruhezone mit maximaler Schwerkraft. Wer es rechtzeitig vor dem Mittagsschlaf motiviert, erhält einen unerschütterlichen Schutzschild für den ganzen Tag.',
  dratini:
    'Zieht elegante Bahnen zwischen Isar-Kiesbänken und verträumten Küstenbuchten, als würde es nur auf den perfekten Sonnenuntergang warten. Trotz seiner Seltenheit wirkt es erstaunlich gelassen und verleiht der Crew sofort legendären Glanz.',
  vulpix:
    'Stolziert mit sechs makellos gelockten Feuerschweifen durch den Englischen Garten und verwandelt selbst klammste Biergarten-Bänke sofort in gemütliche Wohlfühlplätze. Sein schelmischer Blick verspricht charmantes Chaos mit genau der richtigen Portion Wärme.',
  flegmon:
    'Braucht gefühlt bis nächste Woche, um einen guten Witz zu verstehen, grinst dann aber den ganzen Nachmittag glücklich am Flaucher-Ufer vor sich hin. Seine tiefenentspannte Aura beweist, dass man die meisten Großstadt-Krisen einfach verträumen kann.',
  tragosso:
    'Zieht mit seinem kleinen Glücksknochen und dem markanten Helm wie ein Mini-Ritter durch Sendlinger Seitenstraßen. Wirkt nach außen streng und eigenbrötlerisch, teilt seine besten Fundstücke aber ohne Zögern mit der eigenen Crew.',
  lapras:
    'Gleitet majestätisch über Isar, See und Urlaubsbucht, als hätte es niemals Eile und immer noch Platz für eine weitere Person auf dem Rücken. Wenn es leise zu summen beginnt, halten selbst laute Gruppen am Ufer kurz inne.',
  mew:
    'Schwebt als sagenumwobenes rosa Wunderkind über den Dächern von München und spielt Verstecken mit jedem, der einen Pokéball zu hastig zieht. Wer es tatsächlich erwischt, hat garantiert genug Glück für die nächste Dekade gebucht.',
  die_maus:
    'Mit leuchtend orange-braunem Fell, riesigen runden Ohren und ihrem legendären Augen-Klimpern löst sie jedes Rätsel zwischen Sendling und der ganzen Welt. Auf jede noch so absurde Frage folgt garantiert eine kluge Lach- & Sachgeschichte.',
  saskia:
    'Das liebenswerteste dunkelbraune Plüsch-Äffchen in hellblauer Rippenkord-Latzhose, komplett mit zwei weißen Knöpfen und Kordelkette mit zwei Holzperlen. Verteilt erst riesige Kuschel-Attacken und stiftet dann mit breitem Grinsen herrlich süßes Chaos.',
  brian_griffin:
    'Schlendert mit rotem Halsband, goldener Hundemarke und messerscharfem trockenem Humor durch Schwabinger Bars. Bestellt erst einen eiskalten Martini, zerlegt dann jeden Gegner verbal und steht im Feuergefecht loyal an vorderster Front.',
  spongebob:
    'Strahlend gelber Meeres-Schwamm im knusprigen Hemd-und-Krawatten-Look, der selbst am Isar-Kiesstrand sofort Südsee-Gute-Laune verbreitet. Feuert beim Straßenkampf gigantische Seifenblasen-Salven ab und kennt das geheime Krabbenburger-Rezept auswendig.',
};

const POKEMON_TRAITS = [
  { name: 'Frech', emoji: '😏', bonus: { atk: 3 }, desc: 'Greift gern eine Sekunde früher an als angekündigt.' },
  { name: 'Ehrgeizig', emoji: '🔥', bonus: { atk: 3 }, desc: 'Will aus Prinzip jede Runde ein bisschen sauberer abschließen.' },
  { name: 'Tiefentspannt', emoji: '😎', bonus: { hp: 8 }, desc: 'Lässt sich nicht mal von U-Bahn-Ausfällen aus der Ruhe bringen.' },
  { name: 'Flink', emoji: '💨', bonus: { spd: 4 }, desc: 'Ist meistens schon um die Ecke, bevor der Plan zu Ende erklärt ist.' },
  { name: 'Zäh', emoji: '🛡️', bonus: { hp: 8 }, desc: 'Steckt Treffer weg wie ein alter Sendlinger Altbau den Winterwind.' },
  { name: 'Impulsiv', emoji: '⚡', bonus: { spd: 4 }, desc: 'Entscheidet erst im Sprint und überlegt auf dem Rückweg.' },
  { name: 'Souverän', emoji: '👑', bonus: { hp: 8 }, desc: 'Wirkt selbst bei knappem Punktestand wie im sicheren Heimspiel.' },
  { name: 'Bissig', emoji: '🦷', bonus: { atk: 3 }, desc: 'Verliert niemals den Fokus, sobald ein Gegner provoziert.' },
  { name: 'Nachtaktiv', emoji: '🌙', bonus: { spd: 4 }, desc: 'Läuft erst nach Sonnenuntergang zur echten Bestform auf.' },
  { name: 'Standfest', emoji: '🪨', bonus: { hp: 8 }, desc: 'Bleibt auch im dichtesten Gedränge ruhig auf seinem Platz stehen.' },
  { name: 'Direkt', emoji: '🎯', bonus: { atk: 3 }, desc: 'Verzichtet auf Umwege und setzt Treffer sauber auf den Punkt.' },
  { name: 'Wachsam', emoji: '👀', bonus: { spd: 4 }, desc: 'Bemerkt jede Bewegung im Raum, noch bevor andere hochschauen.' },
  { name: 'Robust', emoji: '💪', bonus: { hp: 8 }, desc: 'Braucht selten eine Pause und erholt sich beeindruckend schnell.' },
  { name: 'Mutig', emoji: '🦁', bonus: { atk: 3 }, desc: 'Stellt sich auch deutlich größeren Gegnern ohne Zögern.' },
  { name: 'Schlitzohrig', emoji: '🦊', bonus: { spd: 4 }, desc: 'Findet fast immer eine unerwartete Lücke in der gegnerischen Deckung.' },
  { name: 'Stoisch', emoji: '🗿', bonus: { hp: 8 }, desc: 'Zieht selbst bei lauter Hektik keine einzige Augenbraue hoch.' },
  { name: 'Temperamentvoll', emoji: '🌋', bonus: { atk: 3 }, desc: 'Schaltet in knappen Duellen sofort auf volle Durchschlagskraft.' },
  { name: 'Spritzig', emoji: '✨', bonus: { spd: 4 }, desc: 'Bringt ein spürbares Tempo in jede noch so zähe Runde.' },
  { name: 'Ausdauernd', emoji: '🔋', bonus: { hp: 8 }, desc: 'Hat selbst in der fünften Verlängerung noch überraschend viel Kraft.' },
  { name: 'Forsch', emoji: '🚀', bonus: { atk: 3 }, desc: 'Geht mit breiter Brust voran und setzt sofort ein Zeichen.' },
  { name: 'Geschmeidig', emoji: '🌀', bonus: { spd: 4 }, desc: 'Weicht brenzligen Situationen mit fast lässigem Timing aus.' },
  { name: 'Unerschütterlich', emoji: '⚓', bonus: { hp: 8 }, desc: 'Sorgt mit ruhiger Präsenz sofort für Ordnung im eigenen Team.' },
  { name: 'Konzentriert', emoji: '🧠', bonus: { atk: 3 }, desc: 'Lässt keinen offenen Angriffspunkt ungenutzt liegen.' },
  { name: 'Reaktionsstark', emoji: '⏱️', bonus: { spd: 4 }, desc: 'Zuckt beim ersten Signal schon los, bevor der Gegner ausholt.' },
];

const POKEMON_QUIRKS = [
  'Sortiert abends im Flur heimlich alle Sneaker exakt parallel nach Sohlenfarbe.',
  'Sammelt im IKEA-Labyrinth systematisch die kleinen Bleistifte als persönliche Trophäen.',
  'Bekommt beim ersten dumpfen Techno-Bass sofort perfekt synchronisiertes Kopfnicken.',
  'Starrt in der Sendlinger Bleriotstraße jeden vorbeifahrenden Bus an, als wäre er ein Rivale.',
  'Schmuggelt auf jedem Ausflug eine extra Packung Taschentücher und ein Ersatzfeuerzeug mit.',
  'Behauptet durch Körpersprache fest, dass der Weg zur Praia do Barranco immer zu kurz war.',
  'Steht an Ampeln in München genau einen halben Schritt weiter vorn als alle anderen.',
  'Macht vor dem Betreten des McFit eine erstaunlich ernste Aufwärm-Routine mit den Schultern.',
  'Bewahrt leere Teelicht-Halterungen von IKEA auf, „falls man später noch Deko braucht“.',
  'Erkennt das Geräusch einer geöffneten Pastéis-de-Nata-Schachtel aus zwei Zimmern Entfernung.',
  'Bekommt beim Anblick von sonnigen Flaucher-Kiesbänken sofort sichtbare Urlaubsstimmung.',
  'Hält sich nachts vor dem Club Lehmann stets in der Nähe des wärmsten Heizpilzes auf.',
  'Zählt im Kopf mit, wie viele E-Scooter schief vor dem Hauseingang geparkt wurden.',
  'Verteilt auf dem Balkon unsichtbare Punkte für die beste Nachmittagssonne in Sendling.',
  'Läuft beim Einkaufen immer zielstrebig in den Gang mit den unnötigen Küchen-Gadgets.',
  'Reagiert auf klassisches KVR-Wartenummern-Piepen mit tiefem, theatralischem Seufzen.',
  'Macht beim Hören von Synth-Arpeggios automatisch elegante Seitwärtsschritte.',
  'Lässt sich beim Picknick an der Isar niemals ohne eigene Sitzunterlage nieder.',
  'Begrüßt jede halbwegs freundliche Nachbarskatze mit einem höflichen Militär-Nicken.',
  'Behält auf dem Rückweg von der Algarve tagelang mindestens drei feine Sandkörner bei sich.',
  'Prüft jedes neue IKEA-Regal zuerst mit einem kritischen Klopftest auf Standfestigkeit.',
  'Hat einen sechsten Sinn dafür, wann in der WG die letzte Kaffeepackung zur Neige geht.',
  'Bleibt an jedem Münchner Schaufenster stehen, in dem etwas ordentlich blinkt oder glitzert.',
  'Schläft bei sanftem Regen auf dem Fensterbrett deutlich besser als im leisesten Raum.',
  'Trägt imaginäre Kopfhörer, sobald jemand auf der Straße laut telefoniert.',
  'Markiert auf jeder Parkbank sofort den Platz mit dem wenigsten Gegenwind.',
  'Versucht nach langen Nächten, jedem Gespräch eine vernünftige Wasserpause zu verordnen.',
  'Klatscht im Geist mit, wenn die U-Bahn pünktlich genau dann einfährt, wenn man ankommt.',
];

const POKEMON_FAVORITE_SNACKS = [
  'Warme Pastéis de Nata mit Zimt',
  'Frische Laugenbreze mit viel Butter',
  'Knusprige Falafel im Fladenbrot',
  'Knackige Gurkenscheiben mit Meersalz',
  'Kalter Matcha-Eistee aus dem Becher',
  'Ein kleines Stück Zimtschnecke',
  'Gekühlte Wassermelonenwürfel',
  'Geröstete Cashewkerne leicht gesalzen',
  'Warmer Käsetoast direkt aus dem Kontaktgrill',
  'Dunkle Schokolade mit Orangenschale',
  'Knusprige Edamame mit grobem Salz',
  'Frische Feigen vom Wochenmarkt',
  'Karamellisierte Mandeln vom Flohmarkt',
  'Eisgekühlte Zitronenlimonade mit Minze',
  'Gebackene Süßkartoffelstreifen',
  'Ein Löffel cremiges Erdnussmus',
  'Frisches Sauerteigbrot mit Olivenöl',
  'Reife Mango in sauberen Würfeln',
  'Knusprige Sesamcracker',
  'Lauwarmer Apfelstrudel ohne Rosinen',
  'Kleine Oliven mit Rosmarin',
  'Vanilleeis mit einem Espresso-Schuss',
  'Würzige Brezelchips nach dem Training',
  'Frische Nektarinen direkt vom Obststand',
];

const POKEMON_PET_PEEVES = [
  'Nieselregen ohne Kapuze in Sendling',
  'Menschen, die mitten auf der Rolltreppe stehen bleiben',
  'Laute Handyvideos ohne Kopfhörer in der U-Bahn',
  'Ein leeres Tiefkühlfach am Sonntagabend',
  'Schleifende E-Scooter-Bremsen direkt vorm Fenster',
  'Fehlende Schrauben beim Möbelaufbau',
  'Lauwarmer Kaffee aus dem Pappbecher',
  'Nasse Socken kurz nach dem Verlassen der Wohnung',
  'Unerwartete Warteschlangen vor dem Späti',
  'Quietschende Einkaufswagenräder mit Eigenleben',
  'Plötzlich abbrechende Techno-Übergänge',
  'Sand in der Trinkflasche nach dem Strand',
  'Ungleichmäßig geschnittene Pizza-Stücke',
  'Starker Gegenwind auf dem Radweg an der Isar',
  'Zu helle Deckenlampen nach Mitternacht',
  'Türen, die immer zweimal ins Schloss fallen',
  'Verschwundene Kugelschreiber genau bei Bedarf',
  'Klapprige Biergarten-Bänke ohne Gegengewicht',
  'Dauerhaft blinkende Fahrradlampen auf Augenhöhe',
  'Überfüllte Tram-Türen im Berufsverkehr',
  'Schwer zu öffnende Folienverpackungen',
  'Fliegende Servietten bei jeder leichten Brise',
  'Trockene Brötchen vom Vortag',
  'Wenn die Musik genau vor dem Drop pausiert wird',
];

const POKEMON_COUPLE_BONDS = [
  'Sichert bei Tobi erst die Kraftprobe ab und checkt danach sofort bei Anni, ob die Haltung stimmt.',
  'Läuft mit Anni im schnellen Fokus-Tempo voraus und wartet dann geduldig, bis Tobi den letzten Snack verstaut.',
  'Schaut bei Diskussionen zwischen Tobi und Anni interessiert hin und her wie bei einem guten Finale.',
  'Lässt sich von Tobi zum kurzen Sprint überreden, vertraut bei der Taktik aber bedingungslos Anni.',
  'Hält bei Anni brav Abstand zur Tanzfläche, klatscht bei Tobi aber motivierend mit den Pfoten.',
  'Bringt Tobi nach dem Training das Handtuch und setzt sich bei Anni sofort auf die wärmste Jacke.',
  'Bewacht Anni in vollen Bars mit Adlerblick und schmiedet mit Tobi stille Essenspläne für danach.',
  'Glaubt bei Tobi, jedes Geräusch sei ein Duell, und entspannt bei Anni innerhalb von drei Sekunden.',
  'Teilt seine beste Aussicht mit Anni und seinen lautesten Siegesjubel mit Tobi.',
  'Stimmt heimlich fast immer für Annis Routenwahl, schlägt aber gern Tobis Umweg zum Späti vor.',
  'Folgt Tobi aufmerksam in die Küche, verlässt sich beim Aufbrechen aber ausschließlich auf Annis Timing.',
  'Erinnert Tobi sanft an seine Wasserflasche und hält bei Anni die Stirn für extra Motivation frei.',
  'Sucht bei Regen sofort Schutz hinter Tobi und bei Sonne sofort einen Platz neben Anni.',
  'Lächelt bei Tobis trockensten Sprüchen zuerst und nickt bei Annis Plänen ohne zu zögern.',
  'Wird in der Nähe von Anni auffällig ordentlich und dreht bei Tobi im Gegenzug leicht auf.',
  'Verteilt seine Loyalität exakt 50/50 — außer es gibt Nachtisch, dann geht es kurz zu Tobi.',
  'Hört sich Annis komplette Analyse bis zum letzten Punkt an und fasst sie Tobi per Blick in einem Satz zusammen.',
  'Hilft Tobi beim Schleppen schwerer Taschen und feiert danach mit Anni die sauberste Deko im Raum.',
  'Macht bei Anni gern den ruhigen Aufpasser und bei Tobi den übermotivierten Sparringspartner.',
  'Fühlt sich genau dann komplett zu Hause, wenn Tobi und Anni beide im selben Raum lachen.',
];

const POKEMON_RANDOM_NICKNAMES = {
  bisasam: ['Knospi', 'Grünzeug', 'Flaucher', 'Moosbert', 'Sendling', 'Spross'],
  glumanda: ['Zündi', 'Glutbert', 'Fackel', 'Algarve', 'Funke', 'Kerzi'],
  schiggy: ['Platschi', 'Isarheld', 'Panzer', 'Welle', 'Tropfi', 'Spritz'],
  pikachu: ['Volti', 'Blitzchen', 'Stromi', 'Bassline', 'Zapfi', 'Funki'],
  pummeluff: ['Karaoke', 'Pummeli', 'Singsang', 'Mikro', 'Schlummi', 'Tönli'],
  mauzi: ['Münzchen', 'Kralle', 'Cashie', 'Pfote', 'Glitzer', 'Trinkgeld'],
  enton: ['Grübler', 'Quaki', 'Denker', 'Konfusi', 'Paddel', 'Kopfweh'],
  fukano: ['Wuffi', 'Späher', 'Flammi', 'Bello', 'Wächter', 'Sprinti'],
  abra: ['Wegda', 'Nickerchen', 'Beam', 'Zen', 'Schlafy', 'Zapp'],
  machollo: ['Pumpbert', 'McFit', 'Bizeps', 'Kante', 'Hantel', 'Stemmi'],
  gengar: ['Schatti', 'Grinser', 'Spuki', 'Phantom', 'Altbauboy', 'Kicher'],
  evoli: ['Flausch', 'Wuschel', 'Fuchsi', 'Sunny', 'Flocke', 'Vibes'],
  relaxo: ['Dösi', 'Bauchberg', 'Sofa', 'Kissen', 'Ruhepol', 'Mittag'],
  dratini: ['Drachi', 'Schlange', 'Küste', 'Sterni', 'Saphir', 'Glanz'],
  vulpix: ['Füchsi', 'Sechsschweif', 'Flocke', 'Gluti', 'Amber', 'Föhn'],
  flegmon: ['Dödel', 'Montag', 'Gähni', 'Trödel', 'Chillbert', 'Rosa'],
  tragosso: ['Knöchel', 'Helmi', 'Keuli', 'Ritter', 'Knoche', 'Trotzi'],
  lapras: ['Fähre', 'Isarboot', 'Frosti', 'Lagune', 'Nessi', 'Welle'],
  mew: ['Wunder', 'Mewchen', 'Rosa', 'Sternchen', 'Mythos', 'Fünkchen'],
  die_maus: ['Klimper', 'Sachmaus', 'Tüftel', 'Ohrli', 'Elefant', 'Klappe'],
  saskia: ['Kordi', 'Knöpfi', 'Äffchen', 'Perli', 'Knuddli', 'Plüschi'],
  brian_griffin: ['Martini', 'Autor', 'Quahog', 'Barkeeper', 'Schnauze', 'Roman'],
  spongebob: ['Schwammkopf', 'Krabbi', 'Bikini', 'Seifenblase', 'Pfannenwender', 'Garyfreund'],
};

function pickUniqueFromPool(pool, usedSet, fallbackIndex = 0) {
  const available = pool.filter((item) => {
    const key = typeof item === 'string' ? item : item?.name;
    return key && !usedSet.has(key);
  });
  if (available.length > 0) {
    return available[Math.floor(Math.random() * available.length)];
  }
  return pool[fallbackIndex % pool.length];
}

function sanitizeNickname(rawName) {
  if (typeof rawName !== 'string') return '';
  return rawName.replace(/\s+/g, ' ').trim().slice(0, 18);
}

function composePokedexBio(pokeId, profile) {
  const speciesLore = POKEDEX_SPECIES_LORE[pokeId] || 'Ein außergewöhnliches Gen-1-Pokémon mit starkem Wiedererkennungswert.';
  const traitName = profile?.trait?.name ? String(profile.trait.name).toLowerCase() : 'eigenwillig';
  const quirk = (profile?.personalQuirk || '').replace(/\.$/, '');
  const snack = profile?.favoriteSnack || 'frischen Snacks';
  const peeve = profile?.petPeeve || 'schlechter Laune';
  const bond = (profile?.coupleBond || '').replace(/\.$/, '');
  const locPart = profile?.caughtLocation ? ` Aufgefunden in ${profile.caughtLocation}: ` : ' ';
  return `${speciesLore}${locPart}Dieses Exemplar gilt als ausgesprochen ${traitName} und hat eine unverwechselbare Marotte: ${quirk}. Es schwärmt für ${snack}, verabscheut jedoch ${peeve} — und ${bond ? bond.charAt(0).toLowerCase() + bond.slice(1) : 'bleibt der Crew immer treu'}.`;
}

export function formatTraitBonusLabel(trait) {
  const bonus = trait?.bonus;
  if (!bonus || typeof bonus !== 'object') return '';
  const parts = [];
  if (Number(bonus.atk) > 0) parts.push(`+${Number(bonus.atk)} ATK`);
  if (Number(bonus.hp) > 0) parts.push(`+${Number(bonus.hp)} KP`);
  if (Number(bonus.spd) > 0) parts.push(`+${Number(bonus.spd)} INIT`);
  return parts.join(' · ');
}

export function createUniquePokemonProfile(pokeId, existingProfiles = {}, catchMeta = {}) {
  const usedTraits = new Set();
  const usedQuirks = new Set();
  const usedSnacks = new Set();
  const usedPeeves = new Set();
  const usedBonds = new Set();

  if (existingProfiles && typeof existingProfiles === 'object') {
    for (const [id, prof] of Object.entries(existingProfiles)) {
      if (id === pokeId || !prof || typeof prof !== 'object') continue;
      if (prof.trait?.name) usedTraits.add(prof.trait.name);
      if (prof.personalQuirk) usedQuirks.add(prof.personalQuirk);
      if (prof.favoriteSnack) usedSnacks.add(prof.favoriteSnack);
      if (prof.petPeeve) usedPeeves.add(prof.petPeeve);
      if (prof.coupleBond) usedBonds.add(prof.coupleBond);
    }
  }

  const seedIdx = Math.max(0, POKEMON_ORDER.indexOf(pokeId));
  const pickedTrait = pickUniqueFromPool(POKEMON_TRAITS, usedTraits, seedIdx);
  const trait = {
    name: pickedTrait.name,
    emoji: pickedTrait.emoji,
    bonus: { ...(pickedTrait.bonus || {}) },
    desc: pickedTrait.desc,
  };
  const personalQuirk = pickUniqueFromPool(POKEMON_QUIRKS, usedQuirks, seedIdx);
  const favoriteSnack = pickUniqueFromPool(POKEMON_FAVORITE_SNACKS, usedSnacks, seedIdx);
  const petPeeve = pickUniqueFromPool(POKEMON_PET_PEEVES, usedPeeves, seedIdx);
  const coupleBond = pickUniqueFromPool(POKEMON_COUPLE_BONDS, usedBonds, seedIdx);
  const caughtLocation = typeof catchMeta?.caughtLocation === 'string'
    ? catchMeta.caughtLocation.trim().slice(0, 48)
    : '';
  const nickname = sanitizeNickname(catchMeta?.nickname || '');

  const profile = {
    nickname,
    trait,
    personalQuirk,
    favoriteSnack,
    petPeeve,
    coupleBond,
    caughtLocation,
    pokedexBio: '',
  };
  profile.pokedexBio = composePokedexBio(pokeId, profile);
  return profile;
}

export function getPokemonProfile(player, pokeId) {
  if (!player || typeof player !== 'object' || !POKEMON_CATALOG[pokeId]) return null;
  ensurePokemonState(player);
  if (!player.pokemonProfiles[pokeId] && player.pokemonBox.includes(pokeId)) {
    player.pokemonProfiles[pokeId] = createUniquePokemonProfile(pokeId, player.pokemonProfiles);
  }
  return player.pokemonProfiles[pokeId] || null;
}

export function isPokemonShiny(player, pokeId) {
  return Boolean(player?.pokemonProfiles?.[pokeId]?.isShiny);
}

export function getPokemonDisplayName(player, pokeId, opts = { includeSpecies: false }) {
  const speciesName = POKEMON_CATALOG[pokeId]?.name || pokeId || 'Pokémon';
  const shinyPrefix = isPokemonShiny(player, pokeId) ? '✨ Shiny ' : '';
  const rawNick = player?.pokemonProfiles?.[pokeId]?.nickname;
  const nick = sanitizeNickname(rawNick);
  if (!nick) return `${shinyPrefix}${speciesName}`;
  if (opts && opts.includeSpecies) {
    return `${shinyPrefix}${nick} (${speciesName})`;
  }
  return `${shinyPrefix}${nick}`;
}

export function setPokemonNickname(player, pokeId, rawName) {
  if (!player || typeof player !== 'object' || !POKEMON_CATALOG[pokeId]) {
    return { ok: false, msg: 'Unbekanntes Pokémon.' };
  }
  ensurePokemonState(player);
  if (!player.pokemonProfiles[pokeId]) {
    player.pokemonProfiles[pokeId] = createUniquePokemonProfile(pokeId, player.pokemonProfiles);
  }
  const nickname = sanitizeNickname(rawName);
  player.pokemonProfiles[pokeId].nickname = nickname;
  return {
    ok: true,
    pokeId,
    nickname,
    displayName: getPokemonDisplayName(player, pokeId),
    profile: player.pokemonProfiles[pokeId],
  };
}

export function rollRandomPokemonNickname(pokeId) {
  const pool = POKEMON_RANDOM_NICKNAMES[pokeId] || ['Sterni', 'Kumpel', 'Münchner', 'Buddy', 'Flitzi', 'Goldi'];
  return pool[Math.floor(Math.random() * pool.length)].slice(0, 18);
}

export function rerollPokemonPersonality(player, pokeId) {
  if (!player || typeof player !== 'object' || !POKEMON_CATALOG[pokeId]) return null;
  ensurePokemonState(player);
  const prev = player.pokemonProfiles[pokeId] || {};
  const next = createUniquePokemonProfile(pokeId, player.pokemonProfiles, {
    nickname: prev.nickname || '',
    caughtLocation: prev.caughtLocation || '',
  });
  if (prev.isShiny) next.isShiny = true;
  player.pokemonProfiles[pokeId] = next;
  return next;
}

function calcNextPokemonXp(level) {
  const safeLv = Math.max(1, Math.min(MAX_POKEMON_LEVEL, Math.floor(Number(level) || 1)));
  return 50 + (safeLv - 1) * 35;
}

export function ensurePokemonState(player) {
  if (!player || typeof player !== 'object') {
    return {
      activePokemon: [],
      pokemonBox: [],
      pokeballs: { pokeball: 3, superball: 0 },
      pokemonStats: {},
      pokemonBattleHp: {},
      pokemonProfiles: {},
    };
  }
  if (!Array.isArray(player.pokemonBox)) player.pokemonBox = [];
  if (!Array.isArray(player.activePokemon)) player.activePokemon = [];

  // Deduplicate and drop unknown IDs
  const seenBox = new Set();
  player.pokemonBox = player.pokemonBox.filter((id) => {
    if (!POKEMON_CATALOG[id] || seenBox.has(id)) return false;
    seenBox.add(id);
    return true;
  });

  const seenActive = new Set();
  player.activePokemon = player.activePokemon.filter((id) => {
    if (!POKEMON_CATALOG[id] || seenActive.has(id)) return false;
    if (!seenBox.has(id)) {
      player.pokemonBox.push(id);
      seenBox.add(id);
    }
    seenActive.add(id);
    return true;
  });

  if (player.activePokemon.length > 2) {
    player.activePokemon = player.activePokemon.slice(0, 2);
  }

  if (!player.pokeballs || typeof player.pokeballs !== 'object') {
    player.pokeballs = { pokeball: 3, superball: 0 };
  } else {
    player.pokeballs.pokeball = Math.max(0, Math.floor(Number(player.pokeballs.pokeball) || 0));
    player.pokeballs.superball = Math.max(0, Math.floor(Number(player.pokeballs.superball) || 0));
    delete player.pokeballs.berry;
  }

  if (!player.pokemonStats || typeof player.pokemonStats !== 'object' || Array.isArray(player.pokemonStats)) {
    player.pokemonStats = {};
  } else {
    for (const [pid, st] of Object.entries(player.pokemonStats)) {
      if (!POKEMON_CATALOG[pid]) continue;
      if (!st || typeof st !== 'object') {
        player.pokemonStats[pid] = { level: 1, xp: 0 };
      } else {
        const level = Math.max(1, Math.min(MAX_POKEMON_LEVEL, Math.floor(Number(st.level) || 1)));
        const xp = Math.max(0, Math.floor(Number(st.xp) || 0));
        player.pokemonStats[pid] = { level, xp: level >= MAX_POKEMON_LEVEL ? 0 : xp };
      }
    }
  }

  if (!player.pokemonBattleHp || typeof player.pokemonBattleHp !== 'object' || Array.isArray(player.pokemonBattleHp)) {
    player.pokemonBattleHp = {};
  }

  if (!player.pokemonProfiles || typeof player.pokemonProfiles !== 'object' || Array.isArray(player.pokemonProfiles)) {
    player.pokemonProfiles = {};
  }
  for (const pid of player.pokemonBox) {
    const existing = player.pokemonProfiles[pid];
    if (!existing || typeof existing !== 'object' || !existing.trait || !existing.personalQuirk) {
      const rebuilt = createUniquePokemonProfile(pid, player.pokemonProfiles, {
        nickname: existing?.nickname || '',
        caughtLocation: existing?.caughtLocation || '',
      });
      if (existing?.isShiny) rebuilt.isShiny = true;
      player.pokemonProfiles[pid] = rebuilt;
    } else {
      existing.nickname = sanitizeNickname(existing.nickname);
      if (!existing.pokedexBio) {
        existing.pokedexBio = composePokedexBio(pid, existing);
      }
    }
  }

  return player;
}

export function getEffectivePokemonStats(player, pokeId) {
  const base = POKEMON_CATALOG[pokeId];
  if (!base) {
    return { level: 1, xp: 0, nextXp: calcNextPokemonXp(1), hp: 90, atk: 20, spd: 18, range: 2.8, isShiny: false };
  }
  const raw = (player && typeof player === 'object' && player.pokemonStats && typeof player.pokemonStats === 'object')
    ? player.pokemonStats[pokeId]
    : null;
  const traitBonus = (player && typeof player === 'object' && player.pokemonProfiles && typeof player.pokemonProfiles === 'object')
    ? (player.pokemonProfiles[pokeId]?.trait?.bonus || {})
    : {};
  const isShiny = isPokemonShiny(player, pokeId);
  const shinyMult = isShiny ? 1.25 : 1.0;
  const level = Math.max(1, Math.min(MAX_POKEMON_LEVEL, Math.floor(Number(raw?.level) || 1)));
  const xp = level >= MAX_POKEMON_LEVEL ? 0 : Math.max(0, Math.floor(Number(raw?.xp) || 0));
  const nextXp = calcNextPokemonXp(level);
  const hp = Math.round((base.hp + (level - 1) * 5 + (Number(traitBonus.hp) || 0)) * shinyMult);
  const atk = Math.round((base.atk + (level - 1) * 2 + (Number(traitBonus.atk) || 0)) * shinyMult);
  const spd = Math.round((18 + (level - 1) + (Number(traitBonus.spd) || 0)) * shinyMult);
  const range = base.range;
  return { level, xp, nextXp, hp, atk, spd, range, isShiny };
}

export function awardPokemonBattleXp(player, participantPokeIds = [], xpGain = 35) {
  if (!player || typeof player !== 'object') return [];
  ensurePokemonState(player);
  const gain = Math.max(0, Math.floor(Number(xpGain) || 0));
  const uniqueIds = Array.from(new Set(Array.isArray(participantPokeIds) ? participantPokeIds : []));
  const boxSet = new Set(player.pokemonBox);
  const results = [];

  for (const pokeId of uniqueIds) {
    const base = POKEMON_CATALOG[pokeId];
    if (!base || !boxSet.has(pokeId)) continue;
    const prev = player.pokemonStats[pokeId] && typeof player.pokemonStats[pokeId] === 'object'
      ? player.pokemonStats[pokeId]
      : { level: 1, xp: 0 };
    const oldLevel = Math.max(1, Math.min(MAX_POKEMON_LEVEL, Math.floor(Number(prev.level) || 1)));
    let level = oldLevel;
    let xp = level >= MAX_POKEMON_LEVEL ? 0 : Math.max(0, Math.floor(Number(prev.xp) || 0)) + gain;

    while (level < MAX_POKEMON_LEVEL && xp >= calcNextPokemonXp(level)) {
      xp -= calcNextPokemonXp(level);
      level += 1;
    }
    if (level >= MAX_POKEMON_LEVEL) {
      xp = 0;
    }

    player.pokemonStats[pokeId] = { level, xp };
    results.push({
      pokeId,
      name: getPokemonDisplayName(player, pokeId),
      oldLevel,
      newLevel: level,
      leveledUp: level > oldLevel,
      xp,
      nextXp: calcNextPokemonXp(level),
    });
  }

  return results;
}

export function healAllPokemonAndCrewBattleHp(player) {
  if (!player || typeof player !== 'object') return;
  player.pokemonBattleHp = {};
}

export function addCaughtPokemon(player, pokeId, catchLocation = '') {
  ensurePokemonState(player);
  if (!POKEMON_CATALOG[pokeId]) {
    return { alreadyOwned: false, bonusCash: 0, autoEquipped: false, profile: null };
  }
  if (player.pokemonBox.includes(pokeId)) {
    const bonusCash = 80;
    player.cleanMoney = Math.max(0, (Number(player.cleanMoney) || 0) + bonusCash);
    return { alreadyOwned: true, bonusCash, autoEquipped: false, profile: player.pokemonProfiles[pokeId] || null };
  }
  player.pokemonBox.push(pokeId);
  const profile = createUniquePokemonProfile(pokeId, player.pokemonProfiles, { caughtLocation: catchLocation });
  player.pokemonProfiles[pokeId] = profile;
  let autoEquipped = false;
  if (player.activePokemon.length < 2 && !player.activePokemon.includes(pokeId)) {
    player.activePokemon.push(pokeId);
    autoEquipped = true;
  }
  return { alreadyOwned: false, bonusCash: 0, autoEquipped, profile };
}

export function awardShinyPokemon(player, pokeId, catchLocation = 'IKEA-Filiale Geheimnische') {
  ensurePokemonState(player);
  if (!POKEMON_CATALOG[pokeId]) {
    return { ok: false, upgradedExisting: false, autoEquipped: false, displayName: '', stats: null };
  }
  const alreadyInBox = player.pokemonBox.includes(pokeId);
  if (!alreadyInBox) {
    player.pokemonBox.push(pokeId);
  }
  if (!player.pokemonProfiles[pokeId] || typeof player.pokemonProfiles[pokeId] !== 'object') {
    player.pokemonProfiles[pokeId] = createUniquePokemonProfile(pokeId, player.pokemonProfiles, {
      caughtLocation: catchLocation,
    });
  }
  player.pokemonProfiles[pokeId].isShiny = true;
  player.pokemonProfiles[pokeId].caughtLocation = catchLocation;
  let autoEquipped = false;
  if (player.activePokemon.length < 2 && !player.activePokemon.includes(pokeId)) {
    player.activePokemon.push(pokeId);
    autoEquipped = true;
  }
  return {
    ok: true,
    pokeId,
    upgradedExisting: alreadyInBox,
    autoEquipped,
    displayName: getPokemonDisplayName(player, pokeId),
    stats: getEffectivePokemonStats(player, pokeId),
  };
}

export function toggleActivePokemon(player, pokeId) {
  ensurePokemonState(player);
  if (!POKEMON_CATALOG[pokeId]) {
    return { ok: false, msg: 'Unbekanntes Pokémon.' };
  }
  if (!player.pokemonBox.includes(pokeId)) {
    return { ok: false, msg: `${POKEMON_CATALOG[pokeId].name} wurde noch nicht gefangen.` };
  }
  const displayName = getPokemonDisplayName(player, pokeId);
  const idx = player.activePokemon.indexOf(pokeId);
  if (idx >= 0) {
    player.activePokemon.splice(idx, 1);
    return {
      ok: true,
      equipped: false,
      msg: `${displayName} ruht jetzt in der Box.`,
    };
  }
  if (player.activePokemon.length >= 2) {
    return {
      ok: false,
      msg: 'Maximal 2 aktive Pokémon! Nimm erst eines zurück in die Box.',
    };
  }
  player.activePokemon.push(pokeId);
  return {
    ok: true,
    equipped: true,
    msg: `${displayName} ist jetzt aktiv im Team!`,
  };
}

export function getPlayerBuddyPerks(player) {
  ensurePokemonState(player);
  const active = new Set(player?.activePokemon || []);
  return {
    mauziCashMult: active.has('mauzi') ? 1.15 : 1.0,
    evoliDateMult: active.has('evoli') ? 1.15 : 1.0,
    schiggyStartShield: active.has('schiggy') ? 1 : 0,
    abraFreeEscape: active.has('abra') ? 1 : 0,
    relaxoKoReduction: active.has('relaxo') ? 0.3 : 0,
    fukanoPoliceWarn: active.has('fukano'),
    bisasamPostFightHeal: active.has('bisasam') ? 12 : 0,
    pikachuInitBonus: active.has('pikachu') ? 0.15 : 0,
    gengarStealthBonus: active.has('gengar') ? 0.2 : 0,
    glumandaBurnMult: active.has('glumanda') ? 1.2 : 1.0,
    macholloMeleeMult: active.has('machollo') ? 1.18 : 1.0,
    pummeluffSurrenderBoost: active.has('pummeluff') ? 0.18 : 0,
    entonLuckBonus: active.has('enton') ? 0.12 : 0,
    dratiniPrestige: active.has('dratini') ? 0.25 : 0,
    vulpixDodgeFlair: active.has('vulpix') ? 0.15 : 0,
    flegmonChillHeal: active.has('flegmon') ? 0.15 : 0,
    tragossoMeleeArmor: active.has('tragosso') ? 0.15 : 0,
    laprasShieldBoost: active.has('lapras') ? 0.1 : 0,
    mewXpBonus: active.has('mew') ? 0.2 : 0,
    mausHirnBonus: active.has('die_maus') ? 0.15 : 0,
    saskiaMoraleBoost: active.has('saskia') ? 0.2 : 0,
  };
}

// ---------- Pop-Art Vector Sprites for ALL 21 Gen-1 & Kult Pokémon ----------

function drawRoundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function fillStroke(ctx, fill, lw = 2.1, stroke = INK) {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = lw;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

function drawEye(ctx, x, y, rx, ry, pupilColor = INK, shine = true) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = pupilColor;
  ctx.fill();
  if (shine) {
    ctx.beginPath();
    ctx.arc(x - rx * 0.28, y - ry * 0.3, Math.max(0.7, rx * 0.38), 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }
}

const POKEMON_IMAGE_CACHE = new Map();
const POKEMON_SPRITE_IDS = [
  'pikachu', 'schiggy', 'gengar', 'glumanda', 'bisasam', 'evoli', 'pummeluff',
  'mauzi', 'enton', 'fukano', 'machollo', 'abra', 'relaxo', 'dratini',
  'vulpix', 'flegmon', 'tragosso', 'lapras', 'mew', 'die_maus', 'saskia',
  'brian_griffin', 'spongebob',
];

export function getGbaPokemonSpriteUrl(id) {
  if (!id || typeof id !== 'string') return '';
  return `./assets/gba_pokemon/${id}.png`;
}

export function getPokemonSpriteImage(pokeId) {
  if (!pokeId || typeof Image === 'undefined') return null;
  if (POKEMON_IMAGE_CACHE.has(pokeId)) return POKEMON_IMAGE_CACHE.get(pokeId);
  const img = new Image();
  img.decoding = 'async';
  img.src = `./assets/pokemon/${pokeId}.png`;
  POKEMON_IMAGE_CACHE.set(pokeId, img);
  return img;
}

export function preloadPokemonSprites() {
  if (typeof Image === 'undefined') return;
  for (const id of POKEMON_SPRITE_IDS) getPokemonSpriteImage(id);
}

if (typeof window !== 'undefined' && typeof Image !== 'undefined') {
  preloadPokemonSprites();
}

export function drawPokemonSprite(ctx, pokeId, x, y, size = 34, timeSec = 0) {
  if (!ctx) return;
  const s = size / 34;
  const phase = (timeSec || 0) * 4.2 + (pokeId ? pokeId.charCodeAt(0) * 0.7 : 0);
  const bob = Math.sin(phase) * 1.9 * s;
  const squash = 1 + Math.sin(phase * 2) * 0.025;
  const lw = Math.max(1.5, Math.min(2.6, 2.1 * (s < 0.9 ? 0.95 : 1)));

  ctx.save();
  ctx.translate(x, y);

  // Soft ink ground shadow
  ctx.beginPath();
  ctx.ellipse(0, 12.5 * s, (11.5 - bob * 0.3) * s, 4.2 * s, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(9, 13, 22, 0.28)';
  ctx.fill();

  const img = getPokemonSpriteImage(pokeId);
  if (img && img.complete && img.naturalWidth > 0) {
    const drawDim = size * 1.18;
    const dw = drawDim * (2 - squash);
    const dh = drawDim * squash;
    ctx.drawImage(img, -dw * 0.5, -dh * 0.54 + bob, dw, dh);
    ctx.restore();
    return;
  }

  ctx.translate(0, bob);
  ctx.scale(s * (2 - squash), s * squash);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (pokeId) {
    case 'pikachu': {
      // Lightning tail
      ctx.beginPath();
      ctx.moveTo(8, 5);
      ctx.lineTo(15, 1);
      ctx.lineTo(13, -4);
      ctx.lineTo(20, -11);
      ctx.lineTo(16, -12);
      ctx.lineTo(11, -5);
      ctx.lineTo(12, 0);
      ctx.lineTo(6, 3);
      ctx.closePath();
      fillStroke(ctx, '#facc15', lw);
      // Brown base on tail
      ctx.beginPath();
      ctx.moveTo(8, 5);
      ctx.lineTo(12, 2.5);
      ctx.lineTo(10.5, 0.5);
      ctx.lineTo(6.5, 2.8);
      ctx.closePath();
      ctx.fillStyle = '#92400e';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw * 0.8;
      ctx.stroke();

      // Long ears with black tips
      ctx.save();
      ctx.translate(-6, -11);
      ctx.rotate(-0.42);
      ctx.beginPath();
      ctx.ellipse(0, -6.5, 3.3, 8.8, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#fde047', lw);
      ctx.beginPath();
      ctx.ellipse(0, -11.5, 2.7, 4.1, 0, 0, Math.PI * 2);
      ctx.fillStyle = INK;
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(6, -11);
      ctx.rotate(0.45);
      ctx.beginPath();
      ctx.ellipse(0, -6.5, 3.3, 8.8, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#fde047', lw);
      ctx.beginPath();
      ctx.ellipse(0, -11.5, 2.7, 4.1, 0, 0, Math.PI * 2);
      ctx.fillStyle = INK;
      ctx.fill();
      ctx.restore();

      // Feet
      ctx.beginPath(); ctx.ellipse(-5.5, 11.2, 4.2, 2.2, -0.1, 0, Math.PI * 2); fillStroke(ctx, '#facc15', lw);
      ctx.beginPath(); ctx.ellipse(5.5, 11.2, 4.2, 2.2, 0.1, 0, Math.PI * 2); fillStroke(ctx, '#facc15', lw);

      // Chubby body + head silhouette
      ctx.beginPath();
      ctx.ellipse(0, 3.5, 10.6, 8.6, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#fde047', lw);
      ctx.beginPath();
      ctx.ellipse(0, -5.2, 10.8, 9.2, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#fde047', lw);
      // Merge neck area cleanly
      ctx.beginPath();
      ctx.ellipse(0, -0.5, 8.8, 5, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#fde047';
      ctx.fill();

      // Red cheeks
      ctx.beginPath(); ctx.arc(-6.8, -2.5, 2.9, 0, Math.PI * 2); fillStroke(ctx, '#ef4444', lw * 0.75);
      ctx.beginPath(); ctx.arc(6.8, -2.5, 2.9, 0, Math.PI * 2); fillStroke(ctx, '#ef4444', lw * 0.75);

      // Eyes, nose & smile
      drawEye(ctx, -4.1, -6.2, 2.0, 2.2);
      drawEye(ctx, 4.1, -6.2, 2.0, 2.2);
      ctx.beginPath(); ctx.arc(0, -4.2, 0.9, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-3.2, -2.2);
      ctx.quadraticCurveTo(-1.5, -0.3, 0, -2.1);
      ctx.quadraticCurveTo(1.5, -0.3, 3.2, -2.2);
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw * 0.85;
      ctx.stroke();

      // Tiny arms
      ctx.beginPath(); ctx.ellipse(-9.2, 2.2, 2.5, 4.1, 0.45, 0, Math.PI * 2); fillStroke(ctx, '#fde047', lw * 0.9);
      ctx.beginPath(); ctx.ellipse(9.2, 2.2, 2.5, 4.1, -0.45, 0, Math.PI * 2); fillStroke(ctx, '#fde047', lw * 0.9);
      break;
    }

    case 'schiggy': {
      // Curled blue tail
      ctx.beginPath();
      ctx.arc(10.5, 5.5, 5.2, -Math.PI * 0.6, Math.PI * 0.95);
      ctx.quadraticCurveTo(6.5, 6.5, 8.5, 2.5);
      ctx.closePath();
      fillStroke(ctx, '#38bdf8', lw);
      ctx.beginPath();
      ctx.arc(11.2, 5.2, 2.1, 0, Math.PI * 1.4);
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw * 0.7;
      ctx.stroke();

      // Brown shell behind
      ctx.beginPath();
      ctx.ellipse(2.5, 3.5, 10.2, 9.6, 0.12, 0, Math.PI * 2);
      fillStroke(ctx, '#92400e', lw);
      // Cream rim
      ctx.beginPath();
      ctx.ellipse(-1.2, 4.2, 9.2, 8.6, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#fef3c7', lw);
      // Belly cross lines
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = lw * 0.75;
      ctx.beginPath(); ctx.moveTo(-8.5, 4.2); ctx.lineTo(5.8, 4.2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-1.3, -3.5); ctx.lineTo(-1.3, 11.8); ctx.stroke();

      // Feet & arms
      ctx.beginPath(); ctx.ellipse(-6.5, 11, 3.6, 2.8, -0.2, 0, Math.PI * 2); fillStroke(ctx, '#38bdf8', lw);
      ctx.beginPath(); ctx.ellipse(4.5, 11, 3.6, 2.8, 0.2, 0, Math.PI * 2); fillStroke(ctx, '#38bdf8', lw);
      ctx.beginPath(); ctx.ellipse(-9.8, 1.5, 3.1, 2.5, 0.4, 0, Math.PI * 2); fillStroke(ctx, '#38bdf8', lw);
      ctx.beginPath(); ctx.ellipse(8.2, 1.5, 3.1, 2.5, -0.4, 0, Math.PI * 2); fillStroke(ctx, '#38bdf8', lw);

      // Cute round blue head
      ctx.beginPath();
      ctx.arc(-1, -6.2, 9.2, 0, Math.PI * 2);
      fillStroke(ctx, '#38bdf8', lw);
      // Specular forehead shine
      ctx.beginPath(); ctx.ellipse(-4.5, -10.5, 2.6, 1.3, -0.45, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.fill();

      drawEye(ctx, -4.5, -6.8, 2.2, 2.6);
      drawEye(ctx, 2.5, -6.8, 2.2, 2.6);
      ctx.beginPath();
      ctx.arc(-1, -3.2, 3.6, 0.15, Math.PI - 0.15);
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw * 0.85;
      ctx.stroke();
      break;
    }

    case 'gengar': {
      // Spiky purple shadow silhouette
      ctx.beginPath();
      ctx.moveTo(-12.5, 6);
      ctx.quadraticCurveTo(-15, -2, -11.5, -9);
      ctx.lineTo(-10.5, -16.5);
      ctx.lineTo(-5, -11.5);
      ctx.lineTo(-2.5, -15.5);
      ctx.lineTo(0.2, -12);
      ctx.lineTo(2.8, -15.8);
      ctx.lineTo(5.2, -11.5);
      ctx.lineTo(10.8, -16.5);
      ctx.lineTo(11.6, -9);
      ctx.quadraticCurveTo(15, -2, 12.5, 6);
      ctx.lineTo(14.5, 11.2);
      ctx.lineTo(9.2, 11.5);
      ctx.quadraticCurveTo(0, 14, -9.2, 11.5);
      ctx.lineTo(-14.5, 11.2);
      ctx.closePath();
      fillStroke(ctx, '#7e22ce', lw);

      // Stubby arms
      ctx.beginPath(); ctx.ellipse(-12.5, 2.5, 3.4, 5.2, 0.45, 0, Math.PI * 2); fillStroke(ctx, '#7e22ce', lw);
      ctx.beginPath(); ctx.ellipse(12.5, 2.5, 3.4, 5.2, -0.45, 0, Math.PI * 2); fillStroke(ctx, '#7e22ce', lw);

      // Subtle purple highlight
      ctx.beginPath(); ctx.ellipse(-5, -5.5, 4.5, 2.4, -0.35, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(192, 132, 252, 0.42)'; ctx.fill();

      // Angry glowing red eyes
      ctx.beginPath();
      ctx.moveTo(-8.8, -6.8); ctx.lineTo(-2.2, -3.5); ctx.lineTo(-7.2, -1.2); ctx.closePath();
      fillStroke(ctx, '#ef4444', lw * 0.8);
      ctx.beginPath();
      ctx.moveTo(8.8, -6.8); ctx.lineTo(2.2, -3.5); ctx.lineTo(7.2, -1.2); ctx.closePath();
      fillStroke(ctx, '#ef4444', lw * 0.8);
      drawEye(ctx, -5.6, -3.8, 0.9, 1.3, '#090d16', false);
      drawEye(ctx, 5.6, -3.8, 0.9, 1.3, '#090d16', false);

      // Wide mischievous grin
      ctx.beginPath();
      ctx.moveTo(-9.5, 1.5);
      ctx.quadraticCurveTo(0, 10.5, 9.5, 1.5);
      ctx.quadraticCurveTo(0, 4.2, -9.5, 1.5);
      ctx.closePath();
      fillStroke(ctx, '#ffffff', lw * 0.9);
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw * 0.7;
      for (const tx of [-5.2, -1.8, 1.8, 5.2]) {
        ctx.beginPath(); ctx.moveTo(tx, 2.2); ctx.lineTo(tx, 6.2); ctx.stroke();
      }
      break;
    }

    case 'glumanda': {
      // Tail + animated flame
      ctx.beginPath();
      ctx.moveTo(7.5, 6.5);
      ctx.quadraticCurveTo(15.5, 5.5, 14.5, -2.5);
      ctx.quadraticCurveTo(12, -1, 10.5, 2.5);
      ctx.lineTo(6.5, 3);
      ctx.closePath();
      fillStroke(ctx, '#f97316', lw);

      const flicker = 1 + Math.sin(phase * 3.1) * 0.16;
      ctx.save();
      ctx.translate(14.5, -4.2);
      ctx.scale(flicker, flicker);
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.quadraticCurveTo(5.2, -1, 3.2, 2.8);
      ctx.arc(0, 2.8, 3.2, 0, Math.PI);
      ctx.quadraticCurveTo(-5.2, -1, 0, -6.5);
      ctx.closePath();
      fillStroke(ctx, '#ef4444', lw * 0.8);
      ctx.beginPath();
      ctx.arc(0, 2.2, 2.0, 0, Math.PI * 2);
      ctx.fillStyle = '#fde047';
      ctx.fill();
      ctx.restore();

      // Feet
      ctx.beginPath(); ctx.ellipse(-5.2, 11.2, 3.8, 2.5, -0.15, 0, Math.PI * 2); fillStroke(ctx, '#f97316', lw);
      ctx.beginPath(); ctx.ellipse(4.8, 11.2, 3.8, 2.5, 0.15, 0, Math.PI * 2); fillStroke(ctx, '#f97316', lw);

      // Torso + cream belly
      ctx.beginPath();
      ctx.ellipse(-0.5, 4.2, 8.6, 8.0, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#f97316', lw);
      ctx.beginPath();
      ctx.ellipse(-1.2, 5.4, 5.4, 5.8, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#fef3c7';
      ctx.fill();

      // Tiny arms
      ctx.beginPath(); ctx.ellipse(-9.2, 2.8, 3.1, 2.2, 0.5, 0, Math.PI * 2); fillStroke(ctx, '#f97316', lw);
      ctx.beginPath(); ctx.ellipse(7.5, 2.8, 3.1, 2.2, -0.5, 0, Math.PI * 2); fillStroke(ctx, '#f97316', lw);

      // Head
      ctx.beginPath();
      ctx.ellipse(-1, -6.5, 9.2, 8.6, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#f97316', lw);

      // Expressive teal-dark eyes
      drawEye(ctx, -4.6, -6.8, 2.1, 2.6, '#0f172a');
      drawEye(ctx, 2.6, -6.8, 2.1, 2.6, '#0f172a');
      // Smile + tiny fang
      ctx.beginPath();
      ctx.arc(-1, -3.2, 3.5, 0.1, Math.PI - 0.1);
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw * 0.85;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(1.2, -1.8); ctx.lineTo(2.4, -0.1); ctx.lineTo(3.2, -2.1); ctx.closePath();
      ctx.fillStyle = '#ffffff'; ctx.fill();
      break;
    }

    case 'bisasam': {
      // Big layered green bulb on back
      ctx.beginPath();
      ctx.moveTo(3, -15.5);
      ctx.quadraticCurveTo(13, -11, 11.5, -1.5);
      ctx.quadraticCurveTo(4, 3, -3.5, -2.5);
      ctx.quadraticCurveTo(-5, -11.5, 3, -15.5);
      ctx.closePath();
      fillStroke(ctx, '#16a34a', lw);
      ctx.beginPath();
      ctx.moveTo(3, -14.8);
      ctx.quadraticCurveTo(6.5, -7, 4.5, -1.2);
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = lw * 0.85;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(3, -14.8);
      ctx.quadraticCurveTo(-0.5, -7.5, 0.5, -1.5);
      ctx.stroke();

      // Sturdy legs
      drawRoundRect(ctx, -9.5, 5, 5.2, 7.2, 2.4); fillStroke(ctx, '#14b8a6', lw);
      drawRoundRect(ctx, 3.2, 5, 5.2, 7.2, 2.4); fillStroke(ctx, '#14b8a6', lw);

      // Wide teal body
      ctx.beginPath();
      ctx.ellipse(-0.5, 4.2, 10.6, 6.8, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#2dd4bf', lw);

      // Cute ears
      ctx.beginPath();
      ctx.moveTo(-10.5, -4); ctx.lineTo(-9.5, -11.5); ctx.lineTo(-4.8, -6.8); ctx.closePath();
      fillStroke(ctx, '#2dd4bf', lw);
      ctx.beginPath();
      ctx.moveTo(3.2, -5.5); ctx.lineTo(4.2, -11); ctx.lineTo(-0.8, -6.8); ctx.closePath();
      fillStroke(ctx, '#2dd4bf', lw);

      // Head
      ctx.beginPath();
      ctx.ellipse(-2.8, -2.5, 9.6, 7.4, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#2dd4bf', lw);
      // Darker teal spots
      ctx.fillStyle = '#0f766e';
      ctx.beginPath(); ctx.ellipse(-5.5, -7, 2.2, 1.3, -0.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(5.5, 3, 2.1, 1.4, 0.2, 0, Math.PI * 2); ctx.fill();

      // Red-dark friendly eyes
      drawEye(ctx, -6.8, -2.2, 2.2, 2.4, '#991b1b');
      drawEye(ctx, 1.1, -2.2, 2.2, 2.4, '#991b1b');
      ctx.beginPath();
      ctx.moveTo(-6.2, 2.2);
      ctx.quadraticCurveTo(-2.8, 4.4, 0.8, 2.2);
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw * 0.85;
      ctx.stroke();
      break;
    }

    case 'evoli': {
      // Fluffy tail
      ctx.beginPath();
      ctx.moveTo(6.5, 5.5);
      ctx.quadraticCurveTo(17, 3.5, 16, -5.5);
      ctx.quadraticCurveTo(11, -4, 7.2, 1.8);
      ctx.closePath();
      fillStroke(ctx, '#b45309', lw);
      ctx.beginPath();
      ctx.moveTo(11.5, -2.8);
      ctx.quadraticCurveTo(15.8, -6.5, 16.5, -3.5);
      ctx.quadraticCurveTo(16.8, 0.5, 12.2, 1.2);
      ctx.closePath();
      fillStroke(ctx, '#fef3c7', lw * 0.8);

      // Long pointed ears
      ctx.save();
      ctx.translate(-6.2, -9.8);
      ctx.rotate(-0.42);
      ctx.beginPath(); ctx.ellipse(0, -6, 3.8, 8.2, 0, 0, Math.PI * 2); fillStroke(ctx, '#b45309', lw);
      ctx.beginPath(); ctx.ellipse(0, -5.6, 1.9, 5.2, 0, 0, Math.PI * 2); ctx.fillStyle = '#451a03'; ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(4.8, -9.8);
      ctx.rotate(0.42);
      ctx.beginPath(); ctx.ellipse(0, -6, 3.8, 8.2, 0, 0, Math.PI * 2); fillStroke(ctx, '#b45309', lw);
      ctx.beginPath(); ctx.ellipse(0, -5.6, 1.9, 5.2, 0, 0, Math.PI * 2); ctx.fillStyle = '#451a03'; ctx.fill();
      ctx.restore();

      // Paws
      ctx.beginPath(); ctx.ellipse(-5.2, 11.2, 3.2, 2.3, 0, 0, Math.PI * 2); fillStroke(ctx, '#b45309', lw);
      ctx.beginPath(); ctx.ellipse(4.4, 11.2, 3.2, 2.3, 0, 0, Math.PI * 2); fillStroke(ctx, '#b45309', lw);

      // Body
      ctx.beginPath(); ctx.ellipse(-0.4, 5.2, 7.8, 6.8, 0, 0, Math.PI * 2); fillStroke(ctx, '#b45309', lw);

      // Fluffy cream collar
      ctx.beginPath();
      ctx.moveTo(-9.5, 0.2);
      ctx.quadraticCurveTo(-8.5, 5.8, -3.5, 5.8);
      ctx.lineTo(-0.5, 8.5);
      ctx.lineTo(2.8, 5.8);
      ctx.quadraticCurveTo(8, 5.8, 8.8, 0.2);
      ctx.quadraticCurveTo(0, -2.5, -9.5, 0.2);
      ctx.closePath();
      fillStroke(ctx, '#fef3c7', lw);

      // Head
      ctx.beginPath(); ctx.ellipse(-0.6, -5.2, 9.4, 8.2, 0, 0, Math.PI * 2); fillStroke(ctx, '#b45309', lw);
      drawEye(ctx, -4.2, -5.6, 2.2, 2.6, '#292524');
      drawEye(ctx, 3.1, -5.6, 2.2, 2.6, '#292524');
      ctx.beginPath(); ctx.arc(-0.5, -3.0, 1.0, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill();
      ctx.beginPath(); ctx.arc(-0.5, -1.8, 2.5, 0.15, Math.PI - 0.15); ctx.strokeStyle = INK; ctx.lineWidth = lw * 0.8; ctx.stroke();
      break;
    }

    case 'pummeluff': {
      // Pointed ears
      ctx.beginPath();
      ctx.moveTo(-10.5, -4); ctx.lineTo(-11.5, -15.2); ctx.lineTo(-3.2, -10.2); ctx.closePath();
      fillStroke(ctx, '#f9a8d4', lw);
      ctx.beginPath();
      ctx.moveTo(-9.8, -7.2); ctx.lineTo(-10.2, -12.6); ctx.lineTo(-5.8, -9.8); ctx.closePath();
      ctx.fillStyle = '#9d174d'; ctx.fill();

      ctx.beginPath();
      ctx.moveTo(10.5, -4); ctx.lineTo(11.5, -15.2); ctx.lineTo(3.2, -10.2); ctx.closePath();
      fillStroke(ctx, '#f9a8d4', lw);
      ctx.beginPath();
      ctx.moveTo(9.8, -7.2); ctx.lineTo(10.2, -12.6); ctx.lineTo(5.8, -9.8); ctx.closePath();
      ctx.fillStyle = '#9d174d'; ctx.fill();

      // Feet & stubby arms
      ctx.beginPath(); ctx.ellipse(-5.5, 11.4, 4.4, 2.3, -0.1, 0, Math.PI * 2); fillStroke(ctx, '#f472b6', lw);
      ctx.beginPath(); ctx.ellipse(5.5, 11.4, 4.4, 2.3, 0.1, 0, Math.PI * 2); fillStroke(ctx, '#f472b6', lw);
      ctx.beginPath(); ctx.ellipse(-12.2, 2.2, 2.8, 3.8, 0.55, 0, Math.PI * 2); fillStroke(ctx, '#f9a8d4', lw);
      ctx.beginPath(); ctx.ellipse(12.2, 2.2, 2.8, 3.8, -0.55, 0, Math.PI * 2); fillStroke(ctx, '#f9a8d4', lw);

      // Plump pink ball body
      ctx.beginPath();
      ctx.arc(0, 0, 12.2, 0, Math.PI * 2);
      fillStroke(ctx, '#f9a8d4', lw);

      // Iconic forehead swirl curl
      ctx.beginPath();
      ctx.moveTo(-2, -11.5);
      ctx.quadraticCurveTo(6.5, -12.8, 5.2, -6.8);
      ctx.quadraticCurveTo(3.6, -2.8, -0.5, -4.8);
      ctx.quadraticCurveTo(-2.5, -6.2, -0.4, -7.6);
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw * 0.9;
      ctx.stroke();

      // Big sparkling teal eyes
      ctx.beginPath(); ctx.arc(-4.8, -1.2, 3.7, 0, Math.PI * 2); fillStroke(ctx, '#ffffff', lw * 0.8);
      ctx.beginPath(); ctx.arc(-4.6, -1.0, 2.5, 0, Math.PI * 2); ctx.fillStyle = '#0d9488'; ctx.fill();
      ctx.beginPath(); ctx.arc(-5.6, -2.2, 1.0, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();

      ctx.beginPath(); ctx.arc(4.8, -1.2, 3.7, 0, Math.PI * 2); fillStroke(ctx, '#ffffff', lw * 0.8);
      ctx.beginPath(); ctx.arc(4.6, -1.0, 2.5, 0, Math.PI * 2); ctx.fillStyle = '#0d9488'; ctx.fill();
      ctx.beginPath(); ctx.arc(3.6, -2.2, 1.0, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();

      // Tiny happy smile
      ctx.beginPath(); ctx.arc(0, 3.4, 2.6, 0.15, Math.PI - 0.15);
      ctx.strokeStyle = INK; ctx.lineWidth = lw * 0.85; ctx.stroke();
      break;
    }

    case 'mauzi': {
      // Curled tail with brown tip
      ctx.beginPath();
      ctx.moveTo(7.5, 7);
      ctx.quadraticCurveTo(16.5, 4, 15.5, -4.5);
      ctx.quadraticCurveTo(15.2, -8.5, 11.8, -7.2);
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw + 3.2;
      ctx.stroke();
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.beginPath(); ctx.arc(11.6, -7.0, 2.4, 0, Math.PI * 2); fillStroke(ctx, '#78350f', lw * 0.75);

      // Ears
      ctx.beginPath();
      ctx.moveTo(-9.5, -7); ctx.lineTo(-10.8, -15.5); ctx.lineTo(-3.2, -10.8); ctx.closePath();
      fillStroke(ctx, '#78350f', lw);
      ctx.beginPath();
      ctx.moveTo(9.5, -7); ctx.lineTo(10.8, -15.5); ctx.lineTo(3.2, -10.8); ctx.closePath();
      fillStroke(ctx, '#78350f', lw);

      // Body & paws
      ctx.beginPath(); ctx.ellipse(-4.8, 11.2, 3.1, 2.2, 0, 0, Math.PI * 2); fillStroke(ctx, '#78350f', lw);
      ctx.beginPath(); ctx.ellipse(4.8, 11.2, 3.1, 2.2, 0, 0, Math.PI * 2); fillStroke(ctx, '#78350f', lw);
      ctx.beginPath(); ctx.ellipse(0, 5.2, 7.8, 6.8, 0, 0, Math.PI * 2); fillStroke(ctx, '#fef3c7', lw);

      // Cream cat head
      ctx.beginPath(); ctx.ellipse(0, -4.8, 10.6, 8.2, 0, 0, Math.PI * 2); fillStroke(ctx, '#fef3c7', lw);

      // Gold forehead coin (Koban)
      drawRoundRect(ctx, -2.5, -13.2, 5.0, 7.4, 2.4);
      fillStroke(ctx, '#facc15', lw * 0.85);
      ctx.beginPath(); ctx.moveTo(0, -11.2); ctx.lineTo(0, -7.8);
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = lw * 0.75; ctx.stroke();

      // Side whiskers
      ctx.strokeStyle = INK; ctx.lineWidth = lw * 0.7;
      for (const side of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(side * 8.2, -4.5); ctx.lineTo(side * 14.5, -5.8); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(side * 8.2, -2.2); ctx.lineTo(side * 14.5, -1.6); ctx.stroke();
      }

      // Sly eyes & grin
      drawEye(ctx, -4.4, -4.2, 1.9, 2.3);
      drawEye(ctx, 4.4, -4.2, 1.9, 2.3);
      ctx.beginPath();
      ctx.moveTo(-3.4, -0.5);
      ctx.quadraticCurveTo(0, 2.4, 3.4, -0.5);
      ctx.strokeStyle = INK; ctx.lineWidth = lw * 0.85; ctx.stroke();
      break;
    }

    case 'enton': {
      // Three black head hairs
      ctx.strokeStyle = INK;
      ctx.lineWidth = lw * 1.1;
      ctx.beginPath(); ctx.moveTo(-1, -13); ctx.lineTo(-4.5, -17.2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(0, -18.2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(1, -13); ctx.lineTo(4.5, -17.2); ctx.stroke();

      // Feet
      ctx.beginPath(); ctx.ellipse(-5.2, 11.4, 4.2, 2.2, -0.1, 0, Math.PI * 2); fillStroke(ctx, '#fde68a', lw);
      ctx.beginPath(); ctx.ellipse(5.2, 11.4, 4.2, 2.2, 0.1, 0, Math.PI * 2); fillStroke(ctx, '#fde68a', lw);

      // Chubby duck body + flipper wings
      ctx.beginPath(); ctx.ellipse(0, 4.2, 10.2, 8.2, 0, 0, Math.PI * 2); fillStroke(ctx, '#facc15', lw);
      ctx.beginPath(); ctx.ellipse(-10.5, 2.6, 2.8, 5.2, 0.45, 0, Math.PI * 2); fillStroke(ctx, '#facc15', lw);
      ctx.beginPath(); ctx.ellipse(10.5, 2.6, 2.8, 5.2, -0.45, 0, Math.PI * 2); fillStroke(ctx, '#facc15', lw);

      // Head
      ctx.beginPath(); ctx.ellipse(0, -5.8, 9.2, 7.6, 0, 0, Math.PI * 2); fillStroke(ctx, '#facc15', lw);

      // Wide cream duck bill
      ctx.beginPath();
      ctx.ellipse(0, -1.8, 6.2, 3.2, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#fef3c7', lw * 0.9);
      ctx.beginPath(); ctx.arc(-1.8, -2.5, 0.7, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill();
      ctx.beginPath(); ctx.arc(1.8, -2.5, 0.7, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill();

      // Bewildered wide eyes
      ctx.beginPath(); ctx.arc(-4.2, -7.2, 2.9, 0, Math.PI * 2); fillStroke(ctx, '#ffffff', lw * 0.8);
      ctx.beginPath(); ctx.arc(4.2, -7.2, 2.9, 0, Math.PI * 2); fillStroke(ctx, '#ffffff', lw * 0.8);
      ctx.beginPath(); ctx.arc(-4.1, -7.2, 0.95, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill();
      ctx.beginPath(); ctx.arc(4.1, -7.2, 0.95, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill();
      break;
    }

    case 'fukano': {
      // Fluffy cream tail
      ctx.beginPath();
      ctx.ellipse(11.5, 2.5, 5.2, 6.4, 0.45, 0, Math.PI * 2);
      fillStroke(ctx, '#fef3c7', lw);

      // Legs
      drawRoundRect(ctx, -7.5, 6.5, 4.4, 6.2, 2); fillStroke(ctx, '#f97316', lw);
      drawRoundRect(ctx, 2.8, 6.5, 4.4, 6.2, 2); fillStroke(ctx, '#f97316', lw);

      // Striped orange body
      ctx.beginPath(); ctx.ellipse(-0.2, 4.2, 9.2, 7.2, 0, 0, Math.PI * 2); fillStroke(ctx, '#f97316', lw);
      ctx.strokeStyle = INK; ctx.lineWidth = lw * 0.9;
      ctx.beginPath(); ctx.moveTo(-6, 4.5); ctx.lineTo(-2.5, 5.8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(4.2, 3.8); ctx.lineTo(7.2, 5.0); ctx.stroke();

      // Fluffy cream neck ruff
      ctx.beginPath();
      ctx.ellipse(-0.5, -0.5, 8.6, 4.6, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#fef3c7', lw);

      // Ears
      ctx.beginPath();
      ctx.moveTo(-9.2, -7.2); ctx.lineTo(-10.5, -14.8); ctx.lineTo(-4.0, -10.2); ctx.closePath();
      fillStroke(ctx, '#f97316', lw);
      ctx.beginPath();
      ctx.moveTo(8.5, -7.2); ctx.lineTo(9.8, -14.8); ctx.lineTo(3.5, -10.2); ctx.closePath();
      fillStroke(ctx, '#f97316', lw);

      // Head + cream hair tuft
      ctx.beginPath(); ctx.ellipse(-0.4, -6.2, 9.4, 7.8, 0, 0, Math.PI * 2); fillStroke(ctx, '#f97316', lw);
      ctx.beginPath();
      ctx.ellipse(-0.4, -12.6, 5.6, 3.6, -0.05, 0, Math.PI * 2);
      fillStroke(ctx, '#fef3c7', lw * 0.9);
      // Forehead stripes
      ctx.beginPath(); ctx.moveTo(-7.2, -8.5); ctx.lineTo(-4.6, -7.2); ctx.strokeStyle = INK; ctx.lineWidth = lw * 0.85; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(6.4, -8.5); ctx.lineTo(3.8, -7.2); ctx.stroke();

      drawEye(ctx, -4.2, -6.0, 2.0, 2.3);
      drawEye(ctx, 3.5, -6.0, 2.0, 2.3);
      ctx.beginPath(); ctx.ellipse(-0.4, -3.5, 1.4, 1.0, 0, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill();
      ctx.beginPath(); ctx.arc(-0.4, -2.2, 2.8, 0.1, Math.PI - 0.1); ctx.strokeStyle = INK; ctx.lineWidth = lw * 0.8; ctx.stroke();
      break;
    }

    case 'machollo': {
      // Fighter tail
      ctx.beginPath(); ctx.ellipse(9.5, 6.2, 5.2, 2.5, -0.35, 0, Math.PI * 2); fillStroke(ctx, '#94a3b8', lw);

      // Legs
      drawRoundRect(ctx, -7.2, 6, 5.2, 6.6, 2.2); fillStroke(ctx, '#94a3b8', lw);
      drawRoundRect(ctx, 2.0, 6, 5.2, 6.6, 2.2); fillStroke(ctx, '#94a3b8', lw);

      // Muscular torso + dark belt shorts
      ctx.beginPath(); ctx.ellipse(0, 3.2, 9.8, 7.6, 0, 0, Math.PI * 2); fillStroke(ctx, '#94a3b8', lw);
      ctx.beginPath(); ctx.rect(-7.4, 4.5, 14.8, 3.4); fillStroke(ctx, '#334155', lw * 0.85);
      ctx.beginPath(); ctx.rect(-2.1, 4.5, 4.2, 3.4); fillStroke(ctx, '#facc15', lw * 0.75);

      // Strong arms & clenched fists
      ctx.beginPath(); ctx.ellipse(-11.2, 1.2, 3.8, 4.6, 0.35, 0, Math.PI * 2); fillStroke(ctx, '#94a3b8', lw);
      ctx.beginPath(); ctx.ellipse(11.2, 1.2, 3.8, 4.6, -0.35, 0, Math.PI * 2); fillStroke(ctx, '#94a3b8', lw);

      // Head + 3 beige ridges
      ctx.beginPath(); ctx.ellipse(0, -6.5, 8.6, 7.8, 0, 0, Math.PI * 2); fillStroke(ctx, '#94a3b8', lw);
      for (const rx of [-4.5, 0, 4.5]) {
        drawRoundRect(ctx, rx - 1.6, -15.6, 3.2, 5.8, 1.5);
        fillStroke(ctx, '#e2d5c1', lw * 0.8);
      }

      // Fierce red-accent eyes & determined grin
      drawEye(ctx, -3.9, -6.4, 2.2, 2.0, '#dc2626');
      drawEye(ctx, 3.9, -6.4, 2.2, 2.0, '#dc2626');
      ctx.beginPath(); ctx.moveTo(-6.2, -8.5); ctx.lineTo(-1.8, -7.2); ctx.strokeStyle = INK; ctx.lineWidth = lw * 0.85; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(6.2, -8.5); ctx.lineTo(1.8, -7.2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-3.2, -2.5); ctx.lineTo(3.2, -2.5); ctx.stroke();
      break;
    }

    case 'abra': {
      // Ringed tail
      ctx.beginPath();
      ctx.moveTo(6.8, 6.2);
      ctx.quadraticCurveTo(15.5, 4.8, 14.2, -2.5);
      ctx.lineTo(11.2, -1.8);
      ctx.quadraticCurveTo(11.5, 2.8, 6.2, 3.2);
      ctx.closePath();
      fillStroke(ctx, '#facc15', lw);
      ctx.beginPath(); ctx.moveTo(10.5, 1.2); ctx.lineTo(14.5, 1.2);
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = lw * 0.9; ctx.stroke();

      // Ears
      ctx.beginPath();
      ctx.moveTo(-8.5, -7.2); ctx.lineTo(-11.2, -15.5); ctx.lineTo(-2.8, -10.5); ctx.closePath();
      fillStroke(ctx, '#facc15', lw);
      ctx.beginPath();
      ctx.moveTo(8.5, -7.2); ctx.lineTo(11.2, -15.5); ctx.lineTo(2.8, -10.5); ctx.closePath();
      fillStroke(ctx, '#facc15', lw);

      // Feet & slim yellow body
      ctx.beginPath(); ctx.ellipse(-4.5, 11.2, 3.4, 2.1, 0, 0, Math.PI * 2); fillStroke(ctx, '#facc15', lw);
      ctx.beginPath(); ctx.ellipse(4.5, 11.2, 3.4, 2.1, 0, 0, Math.PI * 2); fillStroke(ctx, '#facc15', lw);
      ctx.beginPath(); ctx.ellipse(0, 4.5, 7.2, 6.8, 0, 0, Math.PI * 2); fillStroke(ctx, '#facc15', lw);
      // Brown psychic shoulder armor
      ctx.beginPath(); ctx.ellipse(-6.8, 1.8, 3.8, 2.6, 0.4, 0, Math.PI * 2); fillStroke(ctx, '#78350f', lw * 0.9);
      ctx.beginPath(); ctx.ellipse(6.8, 1.8, 3.8, 2.6, -0.4, 0, Math.PI * 2); fillStroke(ctx, '#78350f', lw * 0.9);
      ctx.beginPath(); ctx.rect(-3.2, 0.5, 6.4, 6.8); fillStroke(ctx, '#78350f', lw * 0.8);

      // Triangular fox head
      ctx.beginPath();
      ctx.moveTo(0, -12.6);
      ctx.quadraticCurveTo(10.8, -10.8, 9.5, -2.5);
      ctx.quadraticCurveTo(0, 2.4, -9.5, -2.5);
      ctx.quadraticCurveTo(-10.8, -10.8, 0, -12.6);
      ctx.closePath();
      fillStroke(ctx, '#fde047', lw);

      // Serene closed slanted eyes
      ctx.strokeStyle = INK; ctx.lineWidth = lw * 1.05;
      ctx.beginPath(); ctx.moveTo(-6.8, -6.2); ctx.lineTo(-2.2, -4.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(6.8, -6.2); ctx.lineTo(2.2, -4.5); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -2.2, 1.8, 0.2, Math.PI - 0.2); ctx.lineWidth = lw * 0.75; ctx.stroke();
      break;
    }

    case 'relaxo': {
      // Big round teal body
      ctx.beginPath();
      ctx.ellipse(0, 2.8, 13.8, 11.4, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#0f766e', lw);
      // Cream massive belly
      ctx.beginPath();
      ctx.ellipse(0, 4.6, 10.6, 8.6, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#fef3c7';
      ctx.fill();

      // Stubby arms
      ctx.beginPath(); ctx.ellipse(-13.2, 0.8, 3.6, 5.2, 0.45, 0, Math.PI * 2); fillStroke(ctx, '#0f766e', lw);
      ctx.beginPath(); ctx.ellipse(13.2, 0.8, 3.6, 5.2, -0.45, 0, Math.PI * 2); fillStroke(ctx, '#0f766e', lw);

      // Big round feet with cream pads
      ctx.beginPath(); ctx.ellipse(-7.8, 11.4, 4.8, 3.6, -0.15, 0, Math.PI * 2); fillStroke(ctx, '#fef3c7', lw);
      ctx.beginPath(); ctx.ellipse(7.8, 11.4, 4.8, 3.6, 0.15, 0, Math.PI * 2); fillStroke(ctx, '#fef3c7', lw);

      // Small pointed ears
      ctx.beginPath();
      ctx.moveTo(-8.5, -9.2); ctx.lineTo(-9.2, -15.5); ctx.lineTo(-3.8, -11.5); ctx.closePath();
      fillStroke(ctx, '#0f766e', lw);
      ctx.beginPath();
      ctx.moveTo(8.5, -9.2); ctx.lineTo(9.2, -15.5); ctx.lineTo(3.8, -11.5); ctx.closePath();
      fillStroke(ctx, '#0f766e', lw);

      // Head
      ctx.beginPath(); ctx.ellipse(0, -7.2, 9.4, 7.6, 0, 0, Math.PI * 2); fillStroke(ctx, '#0f766e', lw);
      ctx.beginPath(); ctx.ellipse(0, -6.2, 7.2, 5.8, 0, 0, Math.PI * 2); ctx.fillStyle = '#fef3c7'; ctx.fill();

      // Sleepy happy eyes & tiny tusks
      ctx.strokeStyle = INK; ctx.lineWidth = lw * 0.95;
      ctx.beginPath(); ctx.moveTo(-5.6, -7.6); ctx.lineTo(-2.0, -7.6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(2.0, -7.6); ctx.lineTo(5.6, -7.6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-3.6, -3.5); ctx.lineTo(3.6, -3.5); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(-2.8, -3.5); ctx.lineTo(-2.1, -5.0); ctx.lineTo(-1.3, -3.5); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(1.3, -3.5); ctx.lineTo(2.1, -5.0); ctx.lineTo(2.8, -3.5); ctx.closePath(); ctx.fill();
      break;
    }

    case 'dratini': {
      // Coiled graceful blue serpent tail
      ctx.beginPath();
      ctx.ellipse(2, 8.8, 12.2, 4.8, -0.06, 0, Math.PI * 2);
      fillStroke(ctx, '#3b82f6', lw);
      ctx.beginPath();
      ctx.ellipse(-2, 4.5, 9.6, 4.5, 0.12, 0, Math.PI * 2);
      fillStroke(ctx, '#3b82f6', lw);
      ctx.beginPath();
      ctx.ellipse(0.5, 9.2, 9.2, 2.2, -0.06, 0, Math.PI);
      ctx.fillStyle = '#e0f2fe'; ctx.fill();

      // Neck rising smoothly
      drawRoundRect(ctx, -4.8, -6.5, 8.2, 12, 4);
      fillStroke(ctx, '#3b82f6', lw);
      ctx.beginPath(); ctx.rect(-3.0, -5.0, 4.2, 9.6); ctx.fillStyle = '#e0f2fe'; ctx.fill();

      // White wing-fins on sides of head
      ctx.beginPath();
      ctx.moveTo(-6.8, -7.8); ctx.lineTo(-14.2, -13.5); ctx.lineTo(-11.8, -5.8); ctx.lineTo(-6.5, -5.5); ctx.closePath();
      fillStroke(ctx, '#f8fafc', lw * 0.9);
      ctx.beginPath();
      ctx.moveTo(5.8, -7.8); ctx.lineTo(13.2, -13.5); ctx.lineTo(10.8, -5.8); ctx.lineTo(5.5, -5.5); ctx.closePath();
      fillStroke(ctx, '#f8fafc', lw * 0.9);

      // Dragon head
      ctx.beginPath(); ctx.ellipse(-0.5, -8.2, 8.2, 6.8, 0, 0, Math.PI * 2); fillStroke(ctx, '#3b82f6', lw);
      // Cute white round snout
      ctx.beginPath(); ctx.ellipse(-0.5, -4.6, 4.2, 2.8, 0, 0, Math.PI * 2); fillStroke(ctx, '#f8fafc', lw * 0.85);
      // Glossy white forehead pearl
      ctx.beginPath(); ctx.arc(-0.5, -11.4, 2.0, 0, Math.PI * 2); fillStroke(ctx, '#e0f2fe', lw * 0.7);
      // Big expressive eyes
      drawEye(ctx, -4.0, -8.6, 2.0, 2.4, '#1e3a8a');
      drawEye(ctx, 3.0, -8.6, 2.0, 2.4, '#1e3a8a');
      break;
    }

    case 'vulpix': {
      // 6 curled orange-rust tail fans behind
      for (const ang of [-0.95, -0.5, 0.0, 0.48]) {
        ctx.save();
        ctx.translate(6.5, 3.5);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.ellipse(6.5, -2.5, 4.6, 2.5, -0.4, 0, Math.PI * 2);
        fillStroke(ctx, '#ea580c', lw * 0.85);
        ctx.beginPath();
        ctx.arc(9.8, -4.2, 2.2, 0, Math.PI * 2);
        fillStroke(ctx, '#fb923c', lw * 0.75);
        ctx.restore();
      }
      // Slender paws
      ctx.beginPath(); ctx.ellipse(-5.2, 11.0, 2.9, 2.2, 0, 0, Math.PI * 2); fillStroke(ctx, '#7c2d12', lw * 0.9);
      ctx.beginPath(); ctx.ellipse(4.4, 11.0, 2.9, 2.2, 0, 0, Math.PI * 2); fillStroke(ctx, '#7c2d12', lw * 0.9);
      // Warm rust fox body + cream belly
      ctx.beginPath(); ctx.ellipse(-0.6, 4.8, 8.2, 6.6, 0, 0, Math.PI * 2); fillStroke(ctx, '#c2410c', lw);
      ctx.beginPath(); ctx.ellipse(-1.2, 5.8, 4.6, 4.6, 0, 0, Math.PI * 2); ctx.fillStyle = '#fef3c7'; ctx.fill();
      // Pointed ears
      ctx.beginPath(); ctx.moveTo(-8.8, -7.2); ctx.lineTo(-10.5, -15.2); ctx.lineTo(-3.6, -10.5); ctx.closePath(); fillStroke(ctx, '#c2410c', lw);
      ctx.beginPath(); ctx.moveTo(6.8, -7.2); ctx.lineTo(8.5, -15.2); ctx.lineTo(1.8, -10.5); ctx.closePath(); fillStroke(ctx, '#c2410c', lw);
      // Fox head + 3 curly reddish-orange bangs
      ctx.beginPath(); ctx.ellipse(-0.8, -5.8, 8.8, 7.6, 0, 0, Math.PI * 2); fillStroke(ctx, '#c2410c', lw);
      for (const bx of [-3.4, 0, 3.2]) {
        ctx.beginPath(); ctx.arc(bx - 0.6, -12.2, 2.8, 0, Math.PI * 2); fillStroke(ctx, '#ea580c', lw * 0.8);
      }
      drawEye(ctx, -4.2, -5.6, 2.0, 2.3, '#431407');
      drawEye(ctx, 2.8, -5.6, 2.0, 2.3, '#431407');
      ctx.beginPath(); ctx.arc(-0.8, -2.8, 0.9, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill();
      ctx.beginPath(); ctx.arc(-0.8, -1.6, 2.6, 0.15, Math.PI - 0.15); ctx.strokeStyle = INK; ctx.lineWidth = lw * 0.8; ctx.stroke();
      break;
    }

    case 'flegmon': {
      // Pink tail with cream dipped tip
      ctx.beginPath();
      ctx.moveTo(8, 5);
      ctx.quadraticCurveTo(16, 4, 15.5, -4);
      ctx.quadraticCurveTo(12, -3, 9.5, 2.5);
      ctx.closePath();
      fillStroke(ctx, '#f9a8d4', lw);
      ctx.beginPath(); ctx.arc(14.8, -3.5, 2.5, 0, Math.PI * 2); fillStroke(ctx, '#fef3c7', lw * 0.8);
      // Chubby body & cream belly
      ctx.beginPath(); ctx.ellipse(0, 4.2, 11.4, 8.2, 0, 0, Math.PI * 2); fillStroke(ctx, '#f472b6', lw);
      ctx.beginPath(); ctx.ellipse(-0.5, 6.2, 7.6, 4.8, 0, 0, Math.PI * 2); ctx.fillStyle = '#fef3c7'; ctx.fill();
      // Stubby legs
      ctx.beginPath(); ctx.ellipse(-6.8, 11.2, 3.8, 2.4, 0, 0, Math.PI * 2); fillStroke(ctx, '#f472b6', lw);
      ctx.beginPath(); ctx.ellipse(5.8, 11.2, 3.8, 2.4, 0, 0, Math.PI * 2); fillStroke(ctx, '#f472b6', lw);
      // Rolled tiny ears + pink head
      ctx.beginPath(); ctx.arc(-7.6, -10.5, 2.9, 0, Math.PI * 2); fillStroke(ctx, '#f472b6', lw);
      ctx.beginPath(); ctx.arc(6.6, -10.5, 2.9, 0, Math.PI * 2); fillStroke(ctx, '#f472b6', lw);
      ctx.beginPath(); ctx.ellipse(-0.5, -5.2, 9.6, 8.0, 0, 0, Math.PI * 2); fillStroke(ctx, '#f472b6', lw);
      // Big pale cream snout
      ctx.beginPath(); ctx.ellipse(-0.5, -1.6, 7.6, 4.4, 0, 0, Math.PI * 2); fillStroke(ctx, '#fef3c7', lw * 0.9);
      // Sleepy blank eyes with tiny dots
      ctx.beginPath(); ctx.arc(-4.2, -6.8, 2.7, 0, Math.PI * 2); fillStroke(ctx, '#ffffff', lw * 0.8);
      ctx.beginPath(); ctx.arc(3.2, -6.8, 2.7, 0, Math.PI * 2); fillStroke(ctx, '#ffffff', lw * 0.8);
      ctx.beginPath(); ctx.arc(-4.2, -6.8, 0.8, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill();
      ctx.beginPath(); ctx.arc(3.2, -6.8, 0.8, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill();
      ctx.beginPath(); ctx.moveTo(-3.2, -0.5); ctx.lineTo(2.4, -0.5); ctx.strokeStyle = INK; ctx.lineWidth = lw * 0.8; ctx.stroke();
      break;
    }

    case 'tragosso': {
      // Little bone club held at right side
      ctx.save();
      ctx.translate(10.8, 2.0);
      ctx.rotate(-0.42);
      drawRoundRect(ctx, -1.8, -10.5, 3.6, 13.0, 1.5); fillStroke(ctx, '#f5f5f4', lw * 0.85);
      ctx.beginPath(); ctx.arc(-1.8, -10.2, 2.1, 0, Math.PI * 2); fillStroke(ctx, '#f5f5f4', lw * 0.75);
      ctx.beginPath(); ctx.arc(1.8, -10.2, 2.1, 0, Math.PI * 2); fillStroke(ctx, '#f5f5f4', lw * 0.75);
      ctx.restore();
      // Brown body + cream belly
      ctx.beginPath(); ctx.ellipse(-0.8, 4.8, 8.6, 7.2, 0, 0, Math.PI * 2); fillStroke(ctx, '#b45309', lw);
      ctx.beginPath(); ctx.ellipse(-0.8, 6.2, 5.2, 4.8, 0, 0, Math.PI * 2); ctx.fillStyle = '#fef3c7'; ctx.fill();
      ctx.beginPath(); ctx.ellipse(-5.2, 11.4, 3.6, 2.2, 0, 0, Math.PI * 2); fillStroke(ctx, '#b45309', lw);
      ctx.beginPath(); ctx.ellipse(4.0, 11.4, 3.6, 2.2, 0, 0, Math.PI * 2); fillStroke(ctx, '#b45309', lw);
      // Ivory skull helmet + small horns
      ctx.beginPath(); ctx.moveTo(-7.2, -10.8); ctx.lineTo(-9.8, -15.6); ctx.lineTo(-3.2, -12.6); ctx.closePath(); fillStroke(ctx, '#f5f5f4', lw * 0.85);
      ctx.beginPath(); ctx.moveTo(5.6, -10.8); ctx.lineTo(8.2, -15.6); ctx.lineTo(1.6, -12.6); ctx.closePath(); fillStroke(ctx, '#f5f5f4', lw * 0.85);
      ctx.beginPath(); ctx.ellipse(-0.8, -5.6, 9.6, 8.2, 0, 0, Math.PI * 2); fillStroke(ctx, '#f5f5f4', lw);
      ctx.beginPath(); ctx.ellipse(-0.8, -0.6, 6.4, 4.2, 0, 0, Math.PI * 2); fillStroke(ctx, '#f5f5f4', lw * 0.9);
      // Dark eye sockets & tiny shiny eyes
      ctx.beginPath(); ctx.ellipse(-4.5, -5.4, 2.7, 2.8, -0.2, 0, Math.PI * 2); ctx.fillStyle = '#1c1917'; ctx.fill();
      ctx.beginPath(); ctx.ellipse(2.9, -5.4, 2.7, 2.8, 0.2, 0, Math.PI * 2); ctx.fillStyle = '#1c1917'; ctx.fill();
      ctx.beginPath(); ctx.arc(-4.2, -5.6, 1.0, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.beginPath(); ctx.arc(2.6, -5.6, 1.0, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();
      break;
    }

    case 'lapras': {
      // Flippers
      ctx.beginPath(); ctx.ellipse(-10.8, 8.8, 5.2, 2.6, 0.35, 0, Math.PI * 2); fillStroke(ctx, '#0ea5e9', lw);
      ctx.beginPath(); ctx.ellipse(9.8, 8.8, 5.2, 2.6, -0.35, 0, Math.PI * 2); fillStroke(ctx, '#0ea5e9', lw);
      // Gray-blue spired shell
      ctx.beginPath(); ctx.ellipse(2.5, 4.5, 10.6, 7.6, 0, 0, Math.PI * 2); fillStroke(ctx, '#64748b', lw);
      for (const [sx, sy] of [[-1.5, 0.5], [3.5, -1.2], [7.8, 1.2]]) {
        ctx.beginPath(); ctx.arc(sx, sy, 2.2, 0, Math.PI * 2); fillStroke(ctx, '#475569', lw * 0.75);
      }
      // Sea-blue rounded torso + cream chest
      ctx.beginPath(); ctx.ellipse(-2.0, 5.2, 9.2, 6.8, 0, 0, Math.PI * 2); fillStroke(ctx, '#0ea5e9', lw);
      ctx.beginPath(); ctx.ellipse(-3.6, 6.2, 5.8, 4.6, 0, 0, Math.PI * 2); ctx.fillStyle = '#fef3c7'; ctx.fill();
      // Graceful rising neck
      drawRoundRect(ctx, -8.5, -9.2, 7.4, 15.6, 3.6); fillStroke(ctx, '#0ea5e9', lw);
      ctx.beginPath(); ctx.rect(-7.4, -7.2, 3.2, 12.2); ctx.fillStyle = '#fef3c7'; ctx.fill();
      // Cute curled ears + tiny horn
      ctx.beginPath(); ctx.arc(-9.2, -10.8, 2.8, 0, Math.PI * 2); fillStroke(ctx, '#e0f2fe', lw * 0.85);
      ctx.beginPath(); ctx.moveTo(-5.8, -12.6); ctx.lineTo(-4.8, -16.8); ctx.lineTo(-2.8, -12.6); ctx.closePath(); fillStroke(ctx, '#0ea5e9', lw * 0.8);
      // Friendly head + cream snout
      ctx.beginPath(); ctx.ellipse(-4.6, -9.4, 6.4, 5.2, 0, 0, Math.PI * 2); fillStroke(ctx, '#0ea5e9', lw);
      ctx.beginPath(); ctx.ellipse(-8.6, -8.4, 3.4, 2.4, 0, 0, Math.PI * 2); fillStroke(ctx, '#e0f2fe', lw * 0.8);
      drawEye(ctx, -5.8, -9.8, 1.8, 2.2, '#0c4a6e');
      drawEye(ctx, -1.6, -9.8, 1.8, 2.2, '#0c4a6e');
      break;
    }

    case 'mew': {
      // Long graceful swirling mythical tail
      ctx.beginPath();
      ctx.moveTo(4, 5);
      ctx.quadraticCurveTo(16, 4, 15, -6);
      ctx.quadraticCurveTo(14, -14, 7.5, -13.5);
      ctx.strokeStyle = INK; ctx.lineWidth = lw + 2.4; ctx.stroke();
      ctx.strokeStyle = '#f9a8d4'; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(7.2, -13.5, 3.2, 2.2, -0.3, 0, Math.PI * 2); fillStroke(ctx, '#f9a8d4', lw * 0.8);
      // Floating feet
      ctx.beginPath(); ctx.ellipse(-4.6, 10.6, 2.8, 4.8, 0.35, 0, Math.PI * 2); fillStroke(ctx, '#f9a8d4', lw * 0.9);
      ctx.beginPath(); ctx.ellipse(4.4, 10.2, 2.8, 4.8, -0.35, 0, Math.PI * 2); fillStroke(ctx, '#f9a8d4', lw * 0.9);
      // Soft pink body & tiny arms
      ctx.beginPath(); ctx.ellipse(-0.5, 3.5, 6.8, 6.2, 0, 0, Math.PI * 2); fillStroke(ctx, '#f9a8d4', lw);
      ctx.beginPath(); ctx.ellipse(-7.5, 1.8, 2.0, 3.4, 0.65, 0, Math.PI * 2); fillStroke(ctx, '#f9a8d4', lw * 0.85);
      ctx.beginPath(); ctx.ellipse(6.5, 1.8, 2.0, 3.4, -0.65, 0, Math.PI * 2); fillStroke(ctx, '#f9a8d4', lw * 0.85);
      // Triangular kitten ears + round pink head
      ctx.beginPath(); ctx.moveTo(-7.8, -7.2); ctx.lineTo(-9.8, -14.8); ctx.lineTo(-2.8, -10.5); ctx.closePath(); fillStroke(ctx, '#f9a8d4', lw);
      ctx.beginPath(); ctx.moveTo(6.8, -7.2); ctx.lineTo(8.8, -14.8); ctx.lineTo(1.8, -10.5); ctx.closePath(); fillStroke(ctx, '#f9a8d4', lw);
      ctx.beginPath(); ctx.ellipse(-0.5, -5.6, 8.6, 7.6, 0, 0, Math.PI * 2); fillStroke(ctx, '#f9a8d4', lw);
      // Sparkling sky-blue eyes
      drawEye(ctx, -3.8, -5.6, 2.2, 2.9, '#0284c7');
      drawEye(ctx, 2.8, -5.6, 2.2, 2.9, '#0284c7');
      ctx.beginPath(); ctx.arc(-0.5, -2.0, 2.0, 0.15, Math.PI - 0.15); ctx.strokeStyle = INK; ctx.lineWidth = lw * 0.75; ctx.stroke();
      break;
    }

    case 'die_maus': {
      // Iconic orange-brown cartoon mouse with HUGE round dark-brown ears & curious blinking eyes
      const blinkNow = Math.sin((timeSec || 0) * 1.9 + 0.5) > 0.94;
      // Thin dark-brown tail
      ctx.beginPath();
      ctx.moveTo(7.5, 7.2);
      ctx.quadraticCurveTo(16.5, 7.5, 16.0, -0.5);
      ctx.strokeStyle = '#5c2d16'; ctx.lineWidth = 2.4; ctx.stroke();
      // Huge round dark-brown ears
      ctx.beginPath(); ctx.arc(-9.2, -10.8, 6.2, 0, Math.PI * 2); fillStroke(ctx, '#78350f', lw);
      ctx.beginPath(); ctx.arc(8.4, -10.8, 6.2, 0, Math.PI * 2); fillStroke(ctx, '#78350f', lw);
      // Small dark-brown feet & arms
      ctx.beginPath(); ctx.ellipse(-4.8, 11.4, 3.6, 2.1, -0.1, 0, Math.PI * 2); fillStroke(ctx, '#78350f', lw);
      ctx.beginPath(); ctx.ellipse(4.4, 11.4, 3.6, 2.1, 0.1, 0, Math.PI * 2); fillStroke(ctx, '#78350f', lw);
      ctx.beginPath(); ctx.ellipse(-9.5, 3.2, 2.6, 4.0, 0.5, 0, Math.PI * 2); fillStroke(ctx, '#78350f', lw);
      ctx.beginPath(); ctx.ellipse(9.0, 3.2, 2.6, 4.0, -0.5, 0, Math.PI * 2); fillStroke(ctx, '#78350f', lw);
      // Bright orange-brown oval body & head
      ctx.beginPath(); ctx.ellipse(-0.2, 4.5, 8.8, 7.6, 0, 0, Math.PI * 2); fillStroke(ctx, '#ea580c', lw);
      ctx.beginPath(); ctx.ellipse(-0.4, -4.6, 9.6, 8.0, 0, 0, Math.PI * 2); fillStroke(ctx, '#ea580c', lw);
      // Big curious white eyes (with occasional blink!)
      if (blinkNow) {
        ctx.strokeStyle = INK; ctx.lineWidth = lw * 1.1;
        ctx.beginPath(); ctx.moveTo(-6.2, -5.8); ctx.lineTo(-1.8, -5.8); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(1.2, -5.8); ctx.lineTo(5.6, -5.8); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.ellipse(-3.6, -6.2, 3.3, 4.1, 0, 0, Math.PI * 2); fillStroke(ctx, '#ffffff', lw * 0.85);
        ctx.beginPath(); ctx.ellipse(3.0, -6.2, 3.3, 4.1, 0, 0, Math.PI * 2); fillStroke(ctx, '#ffffff', lw * 0.85);
        drawEye(ctx, -3.2, -5.8, 1.4, 1.9, INK);
        drawEye(ctx, 2.6, -5.8, 1.4, 1.9, INK);
      }
      // Dark button nose & cheerful smile
      ctx.beginPath(); ctx.ellipse(-0.3, -2.0, 2.0, 1.5, 0, 0, Math.PI * 2); fillStroke(ctx, '#451a03', lw * 0.8);
      ctx.beginPath(); ctx.arc(-0.3, 0.2, 3.8, 0.12, Math.PI - 0.12); ctx.strokeStyle = INK; ctx.lineWidth = lw * 0.85; ctx.stroke();
      break;
    }

    case 'saskia': {
      // Fluffy dark-brown plush monkey in light-blue ribbed corduroy overall bib with 2 white buttons & wood-bead cord necklace
      // Curled plush tail
      ctx.beginPath();
      ctx.moveTo(7.5, 7.2);
      ctx.quadraticCurveTo(16.0, 5.8, 14.8, -2.0);
      ctx.strokeStyle = INK; ctx.lineWidth = lw + 2.8; ctx.stroke();
      ctx.strokeStyle = '#5c3317'; ctx.lineWidth = 2.8; ctx.stroke();
      // Round fluffy monkey ears with tan inner ear
      ctx.beginPath(); ctx.arc(-9.8, -5.6, 4.2, 0, Math.PI * 2); fillStroke(ctx, '#5c3317', lw);
      ctx.beginPath(); ctx.arc(-9.8, -5.6, 2.2, 0, Math.PI * 2); ctx.fillStyle = '#e7c6a5'; ctx.fill();
      ctx.beginPath(); ctx.arc(9.4, -5.6, 4.2, 0, Math.PI * 2); fillStroke(ctx, '#5c3317', lw);
      ctx.beginPath(); ctx.arc(9.4, -5.6, 2.2, 0, Math.PI * 2); ctx.fillStyle = '#e7c6a5'; ctx.fill();
      // Plush arms & feet
      ctx.beginPath(); ctx.ellipse(-9.8, 3.2, 3.0, 4.8, 0.45, 0, Math.PI * 2); fillStroke(ctx, '#5c3317', lw);
      ctx.beginPath(); ctx.ellipse(9.4, 3.2, 3.0, 4.8, -0.45, 0, Math.PI * 2); fillStroke(ctx, '#5c3317', lw);
      ctx.beginPath(); ctx.ellipse(-4.8, 11.4, 3.8, 2.3, 0, 0, Math.PI * 2); fillStroke(ctx, '#5c3317', lw);
      ctx.beginPath(); ctx.ellipse(4.4, 11.4, 3.8, 2.3, 0, 0, Math.PI * 2); fillStroke(ctx, '#5c3317', lw);
      // Dark-brown fluffy plush body
      ctx.beginPath(); ctx.ellipse(-0.2, 4.8, 8.8, 7.6, 0, 0, Math.PI * 2); fillStroke(ctx, '#5c3317', lw);
      // Light-blue ribbed corduroy overall bib + straps
      drawRoundRect(ctx, -6.2, 1.8, 12.0, 9.2, 2.4);
      fillStroke(ctx, '#7dd3fc', lw * 0.9);
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 0.9;
      for (const rx of [-3.6, -1.2, 1.2, 3.6]) {
        ctx.beginPath(); ctx.moveTo(rx, 2.4); ctx.lineTo(rx, 10.4); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(-4.8, 2.2); ctx.lineTo(-5.8, -1.0); ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(4.4, 2.2); ctx.lineTo(5.4, -1.0); ctx.stroke();
      // 2 white buttons on overall bib
      ctx.beginPath(); ctx.arc(-4.2, 3.4, 1.55, 0, Math.PI * 2); fillStroke(ctx, '#ffffff', lw * 0.7);
      ctx.beginPath(); ctx.arc(3.8, 3.4, 1.55, 0, Math.PI * 2); fillStroke(ctx, '#ffffff', lw * 0.7);
      // Dark-brown fluffy head + tan monkey heart-face
      ctx.beginPath(); ctx.ellipse(-0.2, -5.6, 9.2, 8.0, 0, 0, Math.PI * 2); fillStroke(ctx, '#5c3317', lw);
      ctx.beginPath(); ctx.ellipse(-0.2, -3.8, 6.8, 5.2, 0, 0, Math.PI * 2); fillStroke(ctx, '#e7c6a5', lw * 0.75);
      // Cute cord necklace with 2 wooden beads
      ctx.beginPath(); ctx.arc(-0.2, -0.5, 4.6, 0.25, Math.PI - 0.25); ctx.strokeStyle = '#451a03'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.beginPath(); ctx.arc(-1.6, 3.5, 1.5, 0, Math.PI * 2); fillStroke(ctx, '#b45309', lw * 0.6);
      ctx.beginPath(); ctx.arc(1.2, 3.5, 1.5, 0, Math.PI * 2); fillStroke(ctx, '#b45309', lw * 0.6);
      // Sweet shiny eyes & cheerful smile
      drawEye(ctx, -3.3, -5.4, 1.9, 2.2, '#292524');
      drawEye(ctx, 2.9, -5.4, 1.9, 2.2, '#292524');
      ctx.beginPath(); ctx.arc(-0.2, -2.5, 2.8, 0.15, Math.PI - 0.15); ctx.strokeStyle = INK; ctx.lineWidth = lw * 0.8; ctx.stroke();
      break;
    }

    case 'brian_griffin': {
      // Wagging white tail
      ctx.beginPath(); ctx.moveTo(6.5, 6.2); ctx.quadraticCurveTo(13.5, 3.2, 12.2, -1.8); ctx.strokeStyle = INK; ctx.lineWidth = 4.2; ctx.stroke();
      ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2.4; ctx.stroke();
      // White paws & upright torso
      ctx.beginPath(); ctx.ellipse(-3.8, 11.4, 3.4, 2.1, 0, 0, Math.PI * 2); fillStroke(ctx, '#f8fafc', lw);
      ctx.beginPath(); ctx.ellipse(3.8, 11.4, 3.4, 2.1, 0, 0, Math.PI * 2); fillStroke(ctx, '#f8fafc', lw);
      ctx.beginPath(); ctx.ellipse(0, 4.8, 6.8, 7.6, 0, 0, Math.PI * 2); fillStroke(ctx, '#f8fafc', lw);
      // Red collar & gold tag
      drawRoundRect(ctx, -5.6, -1.6, 11.2, 2.8, 1.2); fillStroke(ctx, '#dc2626', lw * 0.85);
      ctx.beginPath(); ctx.arc(0, 2.2, 1.9, 0, Math.PI * 2); fillStroke(ctx, '#facc15', lw * 0.75);
      // Floppy white ears, big snout & large black nose
      ctx.beginPath(); ctx.ellipse(-7.2, -5.4, 2.6, 5.2, 0.18, 0, Math.PI * 2); fillStroke(ctx, '#f1f5f9', lw);
      ctx.beginPath(); ctx.ellipse(6.8, -5.4, 2.6, 5.2, -0.18, 0, Math.PI * 2); fillStroke(ctx, '#f1f5f9', lw);
      ctx.beginPath(); ctx.ellipse(-0.4, -6.4, 6.4, 5.8, 0, 0, Math.PI * 2); fillStroke(ctx, '#ffffff', lw);
      ctx.beginPath(); ctx.ellipse(2.8, -4.6, 5.2, 3.6, 0, 0, Math.PI * 2); fillStroke(ctx, '#ffffff', lw);
      ctx.beginPath(); ctx.ellipse(6.8, -5.2, 2.1, 1.6, 0, 0, Math.PI * 2); fillStroke(ctx, '#0f172a', 1.1);
      drawEye(ctx, -1.8, -8.2, 1.9, 2.1, '#0f172a');
      drawEye(ctx, 2.0, -8.2, 1.9, 2.1, '#0f172a');
      break;
    }

    case 'spongebob': {
      // Black shoes & striped socks
      ctx.beginPath(); ctx.ellipse(-4.2, 11.8, 3.2, 2.0, 0, 0, Math.PI * 2); fillStroke(ctx, '#0f172a', lw * 0.85);
      ctx.beginPath(); ctx.ellipse(4.2, 11.8, 3.2, 2.0, 0, 0, Math.PI * 2); fillStroke(ctx, '#0f172a', lw * 0.85);
      // Brown square pants + white shirt band + red tie
      drawRoundRect(ctx, -8.2, 4.4, 16.4, 5.8, 1.4); fillStroke(ctx, '#92400e', lw);
      drawRoundRect(ctx, -8.2, 1.8, 16.4, 3.0, 1.0); fillStroke(ctx, '#ffffff', lw * 0.9);
      ctx.beginPath(); ctx.moveTo(0, 2.0); ctx.lineTo(-1.8, 6.8); ctx.lineTo(0, 8.4); ctx.lineTo(1.8, 6.8); ctx.closePath(); fillStroke(ctx, '#dc2626', 1.2);
      // Bright yellow porous rectangular sponge body
      drawRoundRect(ctx, -8.8, -11.4, 17.6, 13.8, 2.6); fillStroke(ctx, '#fde047', lw);
      ctx.fillStyle = '#a3e635';
      for (const [px, py, pr] of [[-5.6, -8.8, 1.4], [5.8, -8.2, 1.6], [-6.0, -1.2, 1.2], [5.6, -0.8, 1.3]]) {
        ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
      }
      // Big expressive blue eyes & buck teeth grin
      ctx.beginPath(); ctx.arc(-3.0, -5.8, 3.2, 0, Math.PI * 2); fillStroke(ctx, '#ffffff', 1.3);
      ctx.beginPath(); ctx.arc(3.0, -5.8, 3.2, 0, Math.PI * 2); fillStroke(ctx, '#ffffff', 1.3);
      drawEye(ctx, -2.8, -5.8, 1.6, 1.7, '#0284c7');
      drawEye(ctx, 2.8, -5.8, 1.6, 1.7, '#0284c7');
      ctx.beginPath(); ctx.arc(0, -2.0, 4.4, 0.15, Math.PI - 0.15); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
      drawRoundRect(ctx, -2.1, -1.2, 1.9, 2.2, 0.4); fillStroke(ctx, '#ffffff', 1.0);
      drawRoundRect(ctx, 0.2, -1.2, 1.9, 2.2, 0.4); fillStroke(ctx, '#ffffff', 1.0);
      break;
    }

    default: {
      ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); fillStroke(ctx, '#facc15', lw);
      drawEye(ctx, -4, -2, 2, 2);
      drawEye(ctx, 4, -2, 2, 2);
      break;
    }
  }

  ctx.restore();
}

// ---------- Top-Down Walking Overworld Pokémon Bodies ----------

function normalizeAngle(a) {
  let ang = a;
  while (ang > Math.PI) ang -= Math.PI * 2;
  while (ang < -Math.PI) ang += Math.PI * 2;
  return ang;
}

function lerpAngle(from, to, t) {
  const diff = normalizeAngle(to - from);
  return normalizeAngle(from + diff * t);
}

/**
 * Draws a true top-down walking Pokémon body matching overworld pedestrians (Tt scale ~0.82).
 * Facing +X in local coordinates after rotating by `heading`.
 * Contains zero text calls.
 */
export function drawTopDownPokemonBody(ctx, pokeId, x, y, heading = 0, walkPhase = 0, timeSec = 0, scale = 1) {
  if (!ctx) return;
  const s = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const t = Number.isFinite(timeSec) ? timeSec : 0;
  const wp = Number.isFinite(walkPhase) ? walkPhase : 0;
  const stride = Math.sin(wp);
  const wag = Math.sin(wp * 0.9 + t * 4.2);
  const lw = 1.9;

  ctx.save();
  ctx.translate(x, y);

  // Ground contact shadow ellipse (unrotated, subtle directional offset matching Tt)
  const shW = pokeId === 'relaxo' ? 16.5 : pokeId === 'lapras' ? 15.8 : pokeId === 'dratini' ? 14 : pokeId === 'flegmon' ? 13.4 : 12.6;
  const shH = pokeId === 'relaxo' ? 13.5 : pokeId === 'lapras' ? 12.2 : 10.2;
  ctx.beginPath();
  ctx.ellipse(2.6 * s, 3.8 * s, shW * s, shH * s, 0.16, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(8, 12, 22, 0.34)';
  ctx.fill();

  ctx.rotate(Number.isFinite(heading) ? heading : 0);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (pokeId) {
    case 'bisasam': {
      // 4 walking teal paws
      const fl = stride * 2.6;
      const fr = -stride * 2.6;
      ctx.beginPath(); ctx.ellipse(4.8 + fl, -7.8, 3.4, 2.5, 0.25, 0, Math.PI * 2); fillStroke(ctx, '#14b8a6', lw);
      ctx.beginPath(); ctx.ellipse(4.8 + fr, 7.8, 3.4, 2.5, -0.25, 0, Math.PI * 2); fillStroke(ctx, '#14b8a6', lw);
      ctx.beginPath(); ctx.ellipse(-5.8 + fr, -7.4, 3.5, 2.5, -0.2, 0, Math.PI * 2); fillStroke(ctx, '#14b8a6', lw);
      ctx.beginPath(); ctx.ellipse(-5.8 + fl, 7.4, 3.5, 2.5, 0.2, 0, Math.PI * 2); fillStroke(ctx, '#14b8a6', lw);

      // Wide teal quadruped body
      ctx.beginPath();
      ctx.ellipse(-1.2, 0, 10.4, 8.2, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#2dd4bf', lw);

      // Layered green dorsal bulb with pointed leaf tip
      ctx.save();
      ctx.translate(-3.4, wag * 0.45);
      ctx.beginPath();
      ctx.arc(0, 0, 7.4, 0, Math.PI * 2);
      fillStroke(ctx, '#16a34a', lw);
      ctx.beginPath();
      ctx.moveTo(4.2, -5.2);
      ctx.quadraticCurveTo(0, -1.2, -6.8, -0.8);
      ctx.quadraticCurveTo(0, 1.2, 4.2, 5.2);
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // Leaf bud tip
      ctx.beginPath();
      ctx.moveTo(-2.5, 0);
      ctx.lineTo(-9.2, -1.4);
      ctx.lineTo(-6.2, 2.6);
      ctx.closePath();
      fillStroke(ctx, '#22c55e', 1.4);
      ctx.restore();

      // Small triangular ears + teal head peeking forward
      ctx.beginPath(); ctx.moveTo(5.8, -6.2); ctx.lineTo(3.2, -10.8); ctx.lineTo(8.8, -8.2); ctx.closePath(); fillStroke(ctx, '#2dd4bf', lw);
      ctx.beginPath(); ctx.moveTo(5.8, 6.2); ctx.lineTo(3.2, 10.8); ctx.lineTo(8.8, 8.2); ctx.closePath(); fillStroke(ctx, '#2dd4bf', lw);
      ctx.beginPath();
      ctx.ellipse(7.8, 0, 6.4, 6.8, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#2dd4bf', lw);
      // Forehead dark-teal spots
      ctx.fillStyle = '#0f766e';
      ctx.beginPath(); ctx.ellipse(7.2, -3.2, 2.0, 1.2, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(9.4, 2.6, 1.8, 1.1, -0.3, 0, Math.PI * 2); ctx.fill();
      // Eye hints at front edges
      ctx.fillStyle = '#991b1b';
      ctx.beginPath(); ctx.ellipse(12.2, -3.6, 1.2, 1.5, 0.35, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(12.2, 3.6, 1.2, 1.5, -0.35, 0, Math.PI * 2); ctx.fill();
      break;
    }

    case 'glumanda': {
      // Stepping orange feet
      ctx.beginPath(); ctx.ellipse(2.5 + stride * 3.0, -7.2, 3.4, 2.2, 0.2, 0, Math.PI * 2); fillStroke(ctx, '#ea580c', lw);
      ctx.beginPath(); ctx.ellipse(2.5 - stride * 3.0, 7.2, 3.4, 2.2, -0.2, 0, Math.PI * 2); fillStroke(ctx, '#ea580c', lw);

      // Waving tail + flickering yellow/red flame
      const tailSway = wag * 4.2;
      ctx.beginPath();
      ctx.moveTo(-6.5, -2.5);
      ctx.quadraticCurveTo(-13.5, tailSway * 0.6 - 1.8, -17.5, tailSway);
      ctx.quadraticCurveTo(-13.2, tailSway * 0.6 + 2.6, -6.5, 2.8);
      ctx.closePath();
      fillStroke(ctx, '#f97316', lw);

      const flicker = 1 + Math.sin(t * 14 + wp) * 0.18;
      ctx.save();
      ctx.translate(-19.0, tailSway);
      ctx.scale(flicker, flicker);
      ctx.beginPath();
      ctx.moveTo(-4.8, 0);
      ctx.quadraticCurveTo(-0.4, -4.6, 3.2, -2.0);
      ctx.arc(2.6, 0, 2.6, -Math.PI * 0.4, Math.PI * 0.4);
      ctx.quadraticCurveTo(-0.4, 4.6, -4.8, 0);
      ctx.closePath();
      fillStroke(ctx, '#ef4444', 1.4);
      ctx.beginPath();
      ctx.arc(1.2, 0, 2.0, 0, Math.PI * 2);
      ctx.fillStyle = '#fde047';
      ctx.fill();
      ctx.restore();

      // Oval orange body
      ctx.beginPath();
      ctx.ellipse(-1.0, 0, 8.8, 7.2, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#f97316', lw);
      // Shoulder/back highlight
      ctx.fillStyle = 'rgba(254, 215, 170, 0.45)';
      ctx.beginPath(); ctx.ellipse(-1.5, -2.2, 4.8, 2.2, 0.1, 0, Math.PI * 2); ctx.fill();

      // Head + snout facing +X
      ctx.beginPath();
      ctx.ellipse(6.8, 0, 6.8, 6.2, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#f97316', lw);
      ctx.beginPath();
      ctx.ellipse(11.6, 0, 3.0, 3.2, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#fb923c', 1.5);
      // Nostrils + eye edges
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(12.8, -1.1, 0.65, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(12.8, 1.1, 0.65, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(9.6, -4.5, 1.1, 1.4, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(9.6, 4.5, 1.1, 1.4, -0.4, 0, Math.PI * 2); ctx.fill();
      break;
    }

    case 'schiggy': {
      // Paddling flippers (opposite diagonal phase)
      const pf = stride * 2.8;
      ctx.beginPath(); ctx.ellipse(3.6 + pf, -8.4, 3.8, 2.3, 0.4, 0, Math.PI * 2); fillStroke(ctx, '#38bdf8', lw);
      ctx.beginPath(); ctx.ellipse(3.6 - pf, 8.4, 3.8, 2.3, -0.4, 0, Math.PI * 2); fillStroke(ctx, '#38bdf8', lw);
      ctx.beginPath(); ctx.ellipse(-5.4 - pf, -7.8, 3.6, 2.2, -0.35, 0, Math.PI * 2); fillStroke(ctx, '#38bdf8', lw);
      ctx.beginPath(); ctx.ellipse(-5.4 + pf, 7.8, 3.6, 2.2, 0.35, 0, Math.PI * 2); fillStroke(ctx, '#38bdf8', lw);

      // Curled blue tail wagging behind
      ctx.save();
      ctx.translate(-10.2, wag * 1.4);
      ctx.beginPath();
      ctx.arc(-2.6, 0, 4.2, -Math.PI * 0.75, Math.PI * 0.75);
      ctx.lineTo(1.5, 2.2);
      ctx.lineTo(1.5, -2.2);
      ctx.closePath();
      fillStroke(ctx, '#38bdf8', lw);
      ctx.beginPath();
      ctx.arc(-3.0, 0, 1.8, 0, Math.PI * 1.35);
      ctx.strokeStyle = INK; ctx.lineWidth = 1.1; ctx.stroke();
      ctx.restore();

      // Cream outer rim + brown hexagonal shell
      ctx.beginPath();
      ctx.ellipse(-1.4, 0, 10.6, 9.2, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#fef3c7', lw);

      ctx.beginPath();
      ctx.moveTo(6.6, 0);
      ctx.lineTo(3.0, -6.8);
      ctx.lineTo(-5.8, -6.8);
      ctx.lineTo(-9.4, 0);
      ctx.lineTo(-5.8, 6.8);
      ctx.lineTo(3.0, 6.8);
      ctx.closePath();
      fillStroke(ctx, '#92400e', lw);
      // Shell scute lines
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(2.4, -2.8); ctx.lineTo(-4.8, -2.8); ctx.lineTo(-6.6, 0);
      ctx.lineTo(-4.8, 2.8); ctx.lineTo(2.4, 2.8); ctx.lineTo(4.0, 0); ctx.closePath();
      ctx.stroke();
      ctx.beginPath(); ctx.moveTo(2.4, -2.8); ctx.lineTo(3.0, -6.8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(2.4, 2.8); ctx.lineTo(3.0, 6.8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-4.8, -2.8); ctx.lineTo(-5.8, -6.8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-4.8, 2.8); ctx.lineTo(-5.8, 6.8); ctx.stroke();

      // Blue dome head poking forward
      ctx.beginPath();
      ctx.ellipse(8.8, 0, 6.0, 5.8, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#38bdf8', lw);
      ctx.fillStyle = 'rgba(255,255,255,0.52)';
      ctx.beginPath(); ctx.ellipse(7.5, -2.2, 2.4, 1.1, 0.25, 0, Math.PI * 2); ctx.fill();
      break;
    }

    case 'pikachu': {
      // Zig-zag lightning tail wagging behind
      ctx.save();
      ctx.translate(-8.2, 0);
      ctx.rotate(wag * 0.22);
      ctx.beginPath();
      ctx.moveTo(0, -1.6);
      ctx.lineTo(-4.5, -4.0);
      ctx.lineTo(-3.4, 0.2);
      ctx.lineTo(-9.5, -2.6);
      ctx.lineTo(-10.8, 1.8);
      ctx.lineTo(-4.6, 4.2);
      ctx.lineTo(-5.4, 0.6);
      ctx.lineTo(0, 1.6);
      ctx.closePath();
      fillStroke(ctx, '#facc15', 1.6);
      ctx.beginPath();
      ctx.moveTo(0, -1.6); ctx.lineTo(-3.5, -3.3); ctx.lineTo(-2.7, 1.2); ctx.lineTo(0, 1.6); ctx.closePath();
      ctx.fillStyle = '#92400e'; ctx.fill();
      ctx.restore();

      // Stepping paws
      ctx.beginPath(); ctx.ellipse(2.0 + stride * 2.6, -7.2, 3.0, 2.0, 0.15, 0, Math.PI * 2); fillStroke(ctx, '#facc15', 1.7);
      ctx.beginPath(); ctx.ellipse(2.0 - stride * 2.6, 7.2, 3.0, 2.0, -0.15, 0, Math.PI * 2); fillStroke(ctx, '#facc15', 1.7);

      // Plump yellow body
      ctx.beginPath();
      ctx.ellipse(-1.4, 0, 8.8, 7.2, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#fde047', lw);

      // 2 brown back stripes
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-2.2, -5.2); ctx.quadraticCurveTo(-3.2, 0, -2.2, 5.2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-6.0, -4.2); ctx.quadraticCurveTo(-6.8, 0, -6.0, 4.2); ctx.stroke();

      // Swept-back ears with black tips
      const earBob = wag * 0.09;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(4.8, side * 4.8);
        ctx.rotate(side * (-2.35 + earBob));
        ctx.beginPath();
        ctx.ellipse(5.8, 0, 6.2, 2.3, 0, 0, Math.PI * 2);
        fillStroke(ctx, '#fde047', 1.6);
        ctx.beginPath();
        ctx.ellipse(9.4, 0, 3.0, 2.0, 0, 0, Math.PI * 2);
        ctx.fillStyle = INK;
        ctx.fill();
        ctx.restore();
      }

      // Round yellow head + red cheeks hint
      ctx.beginPath();
      ctx.ellipse(6.0, 0, 6.4, 6.4, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#fde047', lw);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.ellipse(9.4, -4.8, 1.8, 1.1, 0.45, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(9.4, 4.8, 1.8, 1.1, -0.45, 0, Math.PI * 2); ctx.fill();
      break;
    }

    case 'pummeluff': {
      // Stubby walking feet
      ctx.beginPath(); ctx.ellipse(stride * 3.0, -8.2, 3.4, 2.2, 0.1, 0, Math.PI * 2); fillStroke(ctx, '#f472b6', 1.7);
      ctx.beginPath(); ctx.ellipse(-stride * 3.0, 8.2, 3.4, 2.2, -0.1, 0, Math.PI * 2); fillStroke(ctx, '#f472b6', 1.7);

      // Stubby side arms
      ctx.beginPath(); ctx.ellipse(3.6 - stride * 1.4, -9.8, 2.2, 3.2, 0.3, 0, Math.PI * 2); fillStroke(ctx, '#f9a8d4', 1.6);
      ctx.beginPath(); ctx.ellipse(3.6 + stride * 1.4, 9.8, 2.2, 3.2, -0.3, 0, Math.PI * 2); fillStroke(ctx, '#f9a8d4', 1.6);

      // Pointed pink ears
      ctx.beginPath(); ctx.moveTo(-2.5, -6.5); ctx.lineTo(-4.8, -13.6); ctx.lineTo(2.8, -9.2); ctx.closePath(); fillStroke(ctx, '#f9a8d4', lw);
      ctx.beginPath(); ctx.moveTo(-1.8, -8.2); ctx.lineTo(-3.2, -11.8); ctx.lineTo(1.2, -9.2); ctx.closePath(); ctx.fillStyle = '#9d174d'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(-2.5, 6.5); ctx.lineTo(-4.8, 13.6); ctx.lineTo(2.8, 9.2); ctx.closePath(); fillStroke(ctx, '#f9a8d4', lw);
      ctx.beginPath(); ctx.moveTo(-1.8, 8.2); ctx.lineTo(-3.2, 11.8); ctx.lineTo(1.2, 9.2); ctx.closePath(); ctx.fillStyle = '#9d174d'; ctx.fill();

      // Round pink body
      ctx.beginPath();
      ctx.arc(0, 0, 10.2, 0, Math.PI * 2);
      fillStroke(ctx, '#f9a8d4', lw);

      // Iconic forehead curl
      ctx.beginPath();
      ctx.moveTo(9.2, 0);
      ctx.quadraticCurveTo(6.2, -6.2, 1.5, -3.5);
      ctx.quadraticCurveTo(-1.5, -1.2, 1.8, 1.8);
      ctx.quadraticCurveTo(4.0, 2.8, 4.4, -0.4);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      break;
    }

    case 'mauzi': {
      // Sinuous curled tail with dark-brown tip
      ctx.save();
      ctx.translate(-8.2, 0);
      ctx.rotate(wag * 0.2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-6.2, 3.8, -9.4, -1.8);
      ctx.quadraticCurveTo(-11.2, -5.2, -6.8, -5.8);
      ctx.strokeStyle = INK; ctx.lineWidth = 4.6; ctx.stroke();
      ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.beginPath(); ctx.arc(-6.8, -5.8, 2.2, 0, Math.PI * 2); fillStroke(ctx, '#78350f', 1.3);
      ctx.restore();

      // Stepping dark-brown paws
      ctx.beginPath(); ctx.ellipse(2.8 + stride * 2.8, -6.8, 3.0, 1.9, 0.2, 0, Math.PI * 2); fillStroke(ctx, '#78350f', 1.6);
      ctx.beginPath(); ctx.ellipse(2.8 - stride * 2.8, 6.8, 3.0, 1.9, -0.2, 0, Math.PI * 2); fillStroke(ctx, '#78350f', 1.6);

      // Sleek cream body
      ctx.beginPath();
      ctx.ellipse(-1.4, 0, 8.6, 6.4, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#fef3c7', lw);

      // Whiskers hint extending forward-side
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1;
      for (const side of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(8.0, side * 5.2); ctx.lineTo(10.8, side * 10.6); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(9.8, side * 4.4); ctx.lineTo(13.0, side * 8.4); ctx.stroke();
      }

      // Dark-brown pointed ears
      ctx.beginPath(); ctx.moveTo(3.8, -4.8); ctx.lineTo(1.2, -11.4); ctx.lineTo(7.4, -7.2); ctx.closePath(); fillStroke(ctx, '#78350f', lw);
      ctx.beginPath(); ctx.moveTo(3.8, 4.8); ctx.lineTo(1.2, 11.4); ctx.lineTo(7.4, 7.2); ctx.closePath(); fillStroke(ctx, '#78350f', lw);

      // Cream cat head + gold Koban coin peek at forehead
      ctx.beginPath();
      ctx.ellipse(6.8, 0, 6.2, 6.4, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#fef3c7', lw);
      drawRoundRect(ctx, 8.4, -2.1, 4.2, 4.2, 1.8);
      fillStroke(ctx, '#facc15', 1.3);
      break;
    }

    case 'enton': {
      // Alternating webbed orange feet
      ctx.beginPath(); ctx.ellipse(1.2 + stride * 3.4, -7.6, 3.8, 2.5, 0.25, 0, Math.PI * 2); fillStroke(ctx, '#f59e0b', lw);
      ctx.beginPath(); ctx.ellipse(1.2 - stride * 3.4, 7.6, 3.8, 2.5, -0.25, 0, Math.PI * 2); fillStroke(ctx, '#f59e0b', lw);

      // Little flipper wings
      ctx.beginPath(); ctx.ellipse(-0.5, -9.2, 4.6, 2.0, -0.25 + wag * 0.12, 0, Math.PI * 2); fillStroke(ctx, '#facc15', 1.6);
      ctx.beginPath(); ctx.ellipse(-0.5, 9.2, 4.6, 2.0, 0.25 - wag * 0.12, 0, Math.PI * 2); fillStroke(ctx, '#facc15', 1.6);

      // Round yellow duck body
      ctx.beginPath();
      ctx.ellipse(-1.4, 0, 9.4, 8.4, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#facc15', lw);

      // Wide pale cream bill poking straight forward
      ctx.beginPath();
      ctx.ellipse(10.6, 0, 4.6, 4.8, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#fef3c7', lw);
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(11.4, -1.6, 0.75, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(11.4, 1.6, 0.75, 0, Math.PI * 2); ctx.fill();

      // Round head
      ctx.beginPath();
      ctx.ellipse(4.8, 0, 6.2, 6.0, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#facc15', lw);

      // 3 black head hairs
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.9;
      ctx.beginPath(); ctx.moveTo(4.0, -1.5); ctx.lineTo(-0.5, -4.6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(4.0, 0); ctx.lineTo(-1.2, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(4.0, 1.5); ctx.lineTo(-0.5, 4.6); ctx.stroke();
      break;
    }

    case 'fukano': {
      // Stepping orange paws
      const fl = stride * 2.8;
      ctx.beginPath(); ctx.ellipse(4.2 + fl, -7.2, 3.2, 2.1, 0.2, 0, Math.PI * 2); fillStroke(ctx, '#ea580c', 1.7);
      ctx.beginPath(); ctx.ellipse(4.2 - fl, 7.2, 3.2, 2.1, -0.2, 0, Math.PI * 2); fillStroke(ctx, '#ea580c', 1.7);
      ctx.beginPath(); ctx.ellipse(-5.6 - fl, -6.8, 3.2, 2.1, -0.15, 0, Math.PI * 2); fillStroke(ctx, '#ea580c', 1.7);
      ctx.beginPath(); ctx.ellipse(-5.6 + fl, 6.8, 3.2, 2.1, 0.15, 0, Math.PI * 2); fillStroke(ctx, '#ea580c', 1.7);

      // Bushy cream wagging tail
      ctx.save();
      ctx.translate(-9.4, 0);
      ctx.rotate(wag * 0.28);
      ctx.beginPath();
      ctx.ellipse(-4.4, 0, 5.4, 4.0, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#fef3c7', lw);
      ctx.restore();

      // Orange pup body with dark tiger stripes
      ctx.beginPath();
      ctx.ellipse(-2.0, 0, 8.6, 6.6, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#f97316', lw);
      ctx.strokeStyle = INK; ctx.lineWidth = 1.9;
      ctx.beginPath(); ctx.moveTo(-2.5, -5.2); ctx.lineTo(-4.0, 0); ctx.lineTo(-2.5, 5.2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-6.2, -4.0); ctx.lineTo(-7.2, 0); ctx.lineTo(-6.2, 4.0); ctx.stroke();

      // Fluffy cream mane collar
      ctx.beginPath();
      ctx.ellipse(3.6, 0, 5.4, 8.0, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#fef3c7', lw);

      // Orange head + ears + cream tuft
      ctx.beginPath(); ctx.moveTo(5.6, -5.4); ctx.lineTo(2.4, -10.8); ctx.lineTo(8.8, -7.2); ctx.closePath(); fillStroke(ctx, '#f97316', lw);
      ctx.beginPath(); ctx.moveTo(5.6, 5.4); ctx.lineTo(2.4, 10.8); ctx.lineTo(8.8, 7.2); ctx.closePath(); fillStroke(ctx, '#f97316', lw);
      ctx.beginPath();
      ctx.ellipse(8.2, 0, 6.0, 5.6, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#f97316', lw);
      ctx.beginPath(); ctx.ellipse(7.2, 0, 3.0, 2.8, 0, 0, Math.PI * 2); fillStroke(ctx, '#fef3c7', 1.3);
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.ellipse(13.2, 0, 1.3, 1.6, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }

    case 'abra': {
      // Tapering brown-striped tail wagging behind
      ctx.save();
      ctx.translate(-7.5, 0);
      ctx.rotate(wag * 0.22);
      ctx.beginPath();
      ctx.moveTo(0, -2.8);
      ctx.quadraticCurveTo(-8.5, -1.8, -13.0, 0);
      ctx.quadraticCurveTo(-8.5, 1.8, 0, 2.8);
      ctx.closePath();
      fillStroke(ctx, '#eab308', 1.7);
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-6.2, -2.0); ctx.lineTo(-6.2, 2.0); ctx.stroke();
      ctx.restore();

      // Golden-yellow body + dark-brown armored shoulders
      ctx.beginPath();
      ctx.ellipse(-1.4, 0, 7.6, 6.4, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#facc15', lw);
      ctx.beginPath();
      ctx.ellipse(1.6, 0, 4.6, 8.8, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#78350f', lw);

      // Long swept-back pointed ears
      ctx.beginPath(); ctx.moveTo(4.2, -5.0); ctx.lineTo(-1.2, -11.4); ctx.lineTo(8.0, -7.2); ctx.closePath(); fillStroke(ctx, '#fde047', lw);
      ctx.beginPath(); ctx.moveTo(4.2, 5.0); ctx.lineTo(-1.2, 11.4); ctx.lineTo(8.0, 7.2); ctx.closePath(); fillStroke(ctx, '#fde047', lw);

      // Sleek triangular golden head
      ctx.beginPath();
      ctx.moveTo(13.2, 0);
      ctx.quadraticCurveTo(8.2, -6.8, 3.0, -5.6);
      ctx.quadraticCurveTo(2.0, 0, 3.0, 5.6);
      ctx.quadraticCurveTo(8.2, 6.8, 13.2, 0);
      ctx.closePath();
      fillStroke(ctx, '#fde047', lw);
      break;
    }

    case 'machollo': {
      // Short tail
      ctx.beginPath(); ctx.ellipse(-10.2, 0, 4.2, 1.9, 0, 0, Math.PI * 2); fillStroke(ctx, '#64748b', 1.6);

      // Broad muscular slate-blue swinging arms
      ctx.beginPath(); ctx.ellipse(2.8 + stride * 3.8, -10.8, 5.2, 3.2, 0.25, 0, Math.PI * 2); fillStroke(ctx, '#64748b', lw);
      ctx.beginPath(); ctx.ellipse(2.8 - stride * 3.8, 10.8, 5.2, 3.2, -0.25, 0, Math.PI * 2); fillStroke(ctx, '#64748b', lw);
      // Fists
      ctx.beginPath(); ctx.arc(7.4 + stride * 3.8, -10.4, 2.7, 0, Math.PI * 2); fillStroke(ctx, '#94a3b8', 1.6);
      ctx.beginPath(); ctx.arc(7.4 - stride * 3.8, 10.4, 2.7, 0, Math.PI * 2); fillStroke(ctx, '#94a3b8', 1.6);

      // Broad muscular torso
      ctx.beginPath();
      ctx.ellipse(-0.4, 0, 8.6, 9.6, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#64748b', lw);
      // Waist belt accent
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-6.2, -6.2); ctx.quadraticCurveTo(-7.8, 0, -6.2, 6.2); ctx.stroke();

      // Head + 3 brown head crests
      ctx.beginPath();
      ctx.ellipse(4.8, 0, 6.2, 6.2, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#94a3b8', lw);
      for (const cy of [-3.4, 0, 3.4]) {
        drawRoundRect(ctx, 1.4, cy - 1.3, 6.2, 2.6, 1.2);
        fillStroke(ctx, '#b45309', 1.35);
      }
      break;
    }

    case 'gengar': {
      // Floating shadow wobble
      const floatX = Math.sin(t * 5.2 + wp) * 1.4;
      const floatY = Math.cos(t * 4.4 + wp) * 1.2;
      ctx.save();
      ctx.translate(floatX, floatY);

      // Outstretched stubby ghost arms
      ctx.beginPath(); ctx.ellipse(4.2, -10.4, 3.4, 4.4, 0.4, 0, Math.PI * 2); fillStroke(ctx, '#7e22ce', lw);
      ctx.beginPath(); ctx.ellipse(4.2, 10.4, 3.4, 4.4, -0.4, 0, Math.PI * 2); fillStroke(ctx, '#7e22ce', lw);

      // Spiky deep-purple ghost body with swept twin ears + dorsal spikes
      ctx.beginPath();
      ctx.moveTo(10.8, 0);
      ctx.quadraticCurveTo(9.4, -7.8, 3.8, -9.2);
      ctx.lineTo(-4.8, -14.2); // left ear
      ctx.lineTo(-2.6, -7.4);
      ctx.lineTo(-8.8, -8.2);
      ctx.lineTo(-6.4, -3.5);
      ctx.lineTo(-12.2, -1.6); // dorsal spike
      ctx.lineTo(-8.2, 0);
      ctx.lineTo(-12.2, 1.6); // dorsal spike
      ctx.lineTo(-6.4, 3.5);
      ctx.lineTo(-8.8, 8.2);
      ctx.lineTo(-2.6, 7.4);
      ctx.lineTo(-4.8, 14.2); // right ear
      ctx.lineTo(3.8, 9.2);
      ctx.quadraticCurveTo(9.4, 7.8, 10.8, 0);
      ctx.closePath();
      fillStroke(ctx, '#7e22ce', lw);

      // Subtle lighter purple crown highlight
      ctx.fillStyle = 'rgba(192, 132, 252, 0.42)';
      ctx.beginPath(); ctx.ellipse(3.0, 0, 4.8, 5.2, 0, 0, Math.PI * 2); ctx.fill();
      // Glowing red eyes peek at very front rim
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.ellipse(8.2, -4.0, 1.4, 2.0, 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(8.2, 4.0, 1.4, 2.0, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      break;
    }

    case 'evoli': {
      // Stepping warm-brown paws
      const fl = stride * 2.4;
      ctx.beginPath(); ctx.ellipse(3.8 + fl, -6.6, 2.8, 1.8, 0.2, 0, Math.PI * 2); fillStroke(ctx, '#92400e', 1.6);
      ctx.beginPath(); ctx.ellipse(3.8 - fl, 6.6, 2.8, 1.8, -0.2, 0, Math.PI * 2); fillStroke(ctx, '#92400e', 1.6);

      // Bushy cream-tipped fox tail wagging behind
      ctx.save();
      ctx.translate(-8.6, 0);
      ctx.rotate(wag * 0.28);
      ctx.beginPath();
      ctx.ellipse(-4.6, 0, 6.4, 4.2, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#b45309', lw);
      ctx.beginPath();
      ctx.moveTo(-6.0, -3.6);
      ctx.lineTo(-11.2, 0);
      ctx.lineTo(-6.0, 3.6);
      ctx.lineTo(-7.2, 0);
      ctx.closePath();
      fillStroke(ctx, '#fef3c7', 1.3);
      ctx.restore();

      // Warm brown fox body
      ctx.beginPath();
      ctx.ellipse(-1.8, 0, 8.2, 6.0, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#b45309', lw);

      // Fluffy cream neck ruff
      ctx.beginPath();
      ctx.ellipse(3.4, 0, 5.2, 7.8, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#fef3c7', lw);

      // Long swept ears
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(4.8, side * 4.4);
        ctx.rotate(side * (-2.25 + wag * 0.08));
        ctx.beginPath(); ctx.ellipse(5.6, 0, 6.4, 2.6, 0, 0, Math.PI * 2); fillStroke(ctx, '#b45309', 1.7);
        ctx.beginPath(); ctx.ellipse(5.4, 0, 3.8, 1.3, 0, 0, Math.PI * 2); ctx.fillStyle = '#451a03'; ctx.fill();
        ctx.restore();
      }

      // Fox head
      ctx.beginPath();
      ctx.ellipse(7.8, 0, 5.8, 5.4, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#b45309', lw);
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(12.8, 0, 1.0, 0, Math.PI * 2); ctx.fill();
      break;
    }

    case 'relaxo': {
      // Heavy alternating feet with cream pads
      ctx.beginPath(); ctx.ellipse(1.5 + stride * 2.4, -12.4, 4.4, 3.0, 0.15, 0, Math.PI * 2); fillStroke(ctx, '#fef3c7', lw);
      ctx.beginPath(); ctx.ellipse(1.5 - stride * 2.4, 12.4, 4.4, 3.0, -0.15, 0, Math.PI * 2); fillStroke(ctx, '#fef3c7', lw);

      // Side arms
      ctx.beginPath(); ctx.ellipse(5.8 - stride * 1.4, -11.4, 4.2, 2.8, 0.35, 0, Math.PI * 2); fillStroke(ctx, '#0f766e', lw);
      ctx.beginPath(); ctx.ellipse(5.8 + stride * 1.4, 11.4, 4.2, 2.8, -0.35, 0, Math.PI * 2); fillStroke(ctx, '#0f766e', lw);

      // Massive wide round teal body
      ctx.beginPath();
      ctx.ellipse(-1.4, 0, 13.6, 12.2, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#0f766e', lw);
      // Cream belly peeking slightly on top-front edge
      ctx.beginPath();
      ctx.ellipse(4.8, 0, 6.8, 8.8, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#fef3c7';
      ctx.fill();

      // Small pointed teal ears + head peeking forward
      ctx.beginPath(); ctx.moveTo(6.2, -6.2); ctx.lineTo(3.6, -11.2); ctx.lineTo(9.4, -8.2); ctx.closePath(); fillStroke(ctx, '#0f766e', lw);
      ctx.beginPath(); ctx.moveTo(6.2, 6.2); ctx.lineTo(3.6, 11.2); ctx.lineTo(9.4, 8.2); ctx.closePath(); fillStroke(ctx, '#0f766e', lw);
      ctx.beginPath();
      ctx.ellipse(9.2, 0, 6.4, 6.8, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#0f766e', lw);
      ctx.beginPath();
      ctx.ellipse(11.6, 0, 4.0, 4.8, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#fef3c7';
      ctx.fill();
      break;
    }

    case 'dratini': {
      // Sinuous curving sky-blue serpent segments undulating with walkPhase
      const segments = [
        { x: -16.8, r: 2.8, ph: -2.6 },
        { x: -12.6, r: 3.9, ph: -1.9 },
        { x: -7.6, r: 4.8, ph: -1.2 },
        { x: -2.2, r: 5.5, ph: -0.5 },
        { x: 3.2, r: 5.8, ph: 0.2 },
      ];
      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        const sy = Math.sin(wp * 0.9 + seg.ph + t * 2.2) * (1.4 + (4 - i) * 0.85);
        ctx.beginPath();
        ctx.arc(seg.x, sy, seg.r, 0, Math.PI * 2);
        fillStroke(ctx, '#3b82f6', lw * 0.9);
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath(); ctx.arc(seg.x, sy, seg.r * 0.34, 0, Math.PI * 2); ctx.fill();
      }

      // White ear-fins fluttering at sides of head
      const finFlap = wag * 0.14;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(6.6, side * 4.4);
        ctx.rotate(side * (-2.1 + finFlap));
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(7.4, -side * 2.2);
        ctx.lineTo(5.0, side * 2.6);
        ctx.closePath();
        fillStroke(ctx, '#f8fafc', 1.5);
        ctx.restore();
      }

      // Dragon head + white rounded snout + pearl
      ctx.beginPath();
      ctx.ellipse(8.2, 0, 6.2, 5.4, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#3b82f6', lw);
      ctx.beginPath();
      ctx.ellipse(13.2, 0, 3.0, 2.8, 0, 0, Math.PI * 2);
      fillStroke(ctx, '#f8fafc', 1.45);
      ctx.beginPath();
      ctx.arc(10.0, 0, 1.5, 0, Math.PI * 2);
      fillStroke(ctx, '#e0f2fe', 1.1);
      break;
    }

    case 'vulpix': {
      const fl = stride * 2.5;
      ctx.beginPath(); ctx.ellipse(4.0 + fl, -6.5, 2.7, 1.8, 0.2, 0, Math.PI * 2); fillStroke(ctx, '#7c2d12', 1.5);
      ctx.beginPath(); ctx.ellipse(4.0 - fl, 6.5, 2.7, 1.8, -0.2, 0, Math.PI * 2); fillStroke(ctx, '#7c2d12', 1.5);
      // 6-tail orange-rust fan swaying behind
      ctx.save();
      ctx.translate(-8.4, 0);
      ctx.rotate(wag * 0.24);
      for (const ang of [-0.55, -0.22, 0.14, 0.48]) {
        ctx.save();
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.ellipse(-6.2, 0, 5.2, 2.2, 0, 0, Math.PI * 2);
        fillStroke(ctx, '#ea580c', 1.35);
        ctx.restore();
      }
      ctx.restore();
      // Rust fox body + ears + head + curly bangs
      ctx.beginPath(); ctx.ellipse(-1.4, 0, 8.2, 6.0, 0, 0, Math.PI * 2); fillStroke(ctx, '#c2410c', lw);
      ctx.beginPath(); ctx.moveTo(4.8, -5.0); ctx.lineTo(1.8, -10.8); ctx.lineTo(8.2, -6.8); ctx.closePath(); fillStroke(ctx, '#c2410c', lw);
      ctx.beginPath(); ctx.moveTo(4.8, 5.0); ctx.lineTo(1.8, 10.8); ctx.lineTo(8.2, 6.8); ctx.closePath(); fillStroke(ctx, '#c2410c', lw);
      ctx.beginPath(); ctx.ellipse(6.8, 0, 5.8, 5.4, 0, 0, Math.PI * 2); fillStroke(ctx, '#c2410c', lw);
      ctx.beginPath(); ctx.arc(9.2, -2.1, 2.0, 0, Math.PI * 2); fillStroke(ctx, '#ea580c', 1.2);
      ctx.beginPath(); ctx.arc(9.6, 0, 2.2, 0, Math.PI * 2); fillStroke(ctx, '#ea580c', 1.2);
      ctx.beginPath(); ctx.arc(9.2, 2.1, 2.0, 0, Math.PI * 2); fillStroke(ctx, '#ea580c', 1.2);
      break;
    }

    case 'flegmon': {
      const fl = stride * 1.5;
      ctx.beginPath(); ctx.ellipse(3.6 + fl, -7.8, 3.3, 2.3, 0.1, 0, Math.PI * 2); fillStroke(ctx, '#f472b6', 1.6);
      ctx.beginPath(); ctx.ellipse(3.6 - fl, 7.8, 3.3, 2.3, -0.1, 0, Math.PI * 2); fillStroke(ctx, '#f472b6', 1.6);
      ctx.beginPath(); ctx.ellipse(-5.4 - fl, -7.6, 3.3, 2.3, -0.1, 0, Math.PI * 2); fillStroke(ctx, '#f472b6', 1.6);
      ctx.beginPath(); ctx.ellipse(-5.4 + fl, 7.6, 3.3, 2.3, 0.1, 0, Math.PI * 2); fillStroke(ctx, '#f472b6', 1.6);
      // Lazy cream-tipped tail
      ctx.save();
      ctx.translate(-9.8, 0);
      ctx.rotate(wag * 0.12);
      ctx.beginPath(); ctx.ellipse(-4.6, 0, 5.2, 2.5, 0, 0, Math.PI * 2); fillStroke(ctx, '#f472b6', 1.5);
      ctx.beginPath(); ctx.arc(-8.6, 0, 2.3, 0, Math.PI * 2); fillStroke(ctx, '#fef3c7', 1.3);
      ctx.restore();
      // Plump pink body + wide cream snout
      ctx.beginPath(); ctx.ellipse(-1.4, 0, 10.6, 8.2, 0, 0, Math.PI * 2); fillStroke(ctx, '#f472b6', lw);
      ctx.beginPath(); ctx.ellipse(8.2, 0, 5.6, 5.8, 0, 0, Math.PI * 2); fillStroke(ctx, '#f472b6', lw);
      ctx.beginPath(); ctx.ellipse(12.2, 0, 3.4, 4.4, 0, 0, Math.PI * 2); fillStroke(ctx, '#fef3c7', 1.4);
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(10.0, -3.6, 0.9, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(10.0, 3.6, 0.9, 0, Math.PI * 2); ctx.fill();
      break;
    }

    case 'tragosso': {
      const fl = stride * 2.4;
      ctx.beginPath(); ctx.ellipse(2.6 + fl, -7.2, 3.1, 2.1, 0.2, 0, Math.PI * 2); fillStroke(ctx, '#b45309', 1.6);
      ctx.beginPath(); ctx.ellipse(2.6 - fl, 7.2, 3.1, 2.1, -0.2, 0, Math.PI * 2); fillStroke(ctx, '#b45309', 1.6);
      // Bone club swinging at right side
      ctx.save();
      ctx.translate(4.8, 9.6);
      ctx.rotate(0.4 + wag * 0.2);
      drawRoundRect(ctx, -1.6, -2.0, 10.2, 3.4, 1.4); fillStroke(ctx, '#f5f5f4', 1.4);
      ctx.beginPath(); ctx.arc(8.4, -1.5, 1.8, 0, Math.PI * 2); fillStroke(ctx, '#f5f5f4', 1.2);
      ctx.beginPath(); ctx.arc(8.4, 1.2, 1.8, 0, Math.PI * 2); fillStroke(ctx, '#f5f5f4', 1.2);
      ctx.restore();
      // Brown back with ridge
      ctx.beginPath(); ctx.ellipse(-2.0, 0, 8.2, 6.8, 0, 0, Math.PI * 2); fillStroke(ctx, '#b45309', lw);
      // Ivory skull helmet facing forward
      ctx.beginPath(); ctx.ellipse(6.4, 0, 6.8, 6.6, 0, 0, Math.PI * 2); fillStroke(ctx, '#f5f5f4', lw);
      ctx.beginPath(); ctx.ellipse(11.4, 0, 3.2, 3.6, 0, 0, Math.PI * 2); fillStroke(ctx, '#f5f5f4', 1.4);
      ctx.fillStyle = '#1c1917';
      ctx.beginPath(); ctx.ellipse(8.8, -4.4, 1.6, 1.9, 0.35, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(8.8, 4.4, 1.6, 1.9, -0.35, 0, Math.PI * 2); ctx.fill();
      break;
    }

    case 'lapras': {
      const pf = stride * 2.2;
      ctx.beginPath(); ctx.ellipse(4.4 + pf, -10.8, 5.4, 2.8, 0.45, 0, Math.PI * 2); fillStroke(ctx, '#0ea5e9', lw);
      ctx.beginPath(); ctx.ellipse(4.4 - pf, 10.8, 5.4, 2.8, -0.45, 0, Math.PI * 2); fillStroke(ctx, '#0ea5e9', lw);
      ctx.beginPath(); ctx.ellipse(-6.8 - pf, -9.8, 4.4, 2.4, -0.4, 0, Math.PI * 2); fillStroke(ctx, '#0ea5e9', lw);
      ctx.beginPath(); ctx.ellipse(-6.8 + pf, 9.8, 4.4, 2.4, 0.4, 0, Math.PI * 2); fillStroke(ctx, '#0ea5e9', lw);
      // Broad slate-blue sea shell with bumps
      ctx.beginPath(); ctx.ellipse(-2.0, 0, 12.2, 10.2, 0, 0, Math.PI * 2); fillStroke(ctx, '#64748b', lw);
      for (const [bx, by] of [[-7.2, -3.5], [-7.2, 3.5], [-1.5, -5.2], [-1.5, 5.2], [-3.2, 0]]) {
        ctx.beginPath(); ctx.arc(bx, by, 2.0, 0, Math.PI * 2); fillStroke(ctx, '#475569', 1.2);
      }
      // Sea-blue neck & gentle snout
      drawRoundRect(ctx, 5.2, -3.6, 6.8, 7.2, 3.2); fillStroke(ctx, '#0ea5e9', lw);
      ctx.beginPath(); ctx.ellipse(12.2, 0, 4.8, 4.4, 0, 0, Math.PI * 2); fillStroke(ctx, '#0ea5e9', lw);
      ctx.beginPath(); ctx.ellipse(15.6, 0, 2.4, 2.6, 0, 0, Math.PI * 2); fillStroke(ctx, '#e0f2fe', 1.2);
      break;
    }

    case 'mew': {
      const hoverY = Math.sin(t * 5.0 + wp) * 1.4;
      ctx.save();
      ctx.translate(0, hoverY);
      // Long swirling pink tail
      ctx.save();
      ctx.translate(-6.2, 0);
      ctx.rotate(wag * 0.25);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-7.2, 3.8, -11.4, -1.6);
      ctx.quadraticCurveTo(-13.8, -4.8, -10.8, -6.2);
      ctx.strokeStyle = INK; ctx.lineWidth = 4.2; ctx.stroke();
      ctx.strokeStyle = '#f9a8d4'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(-10.8, -6.2, 2.8, 1.9, -0.3, 0, Math.PI * 2); fillStroke(ctx, '#f9a8d4', 1.2);
      ctx.restore();
      // Sleek floating pink body & kitten ears
      ctx.beginPath(); ctx.ellipse(-0.8, 0, 6.6, 5.2, 0, 0, Math.PI * 2); fillStroke(ctx, '#f9a8d4', lw);
      ctx.beginPath(); ctx.moveTo(4.0, -4.6); ctx.lineTo(1.2, -10.4); ctx.lineTo(7.4, -6.2); ctx.closePath(); fillStroke(ctx, '#f9a8d4', 1.6);
      ctx.beginPath(); ctx.moveTo(4.0, 4.6); ctx.lineTo(1.2, 10.4); ctx.lineTo(7.4, 6.2); ctx.closePath(); fillStroke(ctx, '#f9a8d4', 1.6);
      ctx.beginPath(); ctx.ellipse(5.8, 0, 5.4, 5.2, 0, 0, Math.PI * 2); fillStroke(ctx, '#f9a8d4', lw);
      ctx.fillStyle = '#0284c7';
      ctx.beginPath(); ctx.ellipse(9.4, -3.2, 1.2, 1.5, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(9.4, 3.2, 1.2, 1.5, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      break;
    }

    case 'die_maus': {
      // Stepping dark-brown paws
      ctx.beginPath(); ctx.ellipse(2.6 + stride * 2.8, -6.8, 3.0, 1.9, 0.15, 0, Math.PI * 2); fillStroke(ctx, '#78350f', 1.5);
      ctx.beginPath(); ctx.ellipse(2.6 - stride * 2.8, 6.8, 3.0, 1.9, -0.15, 0, Math.PI * 2); fillStroke(ctx, '#78350f', 1.5);
      // Thin dark-brown wagging tail
      ctx.save();
      ctx.translate(-8.2, 0);
      ctx.rotate(wag * 0.25);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-5.5, 2.2, -10.5, -0.8);
      ctx.strokeStyle = '#5c2d16'; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.restore();
      // Orange-brown body
      ctx.beginPath(); ctx.ellipse(-1.2, 0, 8.8, 7.2, 0, 0, Math.PI * 2); fillStroke(ctx, '#ea580c', lw);
      // Iconic HUGE round dark-brown ears
      ctx.beginPath(); ctx.arc(4.2, -8.8, 4.9, 0, Math.PI * 2); fillStroke(ctx, '#78350f', lw);
      ctx.beginPath(); ctx.arc(4.2, 8.8, 4.9, 0, Math.PI * 2); fillStroke(ctx, '#78350f', lw);
      // Bright orange-brown head + curious eye rim peeks + dark button nose
      ctx.beginPath(); ctx.ellipse(6.2, 0, 6.2, 6.0, 0, 0, Math.PI * 2); fillStroke(ctx, '#ea580c', lw);
      ctx.beginPath(); ctx.ellipse(11.6, 0, 1.8, 2.0, 0, 0, Math.PI * 2); fillStroke(ctx, '#451a03', 1.2);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(9.4, -3.4, 1.8, 1.4, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(9.4, 3.4, 1.8, 1.4, -0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(10.0, -3.4, 0.7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(10.0, 3.4, 0.7, 0, Math.PI * 2); ctx.fill();
      break;
    }

    case 'saskia': {
      // Stepping dark-brown plush paws
      const fl = stride * 2.5;
      ctx.beginPath(); ctx.ellipse(3.0 + fl, -7.8, 2.9, 2.0, 0.2, 0, Math.PI * 2); fillStroke(ctx, '#5c3317', 1.6);
      ctx.beginPath(); ctx.ellipse(3.0 - fl, 7.8, 2.9, 2.0, -0.2, 0, Math.PI * 2); fillStroke(ctx, '#5c3317', 1.6);
      // Curled monkey plush tail
      ctx.save();
      ctx.translate(-8.4, 0);
      ctx.rotate(wag * 0.24);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-5.8, 3.8, -8.8, -2.0);
      ctx.strokeStyle = INK; ctx.lineWidth = 4.6; ctx.stroke();
      ctx.strokeStyle = '#5c3317'; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.restore();
      // Light-blue ribbed corduroy overall back + shoulders
      ctx.beginPath(); ctx.ellipse(-1.4, 0, 8.6, 7.4, 0, 0, Math.PI * 2); fillStroke(ctx, '#5c3317', lw);
      drawRoundRect(ctx, -6.2, -5.8, 9.6, 11.6, 3.0); fillStroke(ctx, '#7dd3fc', 1.6);
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.0;
      for (const ry of [-3.4, -1.1, 1.1, 3.4]) {
        ctx.beginPath(); ctx.moveTo(-5.6, ry); ctx.lineTo(2.8, ry); ctx.stroke();
      }
      // 2 tiny white buttons on the straps
      ctx.beginPath(); ctx.arc(2.6, -3.2, 1.15, 0, Math.PI * 2); fillStroke(ctx, '#ffffff', 0.9);
      ctx.beginPath(); ctx.arc(2.6, 3.2, 1.15, 0, Math.PI * 2); fillStroke(ctx, '#ffffff', 0.9);
      // Round fluffy monkey ears with tan inner ear
      ctx.beginPath(); ctx.arc(5.2, -7.8, 3.2, 0, Math.PI * 2); fillStroke(ctx, '#5c3317', 1.6);
      ctx.beginPath(); ctx.arc(5.2, 7.8, 3.2, 0, Math.PI * 2); fillStroke(ctx, '#5c3317', 1.6);
      // Plush head + tan snout edge + tiny wooden bead hint
      ctx.beginPath(); ctx.ellipse(6.8, 0, 5.8, 5.8, 0, 0, Math.PI * 2); fillStroke(ctx, '#5c3317', lw);
      ctx.beginPath(); ctx.ellipse(10.8, 0, 2.4, 3.2, 0, 0, Math.PI * 2); fillStroke(ctx, '#e7c6a5', 1.2);
      ctx.beginPath(); ctx.arc(3.4, -1.3, 1.1, 0, Math.PI * 2); fillStroke(ctx, '#b45309', 0.8);
      ctx.beginPath(); ctx.arc(3.4, 1.3, 1.1, 0, Math.PI * 2); fillStroke(ctx, '#b45309', 0.8);
      break;
    }

    case 'brian_griffin': {
      const fl = stride * 2.8;
      // Stepping white paws
      ctx.beginPath(); ctx.ellipse(3.6 + fl, -6.8, 3.0, 1.9, 0.18, 0, Math.PI * 2); fillStroke(ctx, '#f8fafc', 1.5);
      ctx.beginPath(); ctx.ellipse(3.6 - fl, 6.8, 3.0, 1.9, -0.18, 0, Math.PI * 2); fillStroke(ctx, '#f8fafc', 1.5);
      // Wagging white labrador tail
      ctx.save();
      ctx.translate(-8.6, 0);
      ctx.rotate(wag * 0.34);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-5.8, 2.4, -9.8, -0.6);
      ctx.strokeStyle = INK; ctx.lineWidth = 4.6; ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.restore();
      // Sleek white torso + bright red collar & gold tag
      ctx.beginPath(); ctx.ellipse(-1.4, 0, 8.2, 6.6, 0, 0, Math.PI * 2); fillStroke(ctx, '#ffffff', lw);
      drawRoundRect(ctx, 2.2, -5.8, 2.8, 11.6, 1.2); fillStroke(ctx, '#dc2626', 1.5);
      ctx.beginPath(); ctx.arc(5.4, 0, 1.5, 0, Math.PI * 2); fillStroke(ctx, '#facc15', 1.0);
      // Floppy white ears, rounded head & prominent forward snout with black nose
      ctx.beginPath(); ctx.ellipse(4.8, -6.8, 3.4, 2.0, -0.35, 0, Math.PI * 2); fillStroke(ctx, '#e2e8f0', 1.5);
      ctx.beginPath(); ctx.ellipse(4.8, 6.8, 3.4, 2.0, 0.35, 0, Math.PI * 2); fillStroke(ctx, '#e2e8f0', 1.5);
      ctx.beginPath(); ctx.ellipse(5.8, 0, 5.4, 5.4, 0, 0, Math.PI * 2); fillStroke(ctx, '#ffffff', lw);
      ctx.beginPath(); ctx.ellipse(10.6, 0, 3.8, 2.9, 0, 0, Math.PI * 2); fillStroke(ctx, '#ffffff', 1.7);
      ctx.beginPath(); ctx.ellipse(13.8, 0, 1.6, 1.8, 0, 0, Math.PI * 2); fillStroke(ctx, '#0f172a', 1.1);
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(8.4, -2.2, 0.9, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(8.4, 2.2, 0.9, 0, Math.PI * 2); ctx.fill();
      break;
    }

    case 'spongebob': {
      const fl = stride * 2.6;
      // Stepping glossy black shoes
      ctx.beginPath(); ctx.ellipse(2.4 + fl, -6.4, 2.8, 1.8, 0.12, 0, Math.PI * 2); fillStroke(ctx, '#0f172a', 1.4);
      ctx.beginPath(); ctx.ellipse(2.4 - fl, 6.4, 2.8, 1.8, -0.12, 0, Math.PI * 2); fillStroke(ctx, '#0f172a', 1.4);
      // Yellow swinging sponge arms
      ctx.beginPath(); ctx.ellipse(3.4 - fl * 0.8, -8.8, 3.6, 1.7, 0.35, 0, Math.PI * 2); fillStroke(ctx, '#fde047', 1.5);
      ctx.beginPath(); ctx.ellipse(3.4 + fl * 0.8, 8.8, 3.6, 1.7, -0.35, 0, Math.PI * 2); fillStroke(ctx, '#fde047', 1.5);
      // Brown square pants rim behind/under sponge + white collar + red tie tip forward
      drawRoundRect(ctx, -7.8, -7.6, 6.4, 15.2, 1.8); fillStroke(ctx, '#92400e', 1.7);
      // Top-down rectangular bright yellow sponge block with lime pores
      drawRoundRect(ctx, -5.6, -8.2, 13.8, 16.4, 2.6); fillStroke(ctx, '#fde047', lw);
      ctx.fillStyle = '#a3e635';
      for (const [px, py, pr] of [[-2.6, -4.8, 1.4], [-1.8, 4.4, 1.5], [2.4, -5.2, 1.2], [3.2, 4.8, 1.3], [0.4, 0.2, 1.1]]) {
        ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
      }
      // Forward white shirt collar, red tie & big forward-peeking blue eyes + sponge nose
      ctx.beginPath(); ctx.moveTo(7.4, -3.2); ctx.lineTo(10.8, 0); ctx.lineTo(7.4, 3.2); ctx.closePath(); fillStroke(ctx, '#dc2626', 1.2);
      ctx.beginPath(); ctx.ellipse(10.2, 0, 2.4, 1.2, 0, 0, Math.PI * 2); fillStroke(ctx, '#fde047', 1.3);
      ctx.beginPath(); ctx.arc(7.8, -3.4, 2.3, 0, Math.PI * 2); fillStroke(ctx, '#ffffff', 1.2);
      ctx.beginPath(); ctx.arc(7.8, 3.4, 2.3, 0, Math.PI * 2); fillStroke(ctx, '#ffffff', 1.2);
      ctx.fillStyle = '#0284c7';
      ctx.beginPath(); ctx.arc(8.5, -3.4, 1.1, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(8.5, 3.4, 1.1, 0, Math.PI * 2); ctx.fill();
      break;
    }

    default: {
      ctx.beginPath();
      ctx.arc(0, 0, 9.2, 0, Math.PI * 2);
      fillStroke(ctx, '#facc15', lw);
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(5.5, -3.2, 1.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(5.5, 3.2, 1.3, 0, Math.PI * 2); ctx.fill();
      break;
    }
  }

  ctx.restore();
}

// ---------- Wild Spawn & Map Helpers ----------

function getGridDimensions(mapGrid) {
  if (!Array.isArray(mapGrid) || mapGrid.length === 0) {
    return { hasGrid: false, w: 28, h: 18 };
  }
  const first = mapGrid[0];
  const hasGrid = typeof first === 'string' || Array.isArray(first);
  if (!hasGrid) return { hasGrid: false, w: 28, h: 18 };
  const w = typeof first === 'string' ? first.length : (Array.isArray(first) ? first.length : 28);
  return { hasGrid: true, w: Math.max(1, w), h: mapGrid.length };
}

function getTileRaw(mapGrid, tx, ty) {
  if (!Array.isArray(mapGrid) || mapGrid.length === 0) return null;
  if (ty < 0 || ty >= mapGrid.length) return null;
  const row = mapGrid[ty];
  if (typeof row === 'string') {
    if (tx < 0 || tx >= row.length) return null;
    return row[tx];
  }
  if (!Array.isArray(row) || tx < 0 || tx >= row.length) return null;
  return row[tx];
}

function classifyTile(raw) {
  if (raw == null) return { walkable: true, isWater: false, isBuilding: false, biome: 'street' };
  if (typeof raw === 'object') {
    const t = String(raw.type || raw.kind || raw.biome || '').toLowerCase();
    const isWater = Boolean(raw.isWater || /water|river|lake|isar|sea|ocean|pond/.test(t));
    const isBuilding = Boolean(raw.isBuilding || /building|house|wall|roof|blocked|highway|bridge|subway/.test(t));
    const walkable = raw.walkable !== undefined ? Boolean(raw.walkable) : (!isWater && !isBuilding);
    return { walkable, isWater, isBuilding, biome: inferBiomeFromString(t) };
  }
  const rawStr = String(raw);
  if (rawStr === '.') return { walkable: true, isWater: false, isBuilding: false, biome: 'park' };
  if (rawStr === ',') return { walkable: true, isWater: false, isBuilding: false, biome: 'beach' };
  if (rawStr === '#') return { walkable: true, isWater: false, isBuilding: false, biome: 'street' };
  if (rawStr === '~') return { walkable: false, isWater: true, isBuilding: false, biome: 'water' };
  if (rawStr === 'H' || rawStr === '=' || rawStr === 'U') {
    return { walkable: false, isWater: false, isBuilding: true, biome: 'street' };
  }
  const s = rawStr.toLowerCase();
  if (/water|river|lake|isar|sea|ocean|pond|^w$|^~$/.test(s)) return { walkable: false, isWater: true, isBuilding: false, biome: 'water' };
  if (/building|house|wall|roof|blocked|highway|bridge|subway|^b$|^h$|^u$|^=$/.test(s)) {
    return { walkable: false, isWater: false, isBuilding: true, biome: 'street' };
  }
  return { walkable: true, isWater: false, isBuilding: false, biome: inferBiomeFromString(s) };
}

function inferBiomeFromString(s) {
  if (/park|grass|meadow|garden|green|lawn/.test(s)) return 'park';
  if (/forest|woods|wood|tree/.test(s)) return 'forest';
  if (/beach|sand|shore|strand|coast/.test(s)) return 'beach';
  if (/night|alley|dark|grave|cemetery|club|bar|ruin/.test(s)) return 'night';
  if (/water|river|lake|isar|pond/.test(s)) return 'water';
  return 'street';
}

function isNearBuilding(wx, wy, buildings) {
  if (!Array.isArray(buildings)) return false;
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    if (!b) continue;
    const bx = Number.isFinite(b.tileX) ? b.tileX + 0.5 : (Number.isFinite(b.x) ? b.x + (b.w ? b.w * 0.5 : 0.5) : NaN);
    const by = Number.isFinite(b.tileY) ? b.tileY + 0.5 : (Number.isFinite(b.y) ? b.y + (b.h ? b.h * 0.5 : 0.5) : NaN);
    if (!Number.isFinite(bx) || !Number.isFinite(by)) continue;
    // If pixel-sized rect from block scenery, skip non-tile coordinates
    if (bx > 200 || by > 200) continue;
    if (Math.hypot(wx - bx, wy - by) < 1.0) return true;
  }
  return false;
}

function isWorldPosWalkable(wx, wy, mapGrid, buildings, isWalkableFn = null) {
  if (!Number.isFinite(wx) || !Number.isFinite(wy)) return false;
  const { hasGrid, w, h } = getGridDimensions(mapGrid);
  if (hasGrid) {
    if (wx < 0.5 || wx >= w - 0.5 || wy < 0.5 || wy >= h - 0.5) return false;
    const cell = classifyTile(getTileRaw(mapGrid, Math.floor(wx), Math.floor(wy)));
    if (!cell.walkable || cell.isWater || cell.isBuilding) return false;
  }
  if (isNearBuilding(wx, wy, buildings)) return false;
  if (typeof isWalkableFn === 'function' && !isWalkableFn(wx, wy)) return false;
  return true;
}

function ensureWanderingFields(spawn) {
  if (!spawn) return spawn;
  if (!Number.isFinite(spawn.heading)) spawn.heading = Math.random() * Math.PI * 2 - Math.PI;
  if (!Number.isFinite(spawn.walkPhase)) spawn.walkPhase = Math.random() * Math.PI * 2;
  if (!Number.isFinite(spawn.speed) || spawn.speed <= 0) spawn.speed = 0.42 + Math.random() * 0.20;
  if (!Number.isFinite(spawn.turnTimer)) spawn.turnTimer = 1.6 + Math.random() * 2.6;
  if (!Number.isFinite(spawn.homeX)) spawn.homeX = spawn.wx;
  if (!Number.isFinite(spawn.homeY)) spawn.homeY = spawn.wy;
  return spawn;
}

function detectTileBiome(mapGrid, tx, ty, w, h) {
  const info = classifyTile(getTileRaw(mapGrid, tx, ty));
  if (info.biome && info.biome !== 'street') return info.biome;

  // Check immediate neighbors for water / beach shoreline
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const n = classifyTile(getTileRaw(mapGrid, tx + dx, ty + dy));
      if (n.isWater) return (tx + ty) % 3 === 0 ? 'beach' : 'water';
      if (n.biome === 'forest') return 'forest';
      if (n.biome === 'park') return 'park';
    }
  }

  // Soft spatial fallback for maps without rich tile labels
  const nx = tx / Math.max(1, w);
  const ny = ty / Math.max(1, h);
  if (ny > 0.72) return nx > 0.5 ? 'beach' : 'water';
  if (ny < 0.25 && nx < 0.45) return 'forest';
  if (ny < 0.3 && nx >= 0.45) return 'park';
  if (nx > 0.72 && ny >= 0.3 && ny <= 0.72) return 'night';
  if (nx < 0.22 && ny >= 0.25 && ny <= 0.72) return 'park';
  return 'street';
}

const RARITY_SPAWN_WEIGHTS = {
  'Häufig': 1.35,
  'Ungewöhnlich': 1.0,
  'Selten': 0.65,
  'Legendär Selten': 0.35,
};

function pickPokemonForBiome(biome, existingIds) {
  const pool = POKEMON_ORDER.filter((id) => POKEMON_CATALOG[id].biomes.includes(biome));
  const candidates = pool.length > 0 ? pool : POKEMON_ORDER;
  const fresh = candidates.filter((id) => !existingIds.has(id));
  const chosenPool = fresh.length > 0 ? fresh : candidates;
  const weights = chosenPool.map((id) => RARITY_SPAWN_WEIGHTS[POKEMON_CATALOG[id]?.rarity] ?? 1.0);
  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  let r = Math.random() * totalWeight;
  for (let i = 0; i < chosenPool.length; i++) {
    r -= weights[i];
    if (r <= 0) return chosenPool[i];
  }
  return chosenPool[chosenPool.length - 1];
}

function makeSpawnObject(wx, wy, pokeId, biome) {
  return {
    id: `wp_${Date.now()}_${Math.floor(Math.random() * 1e6)}`,
    wx,
    wy,
    pokeId,
    biome,
    spawnedAt: Date.now(),
    heading: Math.random() * Math.PI * 2 - Math.PI,
    walkPhase: Math.random() * Math.PI * 2,
    speed: 0.42 + Math.random() * 0.20,
    turnTimer: 1.6 + Math.random() * 2.6,
    homeX: wx,
    homeY: wy,
  };
}

function createSpawnCandidate(mapGrid, buildings, existingSpawns, isWalkableFn = null) {
  const { hasGrid, w, h } = getGridDimensions(mapGrid);
  const existingIds = new Set((existingSpawns || []).map((s) => s.pokeId));

  // Prefer off-road natural habitat spawns (parks, meadows, riverbanks, forest clearings, beaches)
  // provided by the v3.5+ world engine when available.
  const habitatPicker =
    typeof window !== 'undefined' && typeof window._plfWorld?.pickPokemonHabitatSpawn === 'function'
      ? window._plfWorld.pickPokemonHabitatSpawn
      : null;
  if (habitatPicker) {
    for (let attempt = 0; attempt < 24; attempt++) {
      let pick = null;
      try {
        pick = habitatPicker({ existingSpawns: existingSpawns || [], attempt });
      } catch {
        break;
      }
      if (!pick) continue;
      const wx = Number(pick.wx ?? pick.x);
      const wy = Number(pick.wy ?? pick.y);
      if (!Number.isFinite(wx) || !Number.isFinite(wy)) continue;
      if (hasGrid && (wx < 0.5 || wx >= w - 0.5 || wy < 0.5 || wy >= h - 0.5)) continue;
      if (isNearBuilding(wx, wy, buildings)) continue;
      if (typeof isWalkableFn === 'function' && !isWalkableFn(wx, wy)) continue;
      const tooClose = (existingSpawns || []).some((s) => Math.hypot(s.wx - wx, s.wy - wy) < 2.6);
      if (tooClose && attempt < 18) continue;
      const rawBiome = typeof pick.biome === 'string' && pick.biome.trim()
        ? inferBiomeFromString(pick.biome.toLowerCase())
        : null;
      const biome = rawBiome && rawBiome !== 'water'
        ? rawBiome
        : detectTileBiome(mapGrid, Math.floor(wx), Math.floor(wy), w, h);
      const pokeId = pickPokemonForBiome(biome, existingIds);
      return makeSpawnObject(wx, wy, pokeId, biome);
    }
  }

  for (let attempt = 0; attempt < 180; attempt++) {
    const tx = hasGrid ? 1 + Math.floor(Math.random() * Math.max(1, w - 2)) : 1 + Math.floor(Math.random() * Math.max(1, w - 2));
    const ty = hasGrid ? 1 + Math.floor(Math.random() * Math.max(1, h - 2)) : 1 + Math.floor(Math.random() * Math.max(1, h - 2));
    const raw = getTileRaw(mapGrid, tx, ty);
    const cell = classifyTile(raw);
    if (!cell.walkable || cell.isWater || cell.isBuilding) continue;

    // Prefer park ('.') and sand (','); allow city road ('#') only if needed
    if (attempt < 110 && raw === '#') continue;

    const wx = tx + 0.5 + (Math.random() - 0.5) * 0.36;
    const wy = ty + 0.5 + (Math.random() - 0.5) * 0.36;
    if (isNearBuilding(wx, wy, buildings)) continue;
    if (typeof isWalkableFn === 'function' && !isWalkableFn(wx, wy)) continue;

    const tooClose = (existingSpawns || []).some((s) => Math.hypot(s.wx - wx, s.wy - wy) < 2.6);
    if (tooClose && attempt < 140) continue;

    const biome = detectTileBiome(mapGrid, tx, ty, w, h);
    const pokeId = pickPokemonForBiome(biome, existingIds);
    return makeSpawnObject(wx, wy, pokeId, biome);
  }

  // Deterministic scan fallback so we never spawn on water, highway, bridge, subway, or building
  if (hasGrid) {
    for (const allowRoad of [false, true]) {
      for (let ty = 1; ty < h - 1; ty++) {
        for (let tx = 1; tx < w - 1; tx++) {
          const raw = getTileRaw(mapGrid, tx, ty);
          const cell = classifyTile(raw);
          if (!cell.walkable || cell.isWater || cell.isBuilding) continue;
          if (!allowRoad && raw === '#') continue;
          const wx = tx + 0.5;
          const wy = ty + 0.5;
          if (isNearBuilding(wx, wy, buildings)) continue;
          if (typeof isWalkableFn === 'function' && !isWalkableFn(wx, wy)) continue;
          const biome = detectTileBiome(mapGrid, tx, ty, w, h);
          const pokeId = pickPokemonForBiome(biome, existingIds);
          return makeSpawnObject(wx, wy, pokeId, biome);
        }
      }
    }
  }

  // Last-resort fallback for empty/no-grid test maps
  const wx = 2.5 + Math.random() * Math.max(4, w - 5);
  const wy = 2.5 + Math.random() * Math.max(4, h - 5);
  const biome = ['park', 'water', 'forest', 'beach', 'night', 'street'][Math.floor(Math.random() * 6)];
  const pokeId = pickPokemonForBiome(biome, existingIds);
  return makeSpawnObject(wx, wy, pokeId, biome);
}

export function ensureWildPokemonSpawns(gameState, mapGrid, buildings, isWalkableFn = null) {
  if (!gameState || typeof gameState !== 'object') return [];
  if (!Array.isArray(gameState.wildPokemonSpawns)) {
    gameState.wildPokemonSpawns = [];
  }
  gameState.wildPokemonSpawns = gameState.wildPokemonSpawns.filter((s) => {
    if (!s || !POKEMON_CATALOG[s.pokeId] || !Number.isFinite(s.wx) || !Number.isFinite(s.wy)) return false;
    if (!isWorldPosWalkable(s.wx, s.wy, mapGrid, buildings, isWalkableFn)) return false;
    ensureWanderingFields(s);
    return true;
  });
  while (gameState.wildPokemonSpawns.length < TARGET_WILD_COUNT) {
    gameState.wildPokemonSpawns.push(
      createSpawnCandidate(mapGrid, buildings, gameState.wildPokemonSpawns, isWalkableFn)
    );
  }
  return gameState.wildPokemonSpawns;
}

export function respawnWildPokemon(gameState, spawnId, mapGrid, buildings, isWalkableFn = null) {
  if (!gameState || typeof gameState !== 'object') return null;
  if (!Array.isArray(gameState.wildPokemonSpawns)) gameState.wildPokemonSpawns = [];
  const idx = gameState.wildPokemonSpawns.findIndex((s) => s && s.id === spawnId);
  if (idx >= 0) gameState.wildPokemonSpawns.splice(idx, 1);
  const fresh = createSpawnCandidate(mapGrid, buildings, gameState.wildPokemonSpawns, isWalkableFn);
  gameState.wildPokemonSpawns.push(fresh);
  return fresh;
}

export function stepWildPokemon(gameState, dt, mapGrid, buildings, isWalkableFn = null) {
  const spawns = gameState?.wildPokemonSpawns;
  if (!Array.isArray(spawns) || spawns.length === 0) return;
  const stepDt = Math.min(0.05, Math.max(0, Number(dt) || 0));
  if (stepDt <= 0) return;

  const pl = gameState.players?.[gameState.activePlayerIndex];
  const plX = pl ? (Number.isFinite(pl.wx) ? pl.wx : (Number.isFinite(pl.x) ? pl.x + 0.5 : NaN)) : NaN;
  const plY = pl ? (Number.isFinite(pl.wy) ? pl.wy : (Number.isFinite(pl.y) ? pl.y + 0.5 : NaN)) : NaN;
  const hasPlayer = Number.isFinite(plX) && Number.isFinite(plY);

  for (let i = 0; i < spawns.length; i++) {
    const sp = spawns[i];
    if (!sp || !POKEMON_CATALOG[sp.pokeId] || !Number.isFinite(sp.wx) || !Number.isFinite(sp.wy)) continue;
    ensureWanderingFields(sp);

    sp.turnTimer -= stepDt;
    const distToPlayer = hasPlayer ? Math.hypot(sp.wx - plX, sp.wy - plY) : Infinity;
    const distToHome = Math.hypot(sp.wx - sp.homeX, sp.wy - sp.homeY);

    let speedMult = 1.0;
    if (distToPlayer < 2.4 && distToPlayer > 0.001) {
      // Playful slight evasion drift away from player (soft turn, still easily catchable on foot)
      const awayAngle = Math.atan2(sp.wy - plY, sp.wx - plX);
      sp.heading = lerpAngle(sp.heading, awayAngle, Math.min(1, stepDt * 3.0));
      speedMult = 1.18;
      if (sp.turnTimer < 0.35) sp.turnTimer = 0.55;
    } else if (distToHome > 7.0) {
      // Softly pull back toward (homeX, homeY)
      const homeAngle = Math.atan2(sp.homeY - sp.wy, sp.homeX - sp.wx);
      sp.heading = lerpAngle(sp.heading, homeAngle, Math.min(1, stepDt * 2.1));
    } else if (sp.turnTimer <= 0) {
      // Natural wander direction change
      sp.heading = normalizeAngle(sp.heading + (Math.random() - 0.5) * 1.9);
      sp.turnTimer = 1.6 + Math.random() * 2.6;
    }

    const moveDist = sp.speed * speedMult * stepDt;
    const nx = sp.wx + Math.cos(sp.heading) * moveDist;
    const ny = sp.wy + Math.sin(sp.heading) * moveDist;

    if (isWorldPosWalkable(nx, ny, mapGrid, buildings, isWalkableFn)) {
      sp.wx = nx;
      sp.wy = ny;
    } else {
      // Blocked: steer smoothly away and reset turnTimer briefly
      const steerDir = i % 2 === 0 ? 1 : -1;
      const altHeading = normalizeAngle(sp.heading + steerDir * (1.35 + Math.random() * 0.9));
      const ax = sp.wx + Math.cos(altHeading) * moveDist;
      const ay = sp.wy + Math.sin(altHeading) * moveDist;
      if (isWorldPosWalkable(ax, ay, mapGrid, buildings, isWalkableFn)) {
        sp.heading = altHeading;
        sp.wx = ax;
        sp.wy = ay;
      } else {
        sp.heading = normalizeAngle(sp.heading + Math.PI * 0.72 * steerDir);
      }
      sp.turnTimer = 0.45 + Math.random() * 0.6;
    }

    sp.walkPhase += sp.speed * stepDt * 10.5;
  }
}

export function findNearbyWildPokemon(gameState, player, radius = 1.45) {
  const spawns = gameState?.wildPokemonSpawns;
  if (!Array.isArray(spawns) || !player) return null;
  const px = Number.isFinite(player.wx) ? player.wx : (Number(player.x) || 0) + 0.5;
  const py = Number.isFinite(player.wy) ? player.wy : (Number(player.y) || 0) + 0.5;
  let best = null;
  let bestDist = radius;
  for (let i = 0; i < spawns.length; i++) {
    const s = spawns[i];
    if (!s || !POKEMON_CATALOG[s.pokeId]) continue;
    const d = Math.hypot(px - s.wx, py - s.wy);
    if (d <= bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return best;
}

export function drawWildPokemonOnMap(ctx, gameState, timeSec, camX, camY, camScale) {
  if (!ctx || !Array.isArray(gameState?.wildPokemonSpawns)) return;
  if (Number.isFinite(camScale) && camScale < 0.35) return;

  const scale = Number.isFinite(camScale) && camScale > 0 ? camScale : 1;
  const viewW = (ctx.canvas ? (ctx.canvas.clientWidth || 1160) : 1160) / scale;
  const viewH = (ctx.canvas ? (ctx.canvas.clientHeight || 720) : 720) / scale;
  const pad = 90;
  const hasCam = Number.isFinite(camX) && Number.isFinite(camY);

  ctx.save();
  for (let i = 0; i < gameState.wildPokemonSpawns.length; i++) {
    const sp = gameState.wildPokemonSpawns[i];
    if (!sp || !POKEMON_CATALOG[sp.pokeId]) continue;
    const def = POKEMON_CATALOG[sp.pokeId];
    const px = sp.wx * DEFAULT_TILE_SIZE;
    const py = sp.wy * DEFAULT_TILE_SIZE;

    if (hasCam) {
      if (Math.abs(px - camX) > viewW * 0.5 + pad || Math.abs(py - camY) > viewH * 0.5 + pad) {
        continue;
      }
    }

    const meta = getBiomeMeta(sp.biome);
    const pulse = 18.5 + Math.sin((timeSec || 0) * 3.8 + i * 1.1) * 2.8;

    // Subtle pulsing biome aura ring underneath
    ctx.beginPath();
    ctx.arc(px, py, pulse, 0, Math.PI * 2);
    ctx.fillStyle = meta.ring;
    ctx.fill();
    ctx.lineWidth = 2.0;
    ctx.strokeStyle = meta.color;
    ctx.stroke();

    // True top-down walking Pokémon body
    drawTopDownPokemonBody(ctx, sp.pokeId, px, py, sp.heading || 0, sp.walkPhase || 0, timeSec || 0, 0.92);

    // Tiny Pokéball indicator pill & #090d16-outlined nametag pill only when zoomed in
    if (scale >= 0.72) {
      const bx = px + 14;
      const by = py - 15 + Math.sin((timeSec || 0) * 5 + i) * 1.2;
      ctx.beginPath(); ctx.arc(bx, by, 5.4, 0, Math.PI * 2); fillStroke(ctx, '#ffffff', 1.6);
      ctx.beginPath(); ctx.arc(bx, by, 4.7, Math.PI, 0); ctx.fillStyle = '#ef4444'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(bx - 5.2, by); ctx.lineTo(bx + 5.2, by);
      ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.beginPath(); ctx.arc(bx, by, 1.7, 0, Math.PI * 2); fillStroke(ctx, '#ffffff', 1.1);

      const fontSize = Math.max(8.5, Math.min(11.0, 9.5 + (scale - 1) * 1.0));
      ctx.font = `800 ${fontSize}px "Space Grotesk", system-ui, sans-serif`;
      const label = def.name;
      const tw = Math.max(30, ctx.measureText(label).width + 12);
      const pillH = Math.round(fontSize + 6);
      const nx = px - tw * 0.5;
      const ny = py - 27 - pillH * 0.5;

      drawRoundRect(ctx, nx, ny, tw, pillH, 6);
      ctx.fillStyle = 'rgba(9, 13, 22, 0.90)';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.fillStyle = '#fde047';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, px, ny + pillH * 0.5 + 0.5);
    }
  }
  ctx.restore();
}

export function drawOverworldBuddyPokemon(ctx, player, timeSec, tileSize = DEFAULT_TILE_SIZE) {
  if (!ctx || !player) return;
  const buddyId = Array.isArray(player.activePokemon) ? player.activePokemon[0] : null;
  if (!buddyId || !POKEMON_CATALOG[buddyId]) return;

  const px = (Number.isFinite(player.wx) ? player.wx : (Number(player.x) || 0) + 0.5) * tileSize;
  const py = (Number.isFinite(player.wy) ? player.wy : (Number(player.y) || 0) + 0.5) * tileSize;
  const heading = Number.isFinite(player.heading) ? player.heading : 0;
  const followDist = 34;
  const bx = px - Math.cos(heading) * followDist;
  const by = py - Math.sin(heading) * followDist;

  ctx.save();
  // Soft buddy halo underneath
  ctx.beginPath();
  ctx.arc(bx, by, 13.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
  ctx.fill();
  drawTopDownPokemonBody(
    ctx,
    buddyId,
    bx,
    by,
    heading,
    Number.isFinite(player.walkPhase) ? player.walkPhase : (timeSec || 0) * 6,
    timeSec || 0,
    0.76
  );
  ctx.restore();
}

// ---------- Pokébox & Pokédex Modal (ComicStageShell) ----------

function paintMiniSpriteCanvas(canvas, pokeId, timeSec = 0, locked = false) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  if (locked) {
    ctx.save();
    ctx.filter = 'brightness(0) opacity(0.32)';
    drawPokemonSprite(ctx, pokeId, w * 0.5, h * 0.54, Math.min(w, h) * 0.62, 0);
    ctx.restore();
    ctx.font = `900 ${Math.round(h * 0.36)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#334155';
    ctx.fillText('?', w * 0.5, h * 0.5);
  } else {
    drawPokemonSprite(ctx, pokeId, w * 0.5, h * 0.54, Math.min(w, h) * 0.62, timeSec);
  }
}

function escapePokeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function openPokemonBoxModal(container, player, { onUpdate, onClose } = {}) {
  if (!container) return null;
  ensurePokemonState(player);

  let closed = false;
  let rafId = 0;
  let statusMsg = '';
  let statusTone = '#0f172a';
  const liveCanvases = [];
  const initialFocusId = player.activePokemon[0] || player.pokemonBox[0] || POKEMON_ORDER[0];
  let selectedDexId = initialFocusId;
  let selectedIdx = Math.max(0, POKEMON_ORDER.indexOf(initialFocusId));

  const KB_FOCUS_OUTLINE = '3px solid #fbbf24';
  const KB_FOCUS_SHADOW = '0 0 0 2px #090d16, 0 0 14px rgba(251,191,36,0.55)';

  const kbHook = () => ({
    selectedIdx,
    selectedId: POKEMON_ORDER[selectedIdx],
    selectedDexId,
  });
  if (typeof window !== 'undefined') {
    window.__PLF_POKEBOX_KB__ = kbHook;
  }

  const getBadges = () => [
    { text: `Pokédex ${player.pokemonBox.length} / ${POKEMON_ORDER.length}`, tone: 'amber' },
    { text: `🔴 ${player.pokeballs.pokeball}`, tone: 'neutral' },
    { text: `🔵 ${player.pokeballs.superball}`, tone: 'ocean' },
  ];

  const modalCard = container.closest?.('.modal-card') || null;
  const savedModalStyles = modalCard
    ? {
        maxWidth: modalCard.style.maxWidth,
        width: modalCard.style.width,
        maxHeight: modalCard.style.maxHeight,
        overflowY: modalCard.style.overflowY,
      }
    : null;
  if (modalCard) {
    modalCard.style.width = 'min(96vw, 1260px)';
    modalCard.style.maxWidth = 'min(96vw, 1260px)';
    modalCard.style.maxHeight = '92vh';
    modalCard.style.overflowY = 'auto';
  }

  const closeModal = () => {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown);
    if (modalCard && savedModalStyles) {
      modalCard.style.maxWidth = savedModalStyles.maxWidth;
      modalCard.style.width = savedModalStyles.width;
      modalCard.style.maxHeight = savedModalStyles.maxHeight;
      modalCard.style.overflowY = savedModalStyles.overflowY;
    }
    if (typeof window !== 'undefined' && window.__PLF_POKEBOX_KB__ === kbHook) {
      delete window.__PLF_POKEBOX_KB__;
    }
    if (shell && typeof shell.destroy === 'function') shell.destroy();
    if (typeof onClose === 'function') onClose();
  };

  const shell = mountComicStageShell(container, {
    title: 'Pokébox & Pokédex',
    subtitle: 'Gen-1 & Kult-Roster · Maximal 2 aktive Begleiter',
    badges: getBadges(),
    controlsHint: '⌨️ Pfeiltasten / WASD: Wählen · [ENTER / SPACE]: Ins Team / Aus Team · [Bild↑/↓]: Scrollen · [ESC]: Schließen',
    accent: '#ef4444',
    onAbort: closeModal,
    hasHostAbort: Boolean(modalCard?.querySelector?.('.minigame-abort-bar')),
  });

  const body = shell.stageEl || shell.bodyEl;
  body.style.cssText = 'display:flex; flex-direction:column; gap:8px; padding:10px 12px 14px; background:#fffbeb; color:#090d16; overflow-y:auto; overflow-x:hidden; max-height:calc(92vh - 110px); box-sizing:border-box;';

  const detectGridCols = () => {
    const cards = Array.from(body.querySelectorAll('[data-poke-toggle]'));
    if (cards.length < 2 || typeof cards[0].getBoundingClientRect !== 'function') return 7;
    const firstTop = cards[0].getBoundingClientRect().top;
    let cols = 0;
    for (let i = 0; i < cards.length; i++) {
      if (Math.abs(cards[i].getBoundingClientRect().top - firstTop) <= 8) cols++;
      else break;
    }
    return cols > 0 ? cols : 7;
  };

  const buildDossierHtml = (dexId) => {
    const p = POKEMON_CATALOG[dexId] || POKEMON_CATALOG[POKEMON_ORDER[0]];
    const owned = player.pokemonBox.includes(p.id);
    if (!owned) {
      const biomeLabels = p.biomes.map((b) => getBiomeMeta(b).label).join(' · ');
      return `
        <div id="plf-pokedex-dossier" style="flex-shrink:0; box-sizing:border-box; border:3px solid ${INK}; border-radius:14px; background:#f1f5f9; box-shadow:3px 3px 0 ${INK}; padding:14px; display:flex; align-items:center; gap:14px; flex-wrap:wrap;">
          <div style="width:76px; height:76px; border:2.5px dashed #94a3b8; border-radius:12px; background:#e2e8f0; display:flex; align-items:center; justify-content:center; flex-shrink:0;">
            <canvas data-dossier-canvas="${p.id}" data-locked="1" width="76" height="76" style="width:68px; height:68px;"></canvas>
          </div>
          <div style="flex:1; min-width:220px; display:flex; flex-direction:column; gap:4px;">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <span style="font-size:11px; font-weight:900; padding:2px 7px; border-radius:999px; background:#334155; color:#f8fafc;">${p.dexNo || ''}</span>
              <span style="font-size:15px; font-weight:900;">📖 Unentdecktes Pokémon (???)</span>
              <span style="font-size:11px; font-weight:800; padding:1px 7px; border-radius:999px; background:#e2e8f0; border:1.5px solid #94a3b8; color:#475569;">${escapePokeHtml(p.rarity)}</span>
            </div>
            <div style="font-size:12px; font-weight:700; color:#475569;">Lebensraum: ${escapePokeHtml(biomeLabels)}</div>
            <div style="font-size:12px; color:#64748b; font-style:italic;">Fange dieses Pokémon, um seinen einzigartigen Charakter, seine Münchner Marotte und den vollständigen Pokédex-Eintrag freizuschalten.</div>
          </div>
        </div>
      `;
    }

    const profile = getPokemonProfile(player, p.id);
    const displayName = getPokemonDisplayName(player, p.id, { includeSpecies: true });
    const eff = getEffectivePokemonStats(player, p.id);
    const bonusText = formatTraitBonusLabel(profile?.trait);
    const speciesLore = POKEDEX_SPECIES_LORE[p.id] || '';
    const traitEmoji = profile?.trait?.emoji || '✨';
    const traitName = profile?.trait?.name || 'Eigenwillig';
    const traitDesc = profile?.trait?.desc || '';
    const caughtLoc = profile?.caughtLocation || '';

    return `
      <div id="plf-pokedex-dossier" style="flex-shrink:0; box-sizing:border-box; border:3px solid ${INK}; border-radius:14px; background:#ffffff; box-shadow:4px 4px 0 ${INK};">
        <div style="border-radius:11px 11px 0 0; background:linear-gradient(90deg, ${p.typeColor}33 0%, #fef08a88 100%); border-bottom:2.5px solid ${INK}; padding:10px 12px; display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
          <div style="display:flex; align-items:center; gap:10px; min-width:0; flex:1;">
            <div style="width:68px; height:68px; border:2.5px solid ${INK}; border-radius:12px; background:#fffbeb; box-shadow:2px 2px 0 ${INK}; display:flex; align-items:center; justify-content:center; flex-shrink:0;">
              <canvas data-dossier-canvas="${p.id}" data-locked="0" width="76" height="76" style="width:62px; height:62px;"></canvas>
            </div>
            <div style="min-width:0; flex:1;">
              <div style="font-size:10px; font-weight:900; text-transform:uppercase; letter-spacing:0.06em; color:#475569;">📖 Individueller Pokédex-Eintrag &amp; Spitzname</div>
              <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-top:2px;">
                <span style="font-size:10.5px; font-weight:900; padding:1px 6px; border-radius:999px; background:#090d16; color:#f8fafc;">${p.dexNo || ''}</span>
                <span style="font-size:16px; font-weight:900; color:${INK};">${p.emoji} ${escapePokeHtml(displayName)}</span>
                <span style="font-size:10px; font-weight:900; padding:1px 6px; border-radius:999px; background:#0f172a; color:#fde047;">Lv. ${eff.level}</span>
                <span style="font-size:10px; font-weight:800; padding:1px 6px; border-radius:999px; background:${p.typeColor}; border:1.5px solid ${INK}; color:${INK};">${escapePokeHtml(p.type)}</span>
                ${caughtLoc ? `<span style="font-size:10px; font-weight:800; padding:1px 6px; border-radius:999px; background:#e0f2fe; border:1.5px solid ${INK}; color:#0c4a6e;">📍 ${escapePokeHtml(caughtLoc)}</span>` : ''}
              </div>
              <div style="font-size:11px; font-weight:800; color:#334155; margin-top:2px;">${eff.hp} KP · ${eff.atk} ATK · ${eff.spd} INIT · Signatur: ${escapePokeHtml(p.moveName)}</div>
            </div>
          </div>
          <button type="button" id="plf-poke-personality-reroll" style="padding:5px 9px; font-size:11px; font-weight:900; border:2px solid ${INK}; border-radius:9px; background:#f8fafc; color:${INK}; box-shadow:2px 2px 0 ${INK}; cursor:pointer; flex-shrink:0;">🎲 Charakter neu</button>
        </div>

        <div style="padding:10px 12px 12px; display:flex; flex-direction:column; gap:8px; border-radius:0 0 11px 11px;">
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; background:#fefce8; border:2px solid ${INK}; border-radius:10px; padding:7px 9px;">
            <label for="plf-poke-nickname-input" style="font-size:11.5px; font-weight:900; white-space:nowrap;">✏️ Spitzname:</label>
            <input id="plf-poke-nickname-input" type="text" maxlength="18" value="${escapePokeHtml(profile?.nickname || '')}" placeholder="Spitzname vergeben..." style="flex:1; min-width:130px; padding:5px 9px; font-size:12.5px; font-weight:800; border:2.5px solid ${INK}; border-radius:8px; background:#ffffff; color:${INK}; outline:none;" />
            <button type="button" id="plf-poke-nickname-save" style="padding:5px 10px; font-size:11.5px; font-weight:900; border:2.5px solid ${INK}; border-radius:8px; background:#22c55e; color:${INK}; box-shadow:2px 2px 0 ${INK}; cursor:pointer;">💾 Speichern</button>
            <button type="button" id="plf-poke-nickname-random" style="padding:5px 10px; font-size:11.5px; font-weight:900; border:2.5px solid ${INK}; border-radius:8px; background:#fde047; color:${INK}; box-shadow:2px 2px 0 ${INK}; cursor:pointer;">🎲 Zufallsname</button>
          </div>

          <div class="plf-dossier-traits-grid">
            <div style="border:2px solid ${INK}; border-radius:10px; background:#f8fafc; padding:7px 9px;">
              <div style="font-size:10px; font-weight:900; text-transform:uppercase; color:#475569; margin-bottom:2px;">Wesen / Charakter</div>
              <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
                <span style="font-size:12.5px; font-weight:900;">${escapePokeHtml(traitEmoji)} ${escapePokeHtml(traitName)}</span>
                ${bonusText ? `<span style="font-size:9.5px; font-weight:900; padding:1px 6px; border-radius:999px; background:#bbf7d0; border:1.5px solid ${INK}; color:#14532d;">${escapePokeHtml(bonusText)}</span>` : ''}
              </div>
              ${traitDesc ? `<div style="font-size:11px; color:#334155; margin-top:2px; line-height:1.3;">${escapePokeHtml(traitDesc)}</div>` : ''}
            </div>

            <div style="border:2px solid ${INK}; border-radius:10px; background:#f8fafc; padding:7px 9px;">
              <div style="font-size:10px; font-weight:900; text-transform:uppercase; color:#475569; margin-bottom:2px;">Persönliche Eigenart</div>
              <div style="font-size:11.5px; font-weight:700; color:${INK}; line-height:1.32;">${escapePokeHtml(profile?.personalQuirk || '')}</div>
            </div>

            <div style="border:2px solid ${INK}; border-radius:10px; background:#f8fafc; padding:7px 9px;">
              <div style="font-size:10px; font-weight:900; text-transform:uppercase; color:#475569; margin-bottom:2px;">Liebt / Mag gar nicht</div>
              <div style="font-size:11px; color:#15803d; font-weight:800; line-height:1.32;">❤️ ${escapePokeHtml(profile?.favoriteSnack || '')}</div>
              <div style="font-size:11px; color:#b91c1c; font-weight:800; line-height:1.32; margin-top:2px;">🚫 ${escapePokeHtml(profile?.petPeeve || '')}</div>
            </div>

            <div style="border:2px solid ${INK}; border-radius:10px; background:#f8fafc; padding:7px 9px;">
              <div style="font-size:10px; font-weight:900; text-transform:uppercase; color:#475569; margin-bottom:2px;">Dynamik mit Tobi &amp; Anni</div>
              <div style="font-size:11.5px; font-weight:700; color:${INK}; line-height:1.32;">${escapePokeHtml(profile?.coupleBond || '')}</div>
            </div>
          </div>

          <div style="border:2px solid ${INK}; border-radius:10px; background:#fffbeb; padding:8px 10px; display:flex; flex-direction:column; gap:4px;">
            <div style="font-size:10px; font-weight:900; text-transform:uppercase; color:#92400e;">Pokédex-Eintrag (${escapePokeHtml(p.name)})</div>
            <div style="font-size:11.5px; color:#334155; font-style:italic; line-height:1.38;">${escapePokeHtml(speciesLore)}</div>
            <div style="font-size:12px; color:${INK}; font-weight:700; line-height:1.42; border-top:1.5px dashed rgba(9,13,22,0.22); padding-top:4px;">${escapePokeHtml(profile?.pokedexBio || '')}</div>
          </div>
        </div>
      </div>
    `;
  };

  const wireDossierEvents = () => {
    const dossierEl = body.querySelector('#plf-pokedex-dossier');
    if (!dossierEl) return;

    const dossierCanvas = dossierEl.querySelector('canvas[data-dossier-canvas]');
    if (dossierCanvas) {
      const id = dossierCanvas.getAttribute('data-dossier-canvas');
      const locked = dossierCanvas.getAttribute('data-locked') === '1';
      liveCanvases.push({ cv: dossierCanvas, id, locked, isDossier: true });
      paintMiniSpriteCanvas(dossierCanvas, id, performance.now() / 1000, locked);
    }

    const nickInput = dossierEl.querySelector('#plf-poke-nickname-input');
    const saveBtn = dossierEl.querySelector('#plf-poke-nickname-save');
    const randomBtn = dossierEl.querySelector('#plf-poke-nickname-random');
    const rerollBtn = dossierEl.querySelector('#plf-poke-personality-reroll');

    const saveCurrentNickname = (valOverride) => {
      const rawVal = valOverride !== undefined ? valOverride : (nickInput ? nickInput.value : '');
      const res = setPokemonNickname(player, selectedDexId, rawVal);
      if (res.ok) {
        statusMsg = res.nickname
          ? `Spitzname gespeichert: ${res.nickname} (${POKEMON_CATALOG[selectedDexId].name})!`
          : `Spitzname zurückgesetzt auf ${POKEMON_CATALOG[selectedDexId].name}.`;
        statusTone = '#15803d';
        if (typeof onUpdate === 'function') onUpdate(player, { ok: true, renamed: true, pokeId: selectedDexId, nickname: res.nickname });
        render();
        syncCardFocus(false);
      }
    };

    if (nickInput) {
      nickInput.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') {
          e.preventDefault();
          saveCurrentNickname();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          nickInput.blur();
        }
      });
    }
    if (saveBtn) {
      saveBtn.addEventListener('click', () => saveCurrentNickname());
    }
    if (randomBtn) {
      randomBtn.addEventListener('click', () => {
        const rolled = rollRandomPokemonNickname(selectedDexId);
        if (nickInput) nickInput.value = rolled;
        saveCurrentNickname(rolled);
      });
    }
    if (rerollBtn) {
      rerollBtn.addEventListener('click', () => {
        const nextProf = rerollPokemonPersonality(player, selectedDexId);
        if (nextProf) {
          const dName = getPokemonDisplayName(player, selectedDexId);
          statusMsg = `Neuer Charakter für ${dName}: ${nextProf.trait?.emoji || ''} ${nextProf.trait?.name || ''}!`;
          statusTone = '#7c3aed';
          if (typeof onUpdate === 'function') onUpdate(player, { ok: true, rerolled: true, pokeId: selectedDexId });
          render();
          syncCardFocus(false);
        }
      });
    }
  };

  const refreshDossierOnly = () => {
    const oldEl = body.querySelector('#plf-pokedex-dossier');
    if (!oldEl) return;
    // Remove previous dossier canvas from liveCanvases
    for (let i = liveCanvases.length - 1; i >= 0; i--) {
      if (liveCanvases[i].isDossier) liveCanvases.splice(i, 1);
    }
    const wrapper = document.createElement('div');
    wrapper.innerHTML = buildDossierHtml(selectedDexId).trim();
    const nextEl = wrapper.firstElementChild;
    if (nextEl && oldEl.parentNode) {
      oldEl.parentNode.replaceChild(nextEl, oldEl);
      wireDossierEvents();
    }
  };

  const syncCardFocus = (shouldScroll = false) => {
    const targetId = POKEMON_ORDER[selectedIdx];
    const ownedSet = new Set(player.pokemonBox);
    const cards = body.querySelectorAll('[data-poke-toggle]');
    cards.forEach((btn) => {
      const id = btn.getAttribute('data-poke-toggle');
      const isFocused = id === targetId;
      btn.classList.toggle('kb-focus', isFocused);
      if (isFocused) {
        btn.style.outline = KB_FOCUS_OUTLINE;
        btn.style.boxShadow = KB_FOCUS_SHADOW;
        if (shouldScroll) {
          try {
            btn.scrollIntoView({ block: 'nearest' });
          } catch {
            // Ignore scroll errors in non-layout environments
          }
        }
      } else {
        btn.style.outline = 'none';
        btn.style.boxShadow = ownedSet.has(id) ? `2.5px 2.5px 0 ${INK}` : 'none';
      }
    });
  };

  const toggleSelectedPokemon = () => {
    const id = POKEMON_ORDER[selectedIdx];
    if (!id || !POKEMON_CATALOG[id]) return;
    selectedDexId = id;
    if (!player.pokemonBox.includes(id)) {
      statusMsg = `${POKEMON_CATALOG[id].name} wurde noch nicht gefangen.`;
      statusTone = '#b45309';
      render();
      syncCardFocus(true);
      return;
    }
    const res = toggleActivePokemon(player, id);
    statusMsg = res.msg || '';
    statusTone = res.ok ? (res.equipped ? '#15803d' : '#0369a1') : '#dc2626';
    if (typeof onUpdate === 'function') onUpdate(player, res);
    render();
    syncCardFocus(true);
  };

  const render = () => {
    liveCanvases.length = 0;
    shell.setBadges(getBadges());
    const ownedSet = new Set(player.pokemonBox);
    const active = player.activePokemon;
    const focusedId = POKEMON_ORDER[selectedIdx];
    if (!selectedDexId || !POKEMON_CATALOG[selectedDexId]) {
      selectedDexId = active[0] || player.pokemonBox[0] || focusedId || POKEMON_ORDER[0];
    }

    const teamSlotsHtml = [0, 1].map((slotIdx) => {
      const id = active[slotIdx];
      if (!id || !POKEMON_CATALOG[id]) {
        return `
          <div style="flex:1; min-width:190px; display:flex; align-items:center; gap:10px; padding:10px 12px; border:2.5px dashed #94a3b8; border-radius:12px; background:#f8fafc;">
            <div style="width:52px; height:52px; border-radius:10px; background:#e2e8f0; display:flex; align-items:center; justify-content:center; font-size:22px; color:#64748b;">+</div>
            <div>
              <div style="font-weight:900; font-size:13px; color:#475569;">Team-Slot ${slotIdx + 1} frei</div>
              <div style="font-size:11.5px; color:#64748b;">Wähle unten ein gefangenes Pokémon.</div>
            </div>
          </div>
        `;
      }
      const p = POKEMON_CATALOG[id];
      const dName = getPokemonDisplayName(player, id, { includeSpecies: true });
      const eff = getEffectivePokemonStats(player, id);
      return `
        <div data-team-remove="${id}" style="flex:1; min-width:190px; display:flex; align-items:center; gap:10px; padding:8px 12px; border:3px solid ${INK}; border-radius:12px; background:#ffffff; box-shadow:3px 3px 0 ${INK}; cursor:pointer;">
          <canvas data-poke-canvas="${id}" width="64" height="64" style="width:56px; height:56px; flex-shrink:0;"></canvas>
          <div style="flex:1; min-width:0;">
            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
              <span style="font-weight:900; font-size:14px;">${escapePokeHtml(dName)}</span>
              <span style="font-size:10px; font-weight:900; padding:1px 6px; border-radius:999px; background:#0f172a; color:#fde047; border:1.5px solid ${INK};">Lv. ${eff.level}</span>
              <span style="font-size:10.5px; font-weight:800; padding:1px 6px; border-radius:999px; background:${p.typeColor}; border:1.5px solid ${INK}; color:${INK};">${p.type}</span>
            </div>
            <div style="font-size:11px; color:#334155; font-weight:700; margin-top:2px;">${p.moveName} · ${eff.hp} HP · ${eff.atk} ATK</div>
            <div style="font-size:10.5px; color:#0f766e; font-weight:700; margin-top:1px;">${p.buddyPerkDesc}</div>
          </div>
          <span style="font-size:11px; font-weight:900; color:#dc2626; padding:3px 7px; border:2px solid ${INK}; border-radius:8px; background:#fee2e2;">Box</span>
        </div>
      `;
    }).join('');

    const gridHtml = POKEMON_ORDER.map((id) => {
      const p = POKEMON_CATALOG[id];
      const owned = ownedSet.has(id);
      const isActive = active.includes(id);
      const isFocused = id === focusedId;
      const dName = owned ? getPokemonDisplayName(player, id) : '???';
      const eff = owned ? getEffectivePokemonStats(player, id) : null;
      const biomeLabels = p.biomes.map((b) => getBiomeMeta(b).label).join(' · ');
      return `
        <button type="button" data-poke-toggle="${id}" class="${isFocused ? 'kb-focus' : ''}" ${owned ? '' : 'disabled'}
          style="min-height:106px; min-width:0; display:flex; flex-direction:column; align-items:center; justify-content:space-between; position:relative; gap:2px; padding:15px 5px 6px; border-radius:12px; text-align:center;
          border:${isActive ? '3px' : '2.5px'} solid ${owned ? INK : '#94a3b8'};
          background:${isActive ? '#fef08a' : owned ? '#ffffff' : '#f1f5f9'};
          outline:${isFocused ? KB_FOCUS_OUTLINE : 'none'};
          box-shadow:${isFocused ? KB_FOCUS_SHADOW : owned ? `2.5px 2.5px 0 ${INK}` : 'none'};
          cursor:${owned ? 'pointer' : 'default'}; color:${INK};">
          <span style="position:absolute; top:4px; left:6px; font-size:9px; font-weight:900; color:#475569; line-height:1;">${p.dexNo || ''}</span>
          ${isActive ? `<span style="position:absolute; top:3px; right:5px; background:#16a34a; color:#fff; border:1.5px solid ${INK}; border-radius:999px; font-size:8px; font-weight:900; padding:1px 4px; line-height:1.1;">AKTIV</span>` : ''}
          <div style="width:52px; height:46px; display:flex; align-items:center; justify-content:center; flex-shrink:0;">
            <canvas data-poke-canvas="${id}" data-locked="${owned ? '0' : '1'}" width="68" height="64" style="width:52px; height:46px;"></canvas>
          </div>
          <div style="font-weight:900; font-size:11.5px; line-height:1.15; max-width:100%; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${owned ? `${p.emoji} ${escapePokeHtml(dName)}` : '???'}</div>
          ${owned ? `<div style="font-size:9px; font-weight:900; padding:1px 6px; border-radius:999px; background:#0f172a; color:#fde047; line-height:1.15;">Lv. ${eff.level}</div>` : `<div style="font-size:9.5px; font-weight:800; color:#64748b; max-width:100%; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${biomeLabels}">${biomeLabels}</div>`}
          ${owned ? `<div style="font-size:9px; color:#0f172a; background:${p.typeColor}33; border-radius:6px; padding:1px 5px; font-weight:700; max-width:100%; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${p.moveName}</div>` : `<div style="font-size:9px; color:#64748b; max-width:100%; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${p.rarity}</div>`}
        </button>
      `;
    }).join('');

    body.innerHTML = `
      <style>
        .plf-pokebox-layout {
          display: flex;
          flex-direction: column;
          gap: 10px;
          flex-shrink: 0;
          width: 100%;
          box-sizing: border-box;
        }
        .plf-pokebox-left,
        .plf-pokebox-right {
          display: flex;
          flex-direction: column;
          gap: 8px;
          min-width: 0;
          flex-shrink: 0;
        }
        .plf-pokedex-grid {
          display: grid;
          grid-template-columns: repeat(7, minmax(0, 1fr));
          gap: 6px;
        }
        .plf-dossier-traits-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(195px, 1fr));
          gap: 7px;
        }
        @media (min-width: 860px) {
          .plf-pokebox-layout {
            display: grid;
            grid-template-columns: minmax(0, 1.18fr) minmax(355px, 1fr);
            gap: 12px;
            align-items: start;
          }
          .plf-pokedex-grid {
            grid-template-columns: repeat(5, minmax(0, 1fr));
          }
          .plf-dossier-traits-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (min-width: 1120px) {
          .plf-pokedex-grid {
            grid-template-columns: repeat(7, minmax(0, 1fr));
          }
        }
        @media (max-width: 760px) {
          .plf-pokedex-grid {
            grid-template-columns: repeat(auto-fill, minmax(98px, 1fr));
          }
        }
      </style>
      <div style="flex-shrink:0; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:6px;">
        <div style="font-weight:900; font-size:13px;">🎒 Inventar: 🔴 ${player.pokeballs.pokeball} Pokébälle · 🔵 ${player.pokeballs.superball} Superbälle</div>
        <div style="font-weight:900; font-size:12.5px; background:#fde047; border:2px solid ${INK}; border-radius:999px; padding:2px 10px;">Pokédex: ${player.pokemonBox.length} / ${POKEMON_ORDER.length} gefangen</div>
      </div>
      ${statusMsg ? `<div style="flex-shrink:0; font-size:12px; font-weight:900; padding:5px 10px; border:2px solid ${INK}; border-radius:9px; background:#ffffff; color:${statusTone};">${escapePokeHtml(statusMsg)}</div>` : ''}
      <div class="plf-pokebox-layout">
        <div class="plf-pokebox-left">
          <div style="flex-shrink:0; display:flex; gap:8px; flex-wrap:wrap;">
            ${teamSlotsHtml}
          </div>
          <div class="plf-pokedex-grid" style="flex-shrink:0;">
            ${gridHtml}
          </div>
        </div>
        <div class="plf-pokebox-right">
          ${buildDossierHtml(selectedDexId)}
        </div>
      </div>
      <div style="flex-shrink:0; display:flex; align-items:center; justify-content:flex-end; margin-top:2px;">
        <button type="button" id="pokebox-close-btn" data-plf-finish-exit="1" style="padding:7px 16px; font-weight:900; font-size:13px; border:2.5px solid ${INK}; border-radius:10px; background:#22c55e; color:${INK}; box-shadow:3px 3px 0 ${INK}; cursor:pointer;">🚪 Schließen [ESC]</button>
      </div>
    `;

    body.querySelectorAll('canvas[data-poke-canvas]').forEach((cv) => {
      const id = cv.getAttribute('data-poke-canvas');
      const locked = cv.getAttribute('data-locked') === '1';
      liveCanvases.push({ cv, id, locked });
      paintMiniSpriteCanvas(cv, id, performance.now() / 1000, locked);
    });

    wireDossierEvents();

    body.querySelectorAll('[data-poke-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-poke-toggle');
        const idx = POKEMON_ORDER.indexOf(id);
        if (idx >= 0) selectedIdx = idx;
        selectedDexId = id;
        const res = toggleActivePokemon(player, id);
        statusMsg = res.msg || '';
        statusTone = res.ok ? '#15803d' : '#dc2626';
        if (typeof onUpdate === 'function') onUpdate(player, res);
        render();
      });
    });

    body.querySelectorAll('[data-team-remove]').forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.getAttribute('data-team-remove');
        const idx = POKEMON_ORDER.indexOf(id);
        if (idx >= 0) selectedIdx = idx;
        selectedDexId = id;
        const res = toggleActivePokemon(player, id);
        statusMsg = res.msg || '';
        statusTone = res.ok ? '#0369a1' : '#dc2626';
        if (typeof onUpdate === 'function') onUpdate(player, res);
        render();
      });
    });

    const closeBtn = body.querySelector('#pokebox-close-btn');
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
  };

  const animate = (t) => {
    if (closed) return;
    const sec = t / 1000;
    for (let i = 0; i < liveCanvases.length; i++) {
      const entry = liveCanvases[i];
      if (!entry.locked) {
        paintMiniSpriteCanvas(entry.cv, entry.id, sec, false);
      }
    }
    rafId = requestAnimationFrame(animate);
  };

  const onKeyDown = (e) => {
    if (closed) return;
    const tgt = e.target;
    if (tgt && (tgt.id === 'plf-poke-nickname-input' || tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA')) {
      return;
    }
    const k = e.key.toLowerCase();
    const total = POKEMON_ORDER.length;
    if (e.key === 'Escape' || e.key === 'Backspace') {
      e.preventDefault();
      closeModal();
      return;
    }
    if (e.key === 'PageDown' || e.key === 'PageUp') {
      e.preventDefault();
      const scrollStep = (e.key === 'PageDown' ? 1 : -1) * Math.max(220, Math.round((body.clientHeight || 400) * 0.72));
      const scroller = body.scrollHeight > body.clientHeight + 2 ? body : (modalCard || body);
      if (typeof scroller.scrollBy === 'function') {
        scroller.scrollBy({ top: scrollStep, behavior: 'smooth' });
      } else {
        scroller.scrollTop += scrollStep;
      }
      return;
    }
    if (e.key === 'ArrowRight' || k === 'd') {
      e.preventDefault();
      selectedIdx = (selectedIdx + 1) % total;
      selectedDexId = POKEMON_ORDER[selectedIdx];
      syncCardFocus(true);
      refreshDossierOnly();
      return;
    }
    if (e.key === 'ArrowLeft' || k === 'a') {
      e.preventDefault();
      selectedIdx = (selectedIdx - 1 + total) % total;
      selectedDexId = POKEMON_ORDER[selectedIdx];
      syncCardFocus(true);
      refreshDossierOnly();
      return;
    }
    if (e.key === 'ArrowDown' || k === 's') {
      e.preventDefault();
      const cols = detectGridCols();
      selectedIdx = Math.min(total - 1, selectedIdx + cols);
      selectedDexId = POKEMON_ORDER[selectedIdx];
      syncCardFocus(true);
      refreshDossierOnly();
      return;
    }
    if (e.key === 'ArrowUp' || k === 'w') {
      e.preventDefault();
      const cols = detectGridCols();
      selectedIdx = Math.max(0, selectedIdx - cols);
      selectedDexId = POKEMON_ORDER[selectedIdx];
      syncCardFocus(true);
      refreshDossierOnly();
      return;
    }
    if (e.key === 'Enter' || e.key === ' ' || e.code === 'Space') {
      e.preventDefault();
      toggleSelectedPokemon();
    }
  };

  window.addEventListener('keydown', onKeyDown);
  render();
  rafId = requestAnimationFrame(animate);

  return {
    destroy: closeModal,
    refresh: render,
  };
}

// ---------- World Lookup & Realtime Companion Helpers ----------

export function findWildPokemonAtWorldPos(gameState, wx, wy, radius = 0.95) {
  const spawns = gameState?.wildPokemonSpawns;
  if (!Array.isArray(spawns) || !Number.isFinite(wx) || !Number.isFinite(wy)) return null;
  const maxR = Number.isFinite(radius) && radius >= 0 ? radius : 0.95;
  let best = null;
  let bestDist = maxR;
  for (let i = 0; i < spawns.length; i++) {
    const s = spawns[i];
    if (!s || !POKEMON_CATALOG[s.pokeId]) continue;
    if (s.caught || s.captured || s.active === false || s.removed) continue;
    const sx = Number.isFinite(s.wx) ? s.wx : (Number.isFinite(s.x) ? s.x + 0.5 : NaN);
    const sy = Number.isFinite(s.wy) ? s.wy : (Number.isFinite(s.y) ? s.y + 0.5 : NaN);
    if (!Number.isFinite(sx) || !Number.isFinite(sy)) continue;
    const d = Math.hypot(wx - sx, wy - sy);
    if (d <= bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return best;
}

export function createRealtimePokemonCompanions(player, baseX = 380, baseY = 348, offsets = [-78, 78]) {
  ensurePokemonState(player);
  const active = Array.isArray(player?.activePokemon) ? player.activePokemon : [];
  const offArr = Array.isArray(offsets) && offsets.length > 0 ? offsets : [-78, 78];
  const companions = [];
  for (let i = 0; i < active.length && companions.length < 2; i++) {
    const pokeId = active[i];
    const baseDef = POKEMON_CATALOG[pokeId];
    if (!baseDef) continue;
    const eff = getEffectivePokemonStats(player, pokeId);
    const displayName = getPokemonDisplayName(player, pokeId);
    const def = {
      ...baseDef,
      name: displayName,
      speciesName: baseDef.name,
      hp: eff.hp,
      atk: eff.atk,
      spd: eff.spd,
      range: eff.range,
      level: eff.level,
    };
    const idx = companions.length;
    const offsetX = Number.isFinite(offArr[idx]) ? offArr[idx] : (idx === 0 ? -78 : 78);
    const maxCd = Math.max(1.15, 2.2 - (def.spd || 20) * 0.02);
    companions.push({
      pokeId,
      displayName,
      def,
      level: eff.level,
      xp: eff.xp,
      nextXp: eff.nextXp,
      hp: eff.hp,
      atk: eff.atk,
      range: eff.range,
      offsetX,
      x: baseX + offsetX,
      y: baseY,
      cd: 0.55 + idx * 0.35,
      maxCd,
      muzzle: 0,
      bolts: [],
    });
  }
  return companions;
}

export function stepAndDrawRealtimePokemon(ctx, companions, enemies, dt, timeSec, opts = {}) {
  if (!Array.isArray(companions) || companions.length === 0) return;

  const {
    anchorX = 380,
    anchorY = 348,
    minX = 36,
    maxX = 724,
    spriteSize = 36,
    isEnemyAlive = (e) => e.hp > 0,
    onHitEnemy = () => {},
  } = opts || {};

  const stepDt = Number.isFinite(dt) && dt > 0 ? dt : 0;
  const tSec = Number.isFinite(timeSec) ? timeSec : 0;
  const aliveEnemies = Array.isArray(enemies) ? enemies.filter((e) => e && isEnemyAlive(e)) : [];

  for (let i = 0; i < companions.length; i++) {
    const c = companions[i];
    if (!c || !c.def) continue;

    const prevX = Number.isFinite(c.x) ? c.x : anchorX;
    const prevY = Number.isFinite(c.y) ? c.y : anchorY;
    c.x = Math.max(minX, Math.min(maxX, anchorX + (Number(c.offsetX) || 0)));
    c.y = anchorY;
    const movedDist = Math.hypot(c.x - prevX, c.y - prevY);
    c.walkPhase = (Number(c.walkPhase) || 0) + (movedDist > 0.15 ? movedDist * 0.24 : stepDt * 3.4);
    c.cd = (Number(c.cd) || 0) - stepDt;
    c.muzzle = Math.max(0, (Number(c.muzzle) || 0) - stepDt);

    if (!Array.isArray(c.bolts)) c.bolts = [];
    for (let j = c.bolts.length - 1; j >= 0; j--) {
      c.bolts[j].life -= stepDt;
      if (c.bolts[j].life <= 0) c.bolts.splice(j, 1);
    }

    let nearestEnemy = null;
    let bestDist = Infinity;
    for (let k = 0; k < aliveEnemies.length; k++) {
      const e = aliveEnemies[k];
      if (!Number.isFinite(e.x) || !Number.isFinite(e.y)) continue;
      const d = Math.hypot(e.x - c.x, e.y - c.y);
      if (d < bestDist) {
        bestDist = d;
        nearestEnemy = e;
      }
    }

    const desiredAim = nearestEnemy
      ? Math.atan2(nearestEnemy.y - c.y, nearestEnemy.x - c.x)
      : -Math.PI * 0.5;
    c.aimAngle = Number.isFinite(c.aimAngle)
      ? lerpAngle(c.aimAngle, desiredAim, Math.min(1, stepDt * 12 || 0.25))
      : desiredAim;

    if (c.cd <= 0 && nearestEnemy) {
      const tgt = nearestEnemy;
      const color = c.def.color || c.def.typeColor || '#facc15';
      const dmg = Math.max(10, Math.round((c.def.atk || 20) * 0.65));
      const tx = Number.isFinite(tgt.x) ? tgt.x : c.x;
      const ty = Number.isFinite(tgt.y) ? tgt.y : c.y - 120;
      c.aimAngle = Math.atan2(ty - c.y, tx - c.x);
      c.bolts.push({
        sx: c.x + Math.cos(c.aimAngle) * 10,
        sy: c.y + Math.sin(c.aimAngle) * 10,
        tx,
        ty,
        color,
        life: 0.24,
        maxLife: 0.24,
      });
      if (typeof onHitEnemy === 'function') {
        onHitEnemy(tgt, dmg, color, c.def);
      }
      c.cd = c.maxCd;
      c.muzzle = 0.22;
    }
  }

  if (!ctx) return;

  ctx.save();
  // Pass 1: active elemental energy beams & impact rings
  for (let i = 0; i < companions.length; i++) {
    const c = companions[i];
    if (!c || !Array.isArray(c.bolts)) continue;
    for (let j = 0; j < c.bolts.length; j++) {
      const b = c.bolts[j];
      const alpha = Math.max(0, Math.min(1, b.life / Math.max(0.01, b.maxLife || 0.24)));
      const inv = 1 - alpha;
      const dx = b.tx - b.sx;
      const dy = b.ty - b.sy;
      const len = Math.max(1, Math.hypot(dx, dy));
      const nx = -dy / len;
      const ny = dx / len;
      const wave = Math.sin(tSec * 40 + j * 1.7) * 5 * alpha;

      const mid1x = b.sx + dx * 0.33 + nx * wave;
      const mid1y = b.sy + dy * 0.33 + ny * wave;
      const mid2x = b.sx + dx * 0.67 - nx * wave;
      const mid2y = b.sy + dy * 0.67 - ny * wave;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Dark comic ink rim
      ctx.beginPath();
      ctx.moveTo(b.sx, b.sy);
      ctx.lineTo(mid1x, mid1y);
      ctx.lineTo(mid2x, mid2y);
      ctx.lineTo(b.tx, b.ty);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 8.5 * alpha + 2.5;
      ctx.stroke();

      // Colored elemental beam
      ctx.beginPath();
      ctx.moveTo(b.sx, b.sy);
      ctx.lineTo(mid1x, mid1y);
      ctx.lineTo(mid2x, mid2y);
      ctx.lineTo(b.tx, b.ty);
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 5 * alpha + 1.5;
      ctx.stroke();

      // Bright inner energy core
      ctx.beginPath();
      ctx.moveTo(b.sx, b.sy);
      ctx.lineTo(mid1x, mid1y);
      ctx.lineTo(mid2x, mid2y);
      ctx.lineTo(b.tx, b.ty);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.0 * alpha + 0.6;
      ctx.stroke();

      // Target impact ring
      const ringR = 8 + inv * 24;
      ctx.beginPath();
      ctx.arc(b.tx, b.ty, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.2 * alpha + 1;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(b.tx, b.ty, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2.4 * alpha + 0.6;
      ctx.stroke();

      ctx.restore();
    }
  }

  // Pass 2: true top-down companion bodies aimed at target + elemental ring + muzzle flash + crisp dark name pill
  for (let i = 0; i < companions.length; i++) {
    const c = companions[i];
    if (!c || !c.def) continue;

    const aim = Number.isFinite(c.aimAngle) ? c.aimAngle : -Math.PI * 0.5;
    const lunge = c.muzzle > 0 ? Math.sin((c.muzzle / 0.22) * Math.PI) * 5.5 : 0;
    const drawX = c.x + Math.cos(aim) * lunge;
    const drawY = c.y + Math.sin(aim) * lunge;
    const auraColor = c.def.color || c.def.typeColor || '#facc15';

    // Top-down tactical team ring under Pokemon
    ctx.save();
    ctx.beginPath();
    ctx.arc(c.x, c.y, spriteSize * 0.44, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = auraColor;
    ctx.stroke();
    ctx.restore();

    if (c.muzzle > 0) {
      const mAlpha = Math.max(0, Math.min(1, c.muzzle / 0.22));
      ctx.save();
      ctx.globalAlpha = mAlpha * 0.72;
      ctx.beginPath();
      ctx.arc(
        drawX + Math.cos(aim) * 8,
        drawY + Math.sin(aim) * 8,
        spriteSize * 0.46 + (1 - mAlpha) * 8,
        0,
        Math.PI * 2
      );
      ctx.fillStyle = auraColor;
      ctx.fill();
      ctx.restore();
    }

    const tdScale = Math.max(0.85, (spriteSize / 36) * 1.18);
    drawTopDownPokemonBody(ctx, c.pokeId, drawX, drawY, aim, c.walkPhase || 0, tSec, tdScale);

    const badgeY = c.y + Math.round(spriteSize * 0.52);
    const label = c.displayName || c.def.name || c.pokeId;
    ctx.font = '800 10px "Inter", system-ui, sans-serif';
    const tw = Math.ceil(ctx.measureText(label).width) + 12;
    const bh = 15;
    drawRoundRect(ctx, c.x - tw * 0.5, badgeY, tw, bh, 7.5);
    fillStroke(ctx, 'rgba(15, 23, 42, 0.92)', 1.7, INK);
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, c.x, badgeY + bh * 0.5 + 0.5);
  }
  ctx.restore();
}

