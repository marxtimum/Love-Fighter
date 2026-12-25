// Project Love Fighter – GBA-Style Battle Catalog, 8-Type Chart, Catch Math & Complete Move Sets
// Pure ES module shared across the Pokémon battle UI, catch flow & party builders.

import {
  POKEMON_CATALOG,
  POKEMON_ORDER,
  ensurePokemonState,
  getEffectivePokemonStats,
  getGbaPokemonSpriteUrl,
} from './pokemonSystem.js';
import { FACTION_META, rollEnemyLoadout } from '../features/enemyArsenal.js';

export { getGbaPokemonSpriteUrl };

export const BATTLE_TYPES = [
  'Elektro',
  'Wasser',
  'Feuer',
  'Pflanze',
  'Geist',
  'Psycho',
  'Kampf',
  'Street',
];

export const TYPE_COLORS = {
  Elektro: '#facc15',
  Wasser: '#38bdf8',
  Feuer: '#f97316',
  Pflanze: '#22c55e',
  Geist: '#9333ea',
  Psycho: '#ec4899',
  Kampf: '#dc2626',
  Street: '#64748b',
  Stahl: '#94a3b8',
};

export const TYPE_CHART = {
  Elektro: { Wasser: 1.5, Pflanze: 0.65, Elektro: 0.65, Street: 0.65 },
  Wasser: { Feuer: 1.5, Wasser: 0.65, Pflanze: 0.65, Elektro: 0.65 },
  Feuer: { Pflanze: 1.5, Feuer: 0.65, Wasser: 0.65 },
  Pflanze: { Wasser: 1.5, Feuer: 0.65, Pflanze: 0.65 },
  Geist: { Psycho: 1.5, Geist: 1.5, Street: 0.65 },
  Psycho: { Kampf: 1.5, Psycho: 0.65, Geist: 0.65 },
  Kampf: { Street: 1.5, Psycho: 0.65, Geist: 0.65 },
  Street: { Geist: 1.5, Elektro: 1.5, Kampf: 0.65 },
};

export function normalizeBattleType(rawType) {
  if (!rawType || typeof rawType !== 'string') return 'Street';
  const primary = rawType.split('/')[0].trim();
  if (BATTLE_TYPES.includes(primary)) return primary;
  const lower = primary.toLowerCase();
  if (lower === 'normal' || lower === 'fee' || lower === 'stahl' || lower === 'unlicht') return 'Street';
  if (lower === 'elektro' || lower === 'electric') return 'Elektro';
  if (lower === 'wasser' || lower === 'water' || lower === 'eis') return 'Wasser';
  if (lower === 'feuer' || lower === 'fire' || lower === 'drache' || lower === 'dragon') return 'Feuer';
  if (lower === 'pflanze' || lower === 'grass' || lower === 'gift' || lower === 'käfer') return 'Pflanze';
  if (lower === 'geist' || lower === 'ghost') return 'Geist';
  if (lower === 'psycho' || lower === 'psychic') return 'Psycho';
  if (lower === 'kampf' || lower === 'fighting' || lower === 'boden' || lower === 'gestein') return 'Kampf';
  return 'Street';
}

export function getTypeEffectiveness(moveType, targetType) {
  const m = normalizeBattleType(moveType);
  const t = normalizeBattleType(targetType);
  const row = TYPE_CHART[m];
  if (!row || row[t] === undefined) return 1.0;
  return row[t];
}

export const ALL_ANIM_KEYS = [
  'pole_spear',
  'hyperfocus',
  'roundhouse_kick',
  'frisbee_throw',
  'dumbbell_hurl',
  'headlock',
  'intimidate',
  'freekick',
  'electric',
  'water',
  'fire',
  'grass',
  'shadow_psy',
  'sleep_song',
  'brawl_slap',
  'coin_rain',
  'heal_buff',
  'gun_precision',
  'pokeball_bounce',
  'weapon_shot',
  'weapon_flame',
  'weapon_taser',
  'weapon_railgun',
  'weapon_rpg',
  'weapon_katana',
  'weapon_melee',
];

export const STATUS_META = {
  sleep: {
    id: 'sleep',
    label: 'Schlaf',
    shortTag: 'SLF',
    color: '#a855f7',
    bg: '#f3e8ff',
    catchMult: 1.45,
    defaultTurns: 2,
    desc: 'Schläft tief und setzt 1–2 Züge aus.',
  },
  par: {
    id: 'par',
    label: 'Gelähmt',
    shortTag: 'PAR',
    color: '#eab308',
    bg: '#fef9c3',
    catchMult: 1.25,
    defaultTurns: 3,
    desc: 'Eingeschränkt – setzt mit 30 % Chance aus.',
  },
  confuse: {
    id: 'confuse',
    label: 'Verwirrt',
    shortTag: 'VRW',
    color: '#ec4899',
    bg: '#fce7f3',
    catchMult: 1.25,
    defaultTurns: 3,
    desc: 'Sieht doppelt – trifft sich manchmal selbst.',
  },
  fear: {
    id: 'fear',
    label: 'Eingeschüchtert',
    shortTag: 'RES',
    color: '#64748b',
    bg: '#e2e8f0',
    catchMult: 1.25,
    defaultTurns: 2,
    desc: 'Hat ordentlich Respekt – leichtere Beute beim Fangen.',
  },
  burn: {
    id: 'burn',
    label: 'Brand',
    shortTag: 'BRN',
    color: '#f97316',
    bg: '#ffedd5',
    catchMult: 1.15,
    defaultTurns: 3,
    desc: 'Verliert jede Runde KP durch Flammen.',
  },
};

// ---------- Immediate Pokéball Consumption & True GBA Catch Math (ZERO berries) ----------

export function consumePokeballImmediate(player, ballKey, onHudSync = null) {
  ensurePokemonState(player);
  if (ballKey !== 'pokeball' && ballKey !== 'superball') {
    return { ok: false, remaining: 0 };
  }
  const current = Math.max(0, Math.floor(Number(player?.pokeballs?.[ballKey]) || 0));
  if (current <= 0) {
    return { ok: false, remaining: 0 };
  }
  player.pokeballs[ballKey] = Math.max(0, current - 1);
  if (typeof onHudSync === 'function') {
    onHudSync(player);
  }
  return { ok: true, remaining: player.pokeballs[ballKey] };
}

export function computeGbaCatchChance({
  pokeId,
  hp,
  maxHp,
  ballKey = 'pokeball',
  status = null,
} = {}) {
  const def = POKEMON_CATALOG[pokeId];
  const diff = Number.isFinite(def?.catchDifficulty) ? def.catchDifficulty : 0.45;
  const safeMax = Math.max(1, Number(maxHp) || def?.hp || 100);
  const rawHp = Number.isFinite(Number(hp)) ? Number(hp) : safeMax;
  const safeHp = Math.max(1, Math.min(safeMax, rawHp));

  // True GBA HP-weakening curve: 0.333 at 100% HP → ~0.933 at 10% HP → ~0.993 at 1% HP
  const hpFactor = (3 * safeMax - 2 * safeHp) / (3 * safeMax);

  // Calibrated so at 100% HP with Pokéball & no status:
  // common/uncommon ≈ 18–26%, rare (gengar/abra/dratini/relaxo) ≈ 10–15%
  const baseRate = Math.max(0.28, 0.90 - diff * 0.70);
  const ballMult = ballKey === 'superball' ? 1.75 : 1.0;
  const statusMult = status === 'sleep'
    ? 1.45
    : (status === 'par' || status === 'confuse' || status === 'fear')
      ? 1.25
      : status === 'burn'
        ? 1.15
        : 1.0;

  const chance = baseRate * hpFactor * ballMult * statusMult;
  return Math.max(0.08, Math.min(0.96, chance));
}

// ---------- Player Move Sets (EXACT names for Anni & Tobi) ----------

export const PLAYER_MOVES = {
  mausi: [
    {
      name: 'Pole-Speerstoß',
      type: 'Kampf',
      power: 35,
      accuracy: 0.95,
      pp: 12,
      anim: 'pole_spear',
      critBonus: 0.25,
      desc: 'Akrobatischer Schwung-Stoß mit hoher Volltreffer-Quote.',
    },
    {
      name: 'Hyperfokus',
      type: 'Psycho',
      power: 0,
      accuracy: 1.0,
      pp: 10,
      anim: 'hyperfocus',
      selfBuff: { atkStage: 2, accBoost: true, nextMercy1Hp: true },
      desc: '+50 % Angriff, 100 % Treffer & nächster Angriff lässt mind. 1 KP zum Fangen!',
    },
    {
      name: 'Roundhouse Kick',
      type: 'Kampf',
      power: 44,
      accuracy: 0.9,
      pp: 10,
      anim: 'roundhouse_kick',
      statusEffect: 'par',
      statusChance: 0.32,
      desc: 'Wuchtiger Drehkick mit Betäubungs-Chance.',
    },
    {
      name: 'Frisbee-Wurf',
      type: 'Street',
      power: 27,
      accuracy: 1.0,
      pp: 15,
      anim: 'frisbee_throw',
      targetDebuff: { defStage: -1 },
      desc: 'Kurvenwurf – trifft immer & senkt gegnerische Abwehr.',
    },
  ],
  prollo: [
    {
      name: 'Hantel-Schleuder',
      type: 'Kampf',
      power: 43,
      accuracy: 0.9,
      pp: 10,
      anim: 'dumbbell_hurl',
      targetDebuff: { defStage: -1, chance: 0.4 },
      desc: 'Schleudert eine 20-kg-Hantel im hohen Bogen aufs Ziel.',
    },
    {
      name: 'Schwitzkasten',
      type: 'Kampf',
      power: 29,
      accuracy: 0.96,
      pp: 14,
      anim: 'headlock',
      mercy1Hp: true,
      targetDebuff: { defStage: -1 },
      desc: 'Kontrollierter Griff: Lässt wilde Pokémon sicher bei mind. 1 KP zum Fangen!',
    },
    {
      name: 'Einschüchtern',
      type: 'Street',
      power: 0,
      accuracy: 1.0,
      pp: 12,
      anim: 'intimidate',
      targetDebuff: { atkStage: -2 },
      statusEffect: 'par',
      statusChance: 0.55,
      desc: 'Senkt Gegner-Angriff stark & lähmt oft vor Respekt (bessere Fangchance!).',
    },
    {
      name: 'Freistoß',
      type: 'Street',
      power: 46,
      accuracy: 0.92,
      pp: 10,
      anim: 'freekick',
      critBonus: 0.22,
      desc: 'Zirkelt einen feurigen Effet-Schuss direkt in den Winkel!',
    },
  ],
};

// ---------- Complete 4-Move Sets for ALL 21 Gen-1 & Kult Pokémon ----------

export const POKEMON_MOVES = {
  bisasam: [
    {
      name: 'Rankenhieb',
      type: 'Pflanze',
      power: 32,
      accuracy: 0.98,
      pp: 15,
      anim: 'grass',
      desc: 'Peitscht mit flexiblen Ranken nach dem Gegner.',
    },
    {
      name: 'Schlafpuder',
      type: 'Pflanze',
      power: 0,
      accuracy: 0.85,
      pp: 10,
      anim: 'sleep_song',
      statusEffect: 'sleep',
      statusChance: 0.95,
      desc: 'Feine Blütenwolke, die den Gegner tief einschlafen lässt.',
    },
    {
      name: 'Egelsamen',
      type: 'Pflanze',
      power: 24,
      accuracy: 0.95,
      pp: 12,
      anim: 'grass',
      healRatio: 0.45,
      desc: 'Entzieht KP und heilt Bisasam direkt.',
    },
    {
      name: 'Rasierblatt',
      type: 'Pflanze',
      power: 42,
      accuracy: 0.92,
      pp: 10,
      anim: 'frisbee_throw',
      critBonus: 0.25,
      desc: 'Scharfe Blätter im Bogen mit hoher Volltreffer-Quote.',
    },
  ],
  glumanda: [
    {
      name: 'Glut',
      type: 'Feuer',
      power: 34,
      accuracy: 0.98,
      pp: 15,
      anim: 'fire',
      statusEffect: 'burn',
      statusChance: 0.3,
      desc: 'Kleine Flammensalve mit Brand-Chance.',
    },
    {
      name: 'Kratzer',
      type: 'Street',
      power: 28,
      accuracy: 1.0,
      pp: 18,
      anim: 'brawl_slap',
      mercy1Hp: true,
      desc: 'Schneller Krallenhieb – ideal zum vorsichtigen Schwächen.',
    },
    {
      name: 'Flammenwurf',
      type: 'Feuer',
      power: 48,
      accuracy: 0.9,
      pp: 8,
      anim: 'fire',
      statusEffect: 'burn',
      statusChance: 0.22,
      desc: 'Heißer Feuerstrahl mit starker Durchschlagskraft.',
    },
    {
      name: 'Grimasse',
      type: 'Street',
      power: 0,
      accuracy: 1.0,
      pp: 12,
      anim: 'intimidate',
      targetDebuff: { defStage: -1, atkStage: -1 },
      statusEffect: 'fear',
      statusChance: 0.4,
      desc: 'Faucht bedrohlich und senkt Angriff sowie Abwehr.',
    },
  ],
  schiggy: [
    {
      name: 'Aquaknarre',
      type: 'Wasser',
      power: 34,
      accuracy: 0.98,
      pp: 15,
      anim: 'water',
      desc: 'Druckvoller Wasserstrahl mitten aufs Ziel.',
    },
    {
      name: 'Panzerschutz',
      type: 'Wasser',
      power: 0,
      accuracy: 1.0,
      pp: 12,
      anim: 'heal_buff',
      selfBuff: { defStage: 2, shield: true },
      desc: 'Zieht sich in den Panzer zurück und baut einen Schutzschild auf.',
    },
    {
      name: 'Turbodreher',
      type: 'Kampf',
      power: 30,
      accuracy: 0.95,
      pp: 12,
      anim: 'roundhouse_kick',
      targetDebuff: { defStage: -1, chance: 0.5 },
      desc: 'Dreht sich im Panzer auf den Gegner und lockert die Abwehr.',
    },
    {
      name: 'Hydropumpe',
      type: 'Wasser',
      power: 52,
      accuracy: 0.84,
      pp: 6,
      anim: 'water',
      desc: 'Gigantische Wasserfontäne mit enormem Schaden.',
    },
  ],
  pikachu: [
    {
      name: 'Donnerschock',
      type: 'Elektro',
      power: 30,
      accuracy: 1.0,
      pp: 16,
      anim: 'electric',
      statusEffect: 'par',
      statusChance: 0.18,
      desc: 'Flinker Elektro-Funke, der immer trifft.',
    },
    {
      name: 'Donnerwelle',
      type: 'Elektro',
      power: 0,
      accuracy: 0.92,
      pp: 12,
      anim: 'electric',
      statusEffect: 'par',
      statusChance: 0.95,
      desc: 'Lähmt das Ziel zuverlässig für bessere Fangchancen.',
    },
    {
      name: 'Donnerblitz',
      type: 'Elektro',
      power: 48,
      accuracy: 0.92,
      pp: 8,
      anim: 'electric',
      statusEffect: 'par',
      statusChance: 0.25,
      desc: 'Mächtiger Blitzschlag aus vollem Lauf.',
    },
    {
      name: 'Ruckzuckhieb',
      type: 'Street',
      power: 28,
      accuracy: 1.0,
      pp: 14,
      anim: 'freekick',
      priority: 1,
      desc: 'Blitzschneller Vorstoß mit Erstschlag-Garantie.',
    },
  ],
  pummeluff: [
    {
      name: 'Gesang',
      type: 'Psycho',
      power: 0,
      accuracy: 0.82,
      pp: 10,
      anim: 'sleep_song',
      statusEffect: 'sleep',
      statusChance: 0.95,
      desc: 'Beruhigendes Lied – wiegt den Gegner sanft in den Schlaf.',
    },
    {
      name: 'Pfund',
      type: 'Street',
      power: 28,
      accuracy: 1.0,
      pp: 16,
      anim: 'brawl_slap',
      mercy1Hp: true,
      desc: 'Freundlicher Klaps, der wilde Gegner auf mind. 1 KP lässt.',
    },
    {
      name: 'Säuselstimme',
      type: 'Psycho',
      power: 36,
      accuracy: 0.96,
      pp: 12,
      anim: 'sleep_song',
      statusEffect: 'confuse',
      statusChance: 0.35,
      desc: 'Ohrwurm-Welle mit Verwirrungs-Chance.',
    },
    {
      name: 'Erholungsschub',
      type: 'Street',
      power: 0,
      accuracy: 1.0,
      pp: 8,
      anim: 'heal_buff',
      healRatio: 0.45,
      selfBuff: { defStage: 1 },
      desc: 'Atmet tief durch, heilt KP und stärkt die Abwehr.',
    },
  ],
  mauzi: [
    {
      name: 'Zahltag!',
      type: 'Street',
      power: 34,
      accuracy: 0.98,
      pp: 12,
      anim: 'coin_rain',
      cashBonus: 35,
      desc: 'Lässt Münzen regnen – bringt Extra-Euro nach dem Kampf!',
    },
    {
      name: 'Kratzfurie',
      type: 'Street',
      power: 40,
      accuracy: 0.9,
      pp: 12,
      anim: 'brawl_slap',
      critBonus: 0.2,
      desc: 'Flotte Schlagserie mit scharfen Krallen.',
    },
    {
      name: 'Charme-Blick',
      type: 'Street',
      power: 0,
      accuracy: 1.0,
      pp: 12,
      anim: 'intimidate',
      targetDebuff: { atkStage: -2 },
      desc: 'Unschuldiger Katzenblick senkt den gegnerischen Angriff stark.',
    },
    {
      name: 'Finte',
      type: 'Geist',
      power: 32,
      accuracy: 1.0,
      pp: 14,
      anim: 'frisbee_throw',
      desc: 'Hinterhältiger Winkelzug, der niemals verfehlt.',
    },
  ],
  enton: [
    {
      name: 'Konfusion',
      type: 'Psycho',
      power: 34,
      accuracy: 0.96,
      pp: 14,
      anim: 'shadow_psy',
      statusEffect: 'confuse',
      statusChance: 0.38,
      desc: 'Psycho-Schub aus purer Migräne – verwirrt häufig.',
    },
    {
      name: 'Aquawelle',
      type: 'Wasser',
      power: 40,
      accuracy: 0.92,
      pp: 10,
      anim: 'water',
      statusEffect: 'confuse',
      statusChance: 0.25,
      desc: 'Schwingende Wasserwelle mit Verwirrungs-Chance.',
    },
    {
      name: 'Kopfzerbrechen',
      type: 'Psycho',
      power: 0,
      accuracy: 1.0,
      pp: 10,
      anim: 'heal_buff',
      selfBuff: { atkStage: 2, defStage: 1 },
      desc: 'Enton hält sich den Kopf – steigert Psycho-Kraft massiv.',
    },
    {
      name: 'Watschel-Klatscher',
      type: 'Street',
      power: 30,
      accuracy: 0.98,
      pp: 15,
      anim: 'brawl_slap',
      mercy1Hp: true,
      desc: 'Tolpatschiger Treffer, der mind. 1 KP übrig lässt.',
    },
  ],
  fukano: [
    {
      name: 'Flammensprint',
      type: 'Feuer',
      power: 42,
      accuracy: 1.0,
      pp: 10,
      anim: 'fire',
      priority: 1,
      desc: 'Blitzschneller Feuerspurt, der niemals verfehlt.',
    },
    {
      name: 'Flammenrad',
      type: 'Feuer',
      power: 38,
      accuracy: 0.95,
      pp: 12,
      anim: 'fire',
      statusEffect: 'burn',
      statusChance: 0.32,
      desc: 'Rollt lodernd ins Ziel und hinterlässt oft Brand.',
    },
    {
      name: 'Beller',
      type: 'Street',
      power: 0,
      accuracy: 1.0,
      pp: 12,
      anim: 'intimidate',
      targetDebuff: { atkStage: -2 },
      statusEffect: 'fear',
      statusChance: 0.5,
      desc: 'Wachsamer Ruf, der Gegner einschüchtert.',
    },
    {
      name: 'Biss',
      type: 'Street',
      power: 34,
      accuracy: 0.96,
      pp: 14,
      anim: 'headlock',
      targetDebuff: { defStage: -1, chance: 0.35 },
      desc: 'Fester Griff mit Chance auf Abwehr-Senkung.',
    },
  ],
  abra: [
    {
      name: 'Teleport',
      type: 'Psycho',
      power: 0,
      accuracy: 1.0,
      pp: 12,
      anim: 'heal_buff',
      selfBuff: { defStage: 2, shield: true },
      desc: 'Verschwindet blitzartig und kontert mit einem Schutzschild.',
    },
    {
      name: 'Psybeam',
      type: 'Psycho',
      power: 40,
      accuracy: 0.96,
      pp: 12,
      anim: 'shadow_psy',
      statusEffect: 'confuse',
      statusChance: 0.32,
      desc: 'Bunter Gedankenstrahl mit Verwirrungs-Chance.',
    },
    {
      name: 'Psychokinese',
      type: 'Psycho',
      power: 50,
      accuracy: 0.9,
      pp: 8,
      anim: 'shadow_psy',
      targetDebuff: { defStage: -1, chance: 0.35 },
      desc: 'Gebündelte Telekinese mit heftiger Wucht.',
    },
    {
      name: 'Gedankenruhe',
      type: 'Psycho',
      power: 0,
      accuracy: 1.0,
      pp: 10,
      anim: 'sleep_song',
      statusEffect: 'sleep',
      statusChance: 0.8,
      desc: 'Beruhigt den Gegner telepathisch in den Tiefschlaf.',
    },
  ],
  machollo: [
    {
      name: 'Karateschlag',
      type: 'Kampf',
      power: 40,
      accuracy: 0.96,
      pp: 12,
      anim: 'brawl_slap',
      critBonus: 0.25,
      targetDebuff: { defStage: -1, chance: 0.35 },
      desc: 'Präziser Handkantenschlag, der Abwehr bricht.',
    },
    {
      name: 'Fußkick',
      type: 'Kampf',
      power: 36,
      accuracy: 0.95,
      pp: 14,
      anim: 'roundhouse_kick',
      statusEffect: 'par',
      statusChance: 0.22,
      desc: 'Flacher Feger gegen die Standfestigkeit.',
    },
    {
      name: 'Überwurf',
      type: 'Kampf',
      power: 30,
      accuracy: 0.96,
      pp: 14,
      anim: 'headlock',
      mercy1Hp: true,
      desc: 'Kontrollierter Wurf – lässt wilde Gegner bei mind. 1 KP.',
    },
    {
      name: 'Pumpen',
      type: 'Kampf',
      power: 0,
      accuracy: 1.0,
      pp: 10,
      anim: 'heal_buff',
      selfBuff: { atkStage: 2, defStage: 1 },
      desc: 'Spannt alle Muskeln an für +50 % Angriff und mehr Schutz.',
    },
  ],
  gengar: [
    {
      name: 'Hypnose',
      type: 'Psycho',
      power: 0,
      accuracy: 0.82,
      pp: 10,
      anim: 'sleep_song',
      statusEffect: 'sleep',
      statusChance: 0.95,
      desc: 'Starrende Augen schicken das Ziel tief ins Traumland.',
    },
    {
      name: 'Spukball',
      type: 'Geist',
      power: 50,
      accuracy: 0.92,
      pp: 8,
      anim: 'shadow_psy',
      targetDebuff: { defStage: -1, chance: 0.3 },
      desc: 'Finstere Energiekugel mit enormem Durchschlag.',
    },
    {
      name: 'Schattenstoß',
      type: 'Geist',
      power: 34,
      accuracy: 1.0,
      pp: 14,
      anim: 'shadow_psy',
      priority: 1,
      statusEffect: 'confuse',
      statusChance: 0.25,
      desc: 'Schlägt lautlos aus dem Schatten zu – trifft immer.',
    },
    {
      name: 'Gruselblick',
      type: 'Geist',
      power: 0,
      accuracy: 1.0,
      pp: 12,
      anim: 'intimidate',
      targetDebuff: { atkStage: -1, defStage: -1 },
      statusEffect: 'fear',
      statusChance: 0.55,
      desc: 'Gengars Grinsen jagt dem Gegner kalten Respekt ein.',
    },
  ],
  evoli: [
    {
      name: 'Tackle',
      type: 'Street',
      power: 28,
      accuracy: 1.0,
      pp: 16,
      anim: 'brawl_slap',
      mercy1Hp: true,
      desc: 'Flinker Anrempler – ideal zum vorsichtigen Fangen.',
    },
    {
      name: 'Sternschauer',
      type: 'Psycho',
      power: 38,
      accuracy: 1.0,
      pp: 12,
      anim: 'coin_rain',
      desc: 'Funkelnde Sternenwelle, die niemals verfehlt.',
    },
    {
      name: 'Moral-Boost',
      type: 'Street',
      power: 0,
      accuracy: 1.0,
      pp: 10,
      anim: 'heal_buff',
      selfBuff: { atkStage: 2, accBoost: true },
      healRatio: 0.2,
      desc: 'Steigert Angriff, Treffsicherheit und erfrischt leicht.',
    },
    {
      name: 'Ruckzuckhieb',
      type: 'Street',
      power: 32,
      accuracy: 1.0,
      pp: 14,
      anim: 'freekick',
      priority: 1,
      desc: 'Blitzschneller Satz nach vorn.',
    },
  ],
  relaxo: [
    {
      name: 'Gähner',
      type: 'Street',
      power: 0,
      accuracy: 0.9,
      pp: 10,
      anim: 'sleep_song',
      statusEffect: 'sleep',
      statusChance: 0.9,
      desc: 'Ansteckendes Gähnen schickt Gegner direkt ins Bett.',
    },
    {
      name: 'Erholung',
      type: 'Psycho',
      power: 0,
      accuracy: 1.0,
      pp: 6,
      anim: 'heal_buff',
      healRatio: 0.65,
      selfBuff: { defStage: 1 },
      desc: 'Power-Nap! Heilt massig KP und stärkt die Abwehr.',
    },
    {
      name: 'Bodyslam',
      type: 'Street',
      power: 46,
      accuracy: 0.9,
      pp: 10,
      anim: 'headlock',
      statusEffect: 'par',
      statusChance: 0.35,
      desc: 'Volle Wucht aus der Seitenlage mit Lähmungs-Chance.',
    },
    {
      name: 'Bodyguard-Block',
      type: 'Kampf',
      power: 32,
      accuracy: 0.96,
      pp: 12,
      anim: 'heal_buff',
      selfBuff: { shield: true, defStage: 1 },
      desc: 'Schiebt sich schützend vor das Team und teilt wuchtig aus.',
    },
  ],
  dratini: [
    {
      name: 'Drachenwut',
      type: 'Feuer',
      power: 48,
      accuracy: 0.95,
      pp: 10,
      anim: 'fire',
      desc: 'Durchbohrende Energiewelle aus uralter Drachenkraft.',
    },
    {
      name: 'Nassschweif',
      type: 'Wasser',
      power: 42,
      accuracy: 0.92,
      pp: 10,
      anim: 'water',
      targetDebuff: { defStage: -1, chance: 0.35 },
      desc: 'Peitschender Schweifhieb mit Wasserwucht.',
    },
    {
      name: 'Wickel',
      type: 'Street',
      power: 28,
      accuracy: 0.96,
      pp: 14,
      anim: 'headlock',
      mercy1Hp: true,
      desc: 'Umschlingt das Ziel sanft – lässt mind. 1 KP übrig.',
    },
    {
      name: 'Donnerwelle',
      type: 'Elektro',
      power: 0,
      accuracy: 0.92,
      pp: 12,
      anim: 'electric',
      statusEffect: 'par',
      statusChance: 0.92,
      desc: 'Statischer Puls lähmt den Gegner zuverlässig.',
    },
  ],
  vulpix: [
    {
      id: 'vulpix_glut',
      name: 'Glut',
      type: 'Feuer',
      power: 34,
      accuracy: 0.98,
      pp: 15,
      maxPp: 15,
      anim: 'fire',
      statusEffect: 'burn',
      statusChance: 0.3,
      desc: 'Flinke Flammensalve mit Brand-Chance.',
    },
    {
      id: 'vulpix_irrlicht',
      name: 'Irrlicht',
      type: 'Feuer',
      power: 0,
      accuracy: 0.88,
      pp: 12,
      maxPp: 12,
      anim: 'fire',
      statusEffect: 'burn',
      statusChance: 0.9,
      desc: 'Tanzt als blaues Flämmchen ums Ziel und entzündet es.',
    },
    {
      id: 'vulpix_ruckzuckhieb',
      name: 'Ruckzuckhieb',
      type: 'Street',
      power: 30,
      accuracy: 1.0,
      pp: 14,
      maxPp: 14,
      anim: 'freekick',
      priority: 1,
      desc: 'Geschmeidiger Fuchssprung mit Erstschlag-Garantie.',
    },
    {
      id: 'vulpix_konfustrahl',
      name: 'Konfustrahl',
      type: 'Geist',
      power: 36,
      accuracy: 0.96,
      pp: 12,
      maxPp: 12,
      anim: 'shadow_psy',
      statusEffect: 'confuse',
      statusChance: 0.55,
      desc: 'Flimmerndes Füchschenlicht verwirrt den Gegner charmant.',
    },
  ],
  flegmon: [
    {
      id: 'flegmon_gaehner',
      name: 'Gähner',
      type: 'Street',
      power: 0,
      accuracy: 0.92,
      pp: 12,
      maxPp: 12,
      anim: 'sleep_song',
      statusEffect: 'sleep',
      statusChance: 0.92,
      desc: 'So langsam gegähnt, dass sogar der Gegner sofort einnickt.',
    },
    {
      id: 'flegmon_aquaknarre',
      name: 'Aquaknarre',
      type: 'Wasser',
      power: 34,
      accuracy: 0.96,
      pp: 15,
      maxPp: 15,
      anim: 'water',
      desc: 'Gemütlicher Wasserstrahl direkt vom Isar-Ufer.',
    },
    {
      id: 'flegmon_tagedieb',
      name: 'Tagedieb',
      type: 'Psycho',
      power: 0,
      accuracy: 1.0,
      pp: 8,
      maxPp: 8,
      anim: 'heal_buff',
      healRatio: 0.55,
      selfBuff: { defStage: 1 },
      desc: 'Faulenzt einfach weg und heilt sich dabei erstaunlich gut.',
    },
    {
      id: 'flegmon_konfusion',
      name: 'Konfusion',
      type: 'Psycho',
      power: 36,
      accuracy: 0.95,
      pp: 12,
      maxPp: 12,
      anim: 'shadow_psy',
      statusEffect: 'confuse',
      statusChance: 0.4,
      desc: 'Ein Gedanke von letztem Mittwoch – trifft erstaunlich hart.',
    },
  ],
  tragosso: [
    {
      id: 'tragosso_knochenkeule',
      name: 'Knochenkeule',
      type: 'Kampf',
      power: 42,
      accuracy: 0.9,
      pp: 12,
      maxPp: 12,
      anim: 'dumbbell_hurl',
      targetDebuff: { defStage: -1, chance: 0.45 },
      desc: 'Wuchtiger Schwung mit dem Glücksknochen.',
    },
    {
      id: 'tragosso_knochmerang',
      name: 'Knochmerang',
      type: 'Kampf',
      power: 48,
      accuracy: 0.88,
      pp: 8,
      maxPp: 8,
      anim: 'frisbee_throw',
      critBonus: 0.25,
      desc: 'Wirft den Knochen im Bogen hin und direkt wieder zurück.',
    },
    {
      id: 'tragosso_schaedelwumme',
      name: 'Schädelwumme',
      type: 'Street',
      power: 32,
      accuracy: 0.96,
      pp: 14,
      maxPp: 14,
      anim: 'headlock',
      selfBuff: { defStage: 1 },
      mercy1Hp: true,
      desc: 'Helm voran – stärkt die Abwehr und lässt mind. 1 KP.',
    },
    {
      id: 'tragosso_silberblick',
      name: 'Silberblick',
      type: 'Street',
      power: 0,
      accuracy: 1.0,
      pp: 12,
      maxPp: 12,
      anim: 'intimidate',
      targetDebuff: { defStage: -2 },
      statusEffect: 'fear',
      statusChance: 0.45,
      desc: 'Ernster Blick aus dem Knochenhelm senkt die Abwehr deutlich.',
    },
  ],
  lapras: [
    {
      id: 'lapras_surfer',
      name: 'Surfer',
      type: 'Wasser',
      power: 48,
      accuracy: 0.95,
      pp: 10,
      maxPp: 10,
      anim: 'water',
      desc: 'Reitet eine mächtige Welle direkt aufs Ziel.',
    },
    {
      id: 'lapras_eisstrahl',
      name: 'Eisstrahl',
      type: 'Wasser',
      power: 50,
      accuracy: 0.92,
      pp: 8,
      maxPp: 8,
      anim: 'water',
      statusEffect: 'par',
      statusChance: 0.35,
      desc: 'Klirrend kalter Strahl, der Gegner oft erstarren lässt.',
    },
    {
      id: 'lapras_abgesang',
      name: 'Abgesang',
      type: 'Psycho',
      power: 0,
      accuracy: 0.88,
      pp: 10,
      maxPp: 10,
      anim: 'sleep_song',
      statusEffect: 'sleep',
      statusChance: 0.85,
      selfBuff: { shield: true },
      desc: 'Sanfter Meeresgesang schützt Lapras und schläfert ein.',
    },
    {
      id: 'lapras_bodyslam',
      name: 'Bodyslam',
      type: 'Street',
      power: 42,
      accuracy: 0.92,
      pp: 12,
      maxPp: 12,
      anim: 'headlock',
      statusEffect: 'par',
      statusChance: 0.28,
      desc: 'Gutmütiger, aber erstaunlich schwerer Platscher.',
    },
  ],
  mew: [
    {
      id: 'mew_psychokinese',
      name: 'Psychokinese',
      type: 'Psycho',
      power: 52,
      accuracy: 0.94,
      pp: 10,
      maxPp: 10,
      anim: 'shadow_psy',
      targetDebuff: { defStage: -1, chance: 0.4 },
      desc: 'Kosmische Telekinese aus purer Verspieltheit.',
    },
    {
      id: 'mew_teleport',
      name: 'Teleport',
      type: 'Psycho',
      power: 0,
      accuracy: 1.0,
      pp: 12,
      maxPp: 12,
      anim: 'heal_buff',
      selfBuff: { shield: true, atkStage: 1, defStage: 1 },
      desc: 'Zwinkert sich kurz weg und erscheint mit Schutzschild neu.',
    },
    {
      id: 'mew_metronom',
      name: 'Metronom',
      type: 'Feuer',
      power: 46,
      accuracy: 0.95,
      pp: 10,
      maxPp: 10,
      anim: 'coin_rain',
      statusEffect: 'confuse',
      statusChance: 0.42,
      critBonus: 0.25,
      desc: 'Wackelt mit dem Finger – und entfesselt wildes Glitzer-Chaos.',
    },
    {
      id: 'mew_sternschauer',
      name: 'Sternschauer',
      type: 'Elektro',
      power: 40,
      accuracy: 1.0,
      pp: 12,
      maxPp: 12,
      anim: 'electric',
      priority: 1,
      desc: 'Schnelle Sternenwelle, die niemals verfehlt.',
    },
  ],
  die_maus: [
    {
      id: 'maus_augen_klimpern',
      name: 'Augen-Klimpern',
      type: 'Psycho',
      power: 0,
      accuracy: 1.0,
      pp: 12,
      maxPp: 12,
      anim: 'sleep_song',
      statusEffect: 'confuse',
      statusChance: 0.85,
      targetDebuff: { atkStage: -1 },
      desc: 'Zweimal neugierig klimpern – schon weiß der Gegner nicht mehr weiter.',
    },
    {
      id: 'maus_lach_sachgeschichte',
      name: 'Lach- & Sachgeschichte',
      type: 'Street',
      power: 38,
      accuracy: 0.98,
      pp: 12,
      maxPp: 12,
      anim: 'coin_rain',
      selfBuff: { accBoost: true },
      desc: 'Erklärt erst, wie der Kampf funktioniert, und trifft dann punktgenau.',
    },
    {
      id: 'maus_elefanten_ruf',
      name: 'Elefanten-Ruf',
      type: 'Kampf',
      power: 44,
      accuracy: 0.92,
      pp: 10,
      maxPp: 10,
      anim: 'intimidate',
      statusEffect: 'fear',
      statusChance: 0.45,
      targetDebuff: { defStage: -1 },
      desc: 'Der kleine blaue Freund trompetet kräftig durch den Raum.',
    },
    {
      id: 'maus_klappe_klick',
      name: 'Klappe & Klick',
      type: 'Elektro',
      power: 34,
      accuracy: 1.0,
      pp: 14,
      maxPp: 14,
      anim: 'frisbee_throw',
      priority: 1,
      mercy1Hp: true,
      desc: 'Cleverer Erfinder-Trick mit Erstschlag – lässt mind. 1 KP übrig.',
    },
  ],
  saskia: [
    {
      id: 'saskia_kord_knuddler',
      name: 'Kord-Knuddler',
      type: 'Street',
      power: 34,
      accuracy: 1.0,
      pp: 14,
      maxPp: 14,
      anim: 'headlock',
      healRatio: 0.25,
      mercy1Hp: true,
      desc: 'Flauschige Umarmung in hellblauer Rippenkord-Latzhose – heilt leicht.',
    },
    {
      id: 'saskia_knopf_blinken',
      name: 'Knopf-Blinken',
      type: 'Psycho',
      power: 0,
      accuracy: 1.0,
      pp: 12,
      maxPp: 12,
      anim: 'heal_buff',
      selfBuff: { atkStage: 2, shield: true },
      desc: 'Die zwei weißen Latzhosen-Knöpfe funkeln für volle Team-Moral.',
    },
    {
      id: 'saskia_affen_flanke',
      name: 'Affen-Flanke',
      type: 'Kampf',
      power: 42,
      accuracy: 0.94,
      pp: 12,
      maxPp: 12,
      anim: 'roundhouse_kick',
      critBonus: 0.28,
      desc: 'Süßes Kuschel-Chaos: purzelt seitlich mit viel Schwung ins Ziel.',
    },
    {
      id: 'saskia_holzperlen_wirbel',
      name: 'Holzperlen-Wirbel',
      type: 'Street',
      power: 38,
      accuracy: 0.96,
      pp: 12,
      maxPp: 12,
      anim: 'coin_rain',
      statusEffect: 'confuse',
      statusChance: 0.48,
      desc: 'Schwingt die Kordelkette mit zwei Holzperlen – schwindelig garantiert.',
    },
  ],
};

// ---------- Complete 4-Move Sets for ALL 20 Gang Members ----------

export const GANG_MOVES = {
  kneipenschlaeger: [
    {
      name: 'Kneipen-Schwinger',
      type: 'Kampf',
      power: 42,
      accuracy: 0.88,
      pp: 12,
      anim: 'brawl_slap',
      statusEffect: 'confuse',
      statusChance: 0.25,
      desc: 'Satter Haken direkt von der Theke.',
    },
    {
      name: 'Bierkrug-Schubser',
      type: 'Street',
      power: 34,
      accuracy: 0.96,
      pp: 14,
      anim: 'frisbee_throw',
      targetDebuff: { defStage: -1, chance: 0.4 },
      desc: 'Schiebt einen leeren Maßkrug über den Tresen.',
    },
    {
      name: 'Schwitzkasten-Griff',
      type: 'Kampf',
      power: 28,
      accuracy: 0.96,
      pp: 14,
      anim: 'headlock',
      mercy1Hp: true,
      desc: 'Hält den Gegner sicher bei mind. 1 KP fest.',
    },
    {
      name: 'Stammtisch-Ansage',
      type: 'Street',
      power: 0,
      accuracy: 1.0,
      pp: 10,
      anim: 'intimidate',
      selfBuff: { atkStage: 1 },
      targetDebuff: { atkStage: -1 },
      desc: 'Lauter Spruch am Tresen: stärkt sich, schwächt das Ziel.',
    },
  ],
  tuersteher: [
    {
      name: '„Du kommst hier nicht rein!“',
      type: 'Street',
      power: 0,
      accuracy: 1.0,
      pp: 12,
      anim: 'intimidate',
      targetDebuff: { atkStage: -2 },
      statusEffect: 'fear',
      statusChance: 0.6,
      desc: 'Absolutes Hausverbot – senkt Gegner-Angriff stark.',
    },
    {
      name: 'Klappstuhl-Wucht',
      type: 'Kampf',
      power: 46,
      accuracy: 0.9,
      pp: 10,
      anim: 'dumbbell_hurl',
      statusEffect: 'par',
      statusChance: 0.25,
      desc: 'Schwerer Treffer mit breitem Stand.',
    },
    {
      name: 'Türsteher-Block',
      type: 'Kampf',
      power: 0,
      accuracy: 1.0,
      pp: 10,
      anim: 'heal_buff',
      selfBuff: { defStage: 2, shield: true },
      desc: 'Verschränkt die Arme und fängt den nächsten Schlag ab.',
    },
    {
      name: 'Rauswurf',
      type: 'Kampf',
      power: 36,
      accuracy: 0.95,
      pp: 12,
      anim: 'headlock',
      targetDebuff: { defStage: -1 },
      desc: 'Befördert das Ziel unsanft vor die Tür.',
    },
  ],
  fluchtfahrer: [
    {
      name: 'Reifenquietsch-Drift',
      type: 'Street',
      power: 38,
      accuracy: 0.95,
      pp: 12,
      anim: 'freekick',
      targetDebuff: { defStage: -1, chance: 0.45 },
      desc: 'Qualmender Kurvenstoß direkt aufs Ziel.',
    },
    {
      name: 'Schraubenschlüssel-Wurf',
      type: 'Street',
      power: 34,
      accuracy: 0.96,
      pp: 14,
      anim: 'frisbee_throw',
      critBonus: 0.2,
      desc: 'Präziser Wurf aus dem Werkzeugkoffer.',
    },
    {
      name: 'Auspuff-Rauchwand',
      type: 'Feuer',
      power: 0,
      accuracy: 1.0,
      pp: 10,
      anim: 'fire',
      selfBuff: { defStage: 1, shield: true },
      statusEffect: 'confuse',
      statusChance: 0.45,
      desc: 'Vernebelt die Sicht und schützt sich selbst.',
    },
    {
      name: 'Vollgas-Konter',
      type: 'Elektro',
      power: 44,
      accuracy: 0.9,
      pp: 10,
      anim: 'electric',
      desc: 'Startet mit Starthilfekabel und voller Spannung.',
    },
  ],
  danny_chris: [
    {
      name: 'Bass-Drop',
      type: 'Elektro',
      power: 40,
      accuracy: 0.94,
      pp: 12,
      anim: 'electric',
      statusEffect: 'confuse',
      statusChance: 0.35,
      desc: 'Dreht die Anlage voll auf – vibriert ordentlich durch.',
    },
    {
      name: 'Paintball-Salve',
      type: 'Street',
      power: 34,
      accuracy: 0.98,
      pp: 14,
      anim: 'frisbee_throw',
      targetDebuff: { defStage: -1 },
      desc: 'Bunte Farbtreffer senken die gegnerische Abwehr.',
    },
    {
      name: 'Kopfhörer-Groove',
      type: 'Psycho',
      power: 0,
      accuracy: 1.0,
      pp: 10,
      anim: 'sleep_song',
      healRatio: 0.3,
      selfBuff: { atkStage: 1 },
      desc: 'Starker Beat hebt Laune, KP und Schlagkraft.',
    },
    {
      name: 'Umzugskarton-Wurf',
      type: 'Kampf',
      power: 36,
      accuracy: 0.92,
      pp: 12,
      anim: 'dumbbell_hurl',
      desc: 'Schwere Kiste mit Vinyls und Kabeln.',
    },
  ],
  soso: [
    {
      name: 'Charme-Monolog',
      type: 'Psycho',
      power: 0,
      accuracy: 1.0,
      pp: 12,
      anim: 'sleep_song',
      statusEffect: 'confuse',
      statusChance: 0.75,
      targetDebuff: { atkStage: -1 },
      desc: 'Redet den Gegner so geschickt an die Wand, dass er alles vergisst.',
    },
    {
      name: 'VIP-Liste',
      type: 'Street',
      power: 0,
      accuracy: 1.0,
      pp: 10,
      anim: 'heal_buff',
      selfBuff: { atkStage: 1, defStage: 1, shield: true },
      healRatio: 0.25,
      desc: 'Bestes Timing und volle Kontrolle – Schutz & frische Energie.',
    },
    {
      name: 'Handtaschen-Schwinger',
      type: 'Street',
      power: 38,
      accuracy: 0.95,
      pp: 14,
      anim: 'brawl_slap',
      critBonus: 0.22,
      desc: 'Elegante Drehung mit überraschend schwerem Inhalt.',
    },
    {
      name: 'Smalltalk-Konter',
      type: 'Psycho',
      power: 32,
      accuracy: 1.0,
      pp: 14,
      anim: 'shadow_psy',
      statusEffect: 'sleep',
      statusChance: 0.35,
      desc: 'Trifft immer und schläfert unachtsame Gegner ein.',
    },
  ],
  patrick: [
    {
      name: 'Wingman-Flanke',
      type: 'Street',
      power: 42,
      accuracy: 0.94,
      pp: 12,
      anim: 'freekick',
      critBonus: 0.22,
      desc: 'Traumpass direkt in den Lauf – sitzt punktgenau.',
    },
    {
      name: 'Kühles Helles',
      type: 'Wasser',
      power: 0,
      accuracy: 1.0,
      pp: 10,
      anim: 'heal_buff',
      healRatio: 0.38,
      selfBuff: { atkStage: 1 },
      desc: 'Erfrischende Pause – heilt KP und pusht die Stimmung.',
    },
    {
      name: 'Biergarten-Grüßung',
      type: 'Kampf',
      power: 36,
      accuracy: 0.96,
      pp: 14,
      anim: 'brawl_slap',
      desc: 'Herzlicher Schulterklopfer mit ordentlichem Nachdruck.',
    },
    {
      name: 'Stimmungsmacher',
      type: 'Street',
      power: 30,
      accuracy: 1.0,
      pp: 12,
      anim: 'coin_rain',
      cashBonus: 20,
      desc: 'Kleine Runde auf Hauskosten – Bonusgeld inklusive.',
    },
  ],
  harley_quinn: [
    {
      name: 'Holzhammer-Klatscher',
      type: 'Kampf',
      power: 48,
      accuracy: 0.88,
      pp: 10,
      anim: 'dumbbell_hurl',
      critBonus: 0.3,
      desc: 'Riesiger Holzhammer mit überdrehter Volltreffer-Quote.',
    },
    {
      name: 'Konfetti-Bombe',
      type: 'Feuer',
      power: 36,
      accuracy: 0.96,
      pp: 12,
      anim: 'coin_rain',
      statusEffect: 'confuse',
      statusChance: 0.55,
      desc: 'Glitzernde Chaos-Explosion, die Gegner verwirrt.',
    },
    {
      name: 'Chaos-Grinsen',
      type: 'Psycho',
      power: 0,
      accuracy: 1.0,
      pp: 10,
      anim: 'intimidate',
      selfBuff: { atkStage: 2 },
      targetDebuff: { defStage: -1 },
      desc: 'Steigert ihren eigenen Angriff und verunsichert das Ziel.',
    },
    {
      name: 'Akrobatik-Kick',
      type: 'Kampf',
      power: 38,
      accuracy: 0.95,
      pp: 14,
      anim: 'roundhouse_kick',
      desc: 'Flinker Überschlag-Tritt mit viel Schwung.',
    },
  ],
  john_cena: [
    {
      name: 'You Can\'t See Me!',
      type: 'Geist',
      power: 0,
      accuracy: 1.0,
      pp: 12,
      anim: 'shadow_psy',
      selfBuff: { atkStage: 1, shield: true, accBoost: true },
      desc: 'Winkt vor dem Gesicht – danach trifft er doppelt sicher.',
    },
    {
      name: 'Attitude Adjustment',
      type: 'Kampf',
      power: 52,
      accuracy: 0.9,
      pp: 8,
      anim: 'headlock',
      targetDebuff: { defStage: -1 },
      desc: 'Wuchtiger Finishing-Wurf von den Schultern.',
    },
    {
      name: 'Five Knuckle Shuffle',
      type: 'Kampf',
      power: 40,
      accuracy: 0.96,
      pp: 12,
      anim: 'brawl_slap',
      statusEffect: 'par',
      statusChance: 0.28,
      desc: 'Anlauf, Show-Pause und ein satter Schlag.',
    },
    {
      name: 'Respekt-Griff',
      type: 'Kampf',
      power: 30,
      accuracy: 0.98,
      pp: 14,
      anim: 'headlock',
      mercy1Hp: true,
      desc: 'Faire Kontrolle – lässt wilde Gegner bei mind. 1 KP.',
    },
  ],
  john_wick: [
    {
      name: 'Bleistift-Trick',
      type: 'Street',
      power: 42,
      accuracy: 1.0,
      pp: 12,
      anim: 'pole_spear',
      critBonus: 0.3,
      desc: 'Legendäre Präzision mit einem einfachen Büroutensil.',
    },
    {
      name: 'Präzisions-Schuss',
      type: 'Street',
      power: 50,
      accuracy: 0.96,
      pp: 8,
      anim: 'freekick',
      critBonus: 0.28,
      desc: 'Kaltblütiger Treffer aus der Drehung.',
    },
    {
      name: 'Taktischer Fokus',
      type: 'Psycho',
      power: 0,
      accuracy: 1.0,
      pp: 10,
      anim: 'hyperfocus',
      selfBuff: { atkStage: 2, accBoost: true },
      desc: 'Liest jede Bewegung voraus und erhöht Schaden deutlich.',
    },
    {
      name: 'Judo-Wurf',
      type: 'Kampf',
      power: 34,
      accuracy: 0.98,
      pp: 14,
      anim: 'headlock',
      targetDebuff: { defStage: -1 },
      mercy1Hp: true,
      desc: 'Kontrollierter Wurf – schützt Fangchancen.',
    },
  ],
  cyber_arnie: [
    {
      name: '„I\'ll be back!“',
      type: 'Street',
      power: 0,
      accuracy: 1.0,
      pp: 8,
      anim: 'heal_buff',
      healRatio: 0.4,
      selfBuff: { defStage: 2, shield: true },
      desc: 'Fährt die Notstrom-Panzerung hoch und repariert Schäden.',
    },
    {
      name: 'Minigun-Salve',
      type: 'Feuer',
      power: 52,
      accuracy: 0.88,
      pp: 8,
      anim: 'fire',
      targetDebuff: { defStage: -1, chance: 0.4 },
      desc: 'Hagelsturm aus purem Metall und Feuerkraft.',
    },
    {
      name: 'Chrom-Faust',
      type: 'Kampf',
      power: 42,
      accuracy: 0.95,
      pp: 12,
      anim: 'dumbbell_hurl',
      statusEffect: 'par',
      statusChance: 0.3,
      desc: 'Hydraulischer Volltreffer aus solidem Titan.',
    },
    {
      name: 'Scanner-Blick',
      type: 'Elektro',
      power: 0,
      accuracy: 1.0,
      pp: 12,
      anim: 'electric',
      targetDebuff: { defStage: -2 },
      selfBuff: { accBoost: true },
      desc: 'Analysiert Schwachstellen mit roter Zieloptik.',
    },
  ],
  beatrix: [
    {
      name: 'Katana-Schnitt',
      type: 'Kampf',
      power: 46,
      accuracy: 0.96,
      pp: 10,
      anim: 'pole_spear',
      critBonus: 0.32,
      desc: 'Rasiermesserscharfer Hieb mit hoher Volltreffer-Quote.',
    },
    {
      name: 'Fünf-Punkt-Herzschlag',
      type: 'Psycho',
      power: 38,
      accuracy: 0.94,
      pp: 10,
      anim: 'shadow_psy',
      statusEffect: 'par',
      statusChance: 0.55,
      desc: 'Präzise Druckpunkt-Technik mit starker Lähmungs-Chance.',
    },
    {
      name: 'Sprung-Kick',
      type: 'Kampf',
      power: 40,
      accuracy: 0.92,
      pp: 12,
      anim: 'roundhouse_kick',
      desc: 'Geschmeidiger Tritt im gelben Trainingsanzug.',
    },
    {
      name: 'Klingen-Konzentration',
      type: 'Psycho',
      power: 0,
      accuracy: 1.0,
      pp: 10,
      anim: 'hyperfocus',
      selfBuff: { atkStage: 2, accBoost: true },
      desc: 'Absolute Ruhe vor dem entscheidenden Schnitt.',
    },
  ],
  lara_croft: [
    {
      name: 'Zwillingspistolen',
      type: 'Street',
      power: 42,
      accuracy: 0.96,
      pp: 12,
      anim: 'freekick',
      critBonus: 0.2,
      desc: 'Blitzschnelle Doppelsalve aus dem Salto.',
    },
    {
      name: 'Kletterhaken-Wurf',
      type: 'Street',
      power: 34,
      accuracy: 0.98,
      pp: 14,
      anim: 'frisbee_throw',
      targetDebuff: { defStage: -1 },
      desc: 'Reißt die gegnerische Deckung geschickt auf.',
    },
    {
      name: 'Schatz-Instinkt',
      type: 'Street',
      power: 30,
      accuracy: 1.0,
      pp: 12,
      anim: 'coin_rain',
      cashBonus: 30,
      desc: 'Findet unterwegs immer noch Extra-Beute.',
    },
    {
      name: 'Relikt-Schutz',
      type: 'Psycho',
      power: 0,
      accuracy: 1.0,
      pp: 10,
      anim: 'heal_buff',
      healRatio: 0.3,
      selfBuff: { defStage: 1, shield: true },
      desc: 'Uraltes Amulett regeneriert KP und schützt.',
    },
  ],
  chuck_norris: [
    {
      name: 'Roundhouse-Kick',
      type: 'Kampf',
      power: 52,
      accuracy: 0.95,
      pp: 8,
      anim: 'roundhouse_kick',
      critBonus: 0.3,
      desc: 'Dreht die Erdkugel ein Stück weiter.',
    },
    {
      name: 'Eiskalter Blick',
      type: 'Street',
      power: 0,
      accuracy: 1.0,
      pp: 12,
      anim: 'intimidate',
      targetDebuff: { atkStage: -2 },
      statusEffect: 'fear',
      statusChance: 0.85,
      desc: 'Schüchtert selbst die stärksten Gegner sofort ein.',
    },
    {
      name: 'Bart-Hieb',
      type: 'Kampf',
      power: 42,
      accuracy: 1.0,
      pp: 12,
      anim: 'brawl_slap',
      statusEffect: 'par',
      statusChance: 0.3,
      desc: 'Unaufhaltsamer Treffer, der niemals verfehlt.',
    },
    {
      name: 'Gnaden-Blick',
      type: 'Kampf',
      power: 36,
      accuracy: 1.0,
      pp: 14,
      anim: 'headlock',
      mercy1Hp: true,
      desc: 'Lässt wilde Pokémon aus purem Respekt bei mind. 1 KP.',
    },
  ],
  ba_baracus: [
    {
      name: 'Goldketten-Schwinger',
      type: 'Kampf',
      power: 44,
      accuracy: 0.92,
      pp: 12,
      anim: 'brawl_slap',
      critBonus: 0.22,
      desc: 'Mit drei Kilo Gold um den Hals schlägt es sich härter.',
    },
    {
      name: 'Schrauber-Tuning',
      type: 'Street',
      power: 0,
      accuracy: 1.0,
      pp: 10,
      anim: 'heal_buff',
      selfBuff: { atkStage: 1, defStage: 2, shield: true },
      desc: 'Baut aus Schrott in Sekunden eine solide Panzerung.',
    },
    {
      name: 'Motoren-Wurf',
      type: 'Kampf',
      power: 48,
      accuracy: 0.86,
      pp: 8,
      anim: 'dumbbell_hurl',
      targetDebuff: { defStage: -1 },
      desc: 'Wuchtet einen ganzen V8-Block in Richtung Gegner.',
    },
    {
      name: '„Ich hab Mitleid!“',
      type: 'Street',
      power: 0,
      accuracy: 1.0,
      pp: 12,
      anim: 'intimidate',
      targetDebuff: { atkStage: -2 },
      statusEffect: 'par',
      statusChance: 0.45,
      desc: 'Finstrer Blick unter dem Irokesen sorgt für Ruhe.',
    },
  ],
  rambo: [
    {
      name: 'Dauerfeuer-Wut',
      type: 'Feuer',
      power: 50,
      accuracy: 0.88,
      pp: 8,
      anim: 'fire',
      statusEffect: 'burn',
      statusChance: 0.3,
      desc: 'Lässt den Lauf glühen – kompromisslose Feuerkraft.',
    },
    {
      name: 'Explosiv-Pfeil',
      type: 'Feuer',
      power: 44,
      accuracy: 0.94,
      pp: 10,
      anim: 'pole_spear',
      targetDebuff: { defStage: -1, chance: 0.5 },
      desc: 'Geschoß mit Zündspitze durchbricht jede Deckung.',
    },
    {
      name: 'Dschungel-Tarnung',
      type: 'Pflanze',
      power: 0,
      accuracy: 1.0,
      pp: 10,
      anim: 'grass',
      selfBuff: { defStage: 1, shield: true, atkStage: 1 },
      desc: 'Verschmilzt kurz mit dem Schatten für starken Gegenstoß.',
    },
    {
      name: 'Stirnband-Konter',
      type: 'Kampf',
      power: 38,
      accuracy: 0.95,
      pp: 12,
      anim: 'headlock',
      desc: 'Kompromissloser Nahkampf auf engstem Raum.',
    },
  ],
  bud_spencer: [
    {
      name: 'Doppel-Watsche',
      type: 'Kampf',
      power: 44,
      accuracy: 0.94,
      pp: 12,
      anim: 'brawl_slap',
      statusEffect: 'confuse',
      statusChance: 0.38,
      desc: 'Links und rechts zugleich – da klingeln die Ohren.',
    },
    {
      name: 'Bohnen-Pfanne',
      type: 'Feuer',
      power: 0,
      accuracy: 1.0,
      pp: 8,
      anim: 'heal_buff',
      healRatio: 0.45,
      selfBuff: { atkStage: 1 },
      desc: 'Herzhafte Pfanne mit Speck – heilt kräftig KP.',
    },
    {
      name: 'Dampfhammer',
      type: 'Kampf',
      power: 50,
      accuracy: 0.9,
      pp: 8,
      anim: 'dumbbell_hurl',
      statusEffect: 'par',
      statusChance: 0.4,
      desc: 'Der legendäre Schlag von oben auf den Scheitel.',
    },
    {
      name: '„Mach keinen Ärger!“',
      type: 'Street',
      power: 0,
      accuracy: 1.0,
      pp: 12,
      anim: 'intimidate',
      targetDebuff: { atkStage: -2 },
      statusEffect: 'fear',
      statusChance: 0.65,
      desc: 'Tiefe Stimme und breite Schultern beenden jede Diskussion.',
    },
  ],
  wednesday: [
    {
      name: 'Todesblick',
      type: 'Geist',
      power: 0,
      accuracy: 1.0,
      pp: 12,
      anim: 'intimidate',
      targetDebuff: { atkStage: -2, defStage: -1 },
      statusEffect: 'fear',
      statusChance: 0.6,
      desc: 'Ohne zu blinzeln senkt sie Kampfesmut und Abwehr.',
    },
    {
      name: 'Cello-Klagelied',
      type: 'Geist',
      power: 36,
      accuracy: 0.96,
      pp: 12,
      anim: 'sleep_song',
      statusEffect: 'sleep',
      statusChance: 0.48,
      desc: 'Dunkle Melodie – eindringlich und einschläfernd.',
    },
    {
      name: 'Elektro-Schock',
      type: 'Elektro',
      power: 44,
      accuracy: 0.94,
      pp: 10,
      anim: 'electric',
      statusEffect: 'par',
      statusChance: 0.42,
      desc: 'Trockener Humor trifft auf überraschend viel Volt.',
    },
    {
      name: 'Spinnen-Fluch',
      type: 'Psycho',
      power: 38,
      accuracy: 0.95,
      pp: 12,
      anim: 'shadow_psy',
      statusEffect: 'confuse',
      statusChance: 0.35,
      desc: 'Schickt ein unheimliches Gefühl direkt in den Kopf.',
    },
  ],
  heisenberg_jr: [
    {
      name: 'Blauer Kristall-Dampf',
      type: 'Wasser',
      power: 44,
      accuracy: 0.94,
      pp: 10,
      anim: 'water',
      targetDebuff: { defStage: -1, chance: 0.5 },
      statusEffect: 'confuse',
      statusChance: 0.35,
      desc: 'Hochreine Chemiewolke mit durchdringendem Effekt.',
    },
    {
      name: '„Say My Name!“',
      type: 'Psycho',
      power: 0,
      accuracy: 1.0,
      pp: 12,
      anim: 'intimidate',
      selfBuff: { atkStage: 2 },
      targetDebuff: { atkStage: -1 },
      statusEffect: 'fear',
      statusChance: 0.5,
      desc: 'Hut auf, Stimme tief – der Respekt steigt sofort.',
    },
    {
      name: 'Labor-Flamme',
      type: 'Feuer',
      power: 46,
      accuracy: 0.92,
      pp: 10,
      anim: 'fire',
      statusEffect: 'burn',
      statusChance: 0.4,
      desc: 'Kontrollierte Reaktion mit heißer Stichflamme.',
    },
    {
      name: '99,1 %-Formel',
      type: 'Psycho',
      power: 0,
      accuracy: 1.0,
      pp: 10,
      anim: 'hyperfocus',
      selfBuff: { atkStage: 2, accBoost: true },
      desc: 'Perfekt berechnete Dosierung für maximale Wirkung.',
    },
  ],
  wade: [
    {
      name: 'Heilfaktor-Snack',
      type: 'Street',
      power: 0,
      accuracy: 1.0,
      pp: 8,
      anim: 'heal_buff',
      healRatio: 0.5,
      selfBuff: { atkStage: 1 },
      desc: 'Kurzer Taco-Stopp – die Wunden schließen sich sofort.',
    },
    {
      name: 'Doppel-Katana',
      type: 'Kampf',
      power: 44,
      accuracy: 0.95,
      pp: 12,
      anim: 'pole_spear',
      critBonus: 0.28,
      desc: 'Zwei Klingen und mindestens ein frecher Spruch.',
    },
    {
      name: 'Vierte-Wand-Bruch',
      type: 'Psycho',
      power: 38,
      accuracy: 1.0,
      pp: 12,
      anim: 'shadow_psy',
      statusEffect: 'confuse',
      statusChance: 0.45,
      desc: 'Redet direkt mit dem Bildschirm – Gegner versteht die Welt nicht mehr.',
    },
    {
      name: 'Münz-Trolling',
      type: 'Street',
      power: 32,
      accuracy: 0.98,
      pp: 14,
      anim: 'coin_rain',
      cashBonus: 25,
      desc: 'Kleingeld ins Gesicht – immerhin gibt es Trinkgeld.',
    },
  ],
  furiosa: [
    {
      name: 'Ödland-Sniper',
      type: 'Street',
      power: 48,
      accuracy: 0.96,
      pp: 10,
      anim: 'freekick',
      critBonus: 0.28,
      desc: 'Scharfschuss durch Staub und Gegenwind.',
    },
    {
      name: 'Stahlarm-Griff',
      type: 'Kampf',
      power: 40,
      accuracy: 0.95,
      pp: 12,
      anim: 'headlock',
      targetDebuff: { defStage: -1 },
      desc: 'Mechanische Linke knackt jede Verteidigung.',
    },
    {
      name: 'Turbo-Staubwolke',
      type: 'Feuer',
      power: 34,
      accuracy: 0.96,
      pp: 12,
      anim: 'fire',
      selfBuff: { shield: true },
      statusEffect: 'confuse',
      statusChance: 0.3,
      desc: 'Nimmt dem Gegner die Sicht und deckt sich selbst ab.',
    },
    {
      name: 'Anführerin-Fokus',
      type: 'Psycho',
      power: 0,
      accuracy: 1.0,
      pp: 10,
      anim: 'hyperfocus',
      selfBuff: { atkStage: 2, accBoost: true },
      desc: 'Eiserne Entschlossenheit für den entscheidenden Treffer.',
    },
  ],
};

// ---------- Bandenkampf Faction Profiles, Moves & Jackpot Weapon Moves ----------

export const FACTION_GBA_PROFILES = {
  oma: {
    faction: 'oma',
    trainerTitle: 'Wütende Spielplatz-Omas',
    shortLabel: 'Oma',
    type: 'Psycho',
    portraitKey: 'omaThea',
    streetPortraitKey: null,
    archetype: 'oma',
    spriteStyle: { shirt: '#a855f7', pants: '#475569', skin: '#f5cba7', hair: '#cbd5e1' },
    pokeballGagLine: 'Der Ball prallt an der Lederhandtasche ab – die Oma schimpft noch lauter!',
    mascotPool: ['pummeluff', 'enton', 'mauzi'],
  },
  police: {
    faction: 'police',
    trainerTitle: 'Polizei & SEK',
    shortLabel: 'SEK',
    type: 'Elektro',
    portraitKey: 'obermeier',
    streetPortraitKey: null,
    archetype: 'police',
    spriteStyle: { shirt: '#1d4ed8', pants: '#0f172a', skin: '#eab676', hair: '#334155' },
    pokeballGagLine: 'Pokéball prallt ab – dafür liegt sofort ein Bußgeldbescheid im Briefkasten!',
    mascotPool: ['fukano', 'machollo', 'pikachu'],
  },
  shopkeeper: {
    faction: 'shopkeeper',
    trainerTitle: 'Ladenbesitzer & Türsteher',
    shortLabel: 'Wächter',
    type: 'Kampf',
    portraitKey: 'viktor',
    streetPortraitKey: null,
    archetype: 'guard',
    spriteStyle: { shirt: '#047857', pants: '#1e293b', skin: '#eab676', hair: '#451a03' },
    pokeballGagLine: 'Pokéball abgelehnt: Ohne Kassenbon gibt es hier Hausverbot!',
    mascotPool: ['mauzi', 'machollo', 'relaxo'],
  },
  rival_gang: {
    faction: 'rival_gang',
    trainerTitle: 'Rivalisierende Bande',
    shortLabel: 'Gangster',
    type: 'Street',
    portraitKey: 'donLuigi',
    streetPortraitKey: null,
    archetype: 'guard',
    spriteStyle: { shirt: '#334155', pants: '#09090b', skin: '#d4a373', hair: '#18181b' },
    pokeballGagLine: 'Pokéball wird lässig zurückgeschnippt – Kiez-Leute lassen sich nicht fangen!',
    mascotPool: ['gengar', 'mauzi', 'dratini'],
  },
  afd_gang: {
    faction: 'afd_gang',
    trainerTitle: 'AfD-Wutbürger-Trupp',
    shortLabel: 'Wutbürger',
    type: 'Geist',
    portraitKey: null,
    streetPortraitKey: 'afd_gang',
    archetype: 'afd',
    spriteStyle: { shirt: '#0284c7', pants: '#1e293b', skin: '#f1c27d', hair: '#64748b' },
    pokeballGagLine: 'Pokéball abgewehrt – er ruft etwas von Verschwörung und schwenkt sein Plakat!',
    mascotPool: ['enton', 'pummeluff', 'gengar'],
  },
  nazi_gang: {
    faction: 'nazi_gang',
    trainerTitle: 'Braune Glatzen-Horde',
    shortLabel: 'Rowdy',
    type: 'Kampf',
    portraitKey: null,
    streetPortraitKey: 'nazi_gang',
    archetype: 'skinhead',
    spriteStyle: { shirt: '#451a03', pants: '#1c1917', skin: '#f5cba7', hair: '#d6d3d1' },
    pokeballGagLine: 'Pokéball springt angewidert zurück – selbst der Ball will da nicht drin bleiben!',
    mascotPool: ['machollo', 'glumanda', 'fukano'],
  },
  trump_gang: {
    faction: 'trump_gang',
    trainerTitle: 'Donald Trump & Entourage',
    shortLabel: 'Trump-Crew',
    type: 'Psycho',
    portraitKey: null,
    streetPortraitKey: 'trump_gang',
    archetype: 'trump',
    spriteStyle: { shirt: '#ea580c', pants: '#0f172a', skin: '#f59e0b', hair: '#fde047' },
    pokeballGagLine: 'Fake News! Der Ball prallt am goldenen Selbstbewusstsein direkt wieder ab!',
    mascotPool: ['mauzi', 'relaxo', 'abra'],
  },
  bloods_gang: {
    faction: 'bloods_gang',
    trainerTitle: 'Bloods Street-Crew',
    shortLabel: 'Bloods',
    type: 'Feuer',
    portraitKey: null,
    streetPortraitKey: 'bloods_gang',
    archetype: 'bloods',
    spriteStyle: { shirt: '#dc2626', pants: '#18181b', skin: '#8d5524', hair: '#09090b' },
    pokeballGagLine: 'Pokéball abgefangen und direkt zurück über den Block geschmissen!',
    mascotPool: ['glumanda', 'fukano', 'gengar'],
  },
};

export function normalizeFactionId(faction = 'police') {
  if (faction === 'polizei') return 'police';
  return FACTION_GBA_PROFILES[faction] ? faction : 'police';
}

export const FACTION_GBA_MOVES = {
  oma: [
    {
      name: 'Handtaschen-Schwinger',
      type: 'Street',
      power: 34,
      accuracy: 0.78,
      pp: 14,
      anim: 'brawl_slap',
      statusEffect: 'confuse',
      statusChance: 0.3,
      desc: 'Schleudert die gefüllte Lederhandtasche in wildem Bogen.',
    },
    {
      name: '„Ordnungsamt!“',
      type: 'Psycho',
      power: 0,
      accuracy: 0.9,
      pp: 12,
      anim: 'intimidate',
      targetDebuff: { atkStage: -2 },
      statusEffect: 'fear',
      statusChance: 0.55,
      desc: 'Droht mit sofortiger Meldung beim Amt – senkt den Angriff stark.',
    },
    {
      name: 'Rollator-Rammstoß',
      type: 'Kampf',
      power: 40,
      accuracy: 0.74,
      pp: 10,
      anim: 'roundhouse_kick',
      targetDebuff: { defStage: -1, chance: 0.4 },
      desc: 'Gibt Vollgas mit dem Gehgestell – unpräzise, aber schmerzhaft.',
    },
    {
      name: 'Pfefferminz-Pause',
      type: 'Pflanze',
      power: 0,
      accuracy: 1.0,
      pp: 8,
      anim: 'heal_buff',
      healRatio: 0.38,
      selfBuff: { defStage: 1 },
      desc: 'Lutscht schnell ein Bonbon und gewinnt neue Kraft.',
    },
  ],
  police: [
    {
      name: 'Taser-Schock',
      type: 'Elektro',
      power: 36,
      accuracy: 0.92,
      pp: 12,
      anim: 'electric',
      statusEffect: 'par',
      statusChance: 0.45,
      desc: 'Präziser Elektroschock – lähmt häufig auf der Stelle.',
    },
    {
      name: 'Dienstpistole',
      type: 'Street',
      power: 44,
      accuracy: 0.9,
      pp: 10,
      anim: 'gun_precision',
      critBonus: 0.2,
      desc: 'Ausgebildeter Schuss aus sicherer Deckung.',
    },
    {
      name: 'Platzverweis',
      type: 'Psycho',
      power: 0,
      accuracy: 1.0,
      pp: 12,
      anim: 'intimidate',
      targetDebuff: { atkStage: -1, defStage: -1 },
      statusEffect: 'fear',
      statusChance: 0.4,
      desc: 'Amtliche Ansage mit Nachdruck – schwächt Angriff und Abwehr.',
    },
    {
      name: 'SEK-Schildwall',
      type: 'Kampf',
      power: 0,
      accuracy: 1.0,
      pp: 8,
      anim: 'heal_buff',
      selfBuff: { defStage: 2, shield: true },
      desc: 'Zieht den Schutzschild hoch und fängt den nächsten Treffer ab.',
    },
  ],
  shopkeeper: [
    {
      name: 'Nudelholz-Treffer',
      type: 'Kampf',
      power: 38,
      accuracy: 0.84,
      pp: 14,
      anim: 'dumbbell_hurl',
      statusEffect: 'confuse',
      statusChance: 0.28,
      desc: 'Hinter dem Tresen hervorgezogen und schwungvoll platziert.',
    },
    {
      name: 'Hausverbot!',
      type: 'Street',
      power: 0,
      accuracy: 0.96,
      pp: 12,
      anim: 'intimidate',
      targetDebuff: { atkStage: -2 },
      statusEffect: 'fear',
      statusChance: 0.5,
      desc: 'Zeigt mit ernstem Blick direkt auf die Ausgangstür.',
    },
    {
      name: 'Kassensturz-Wurf',
      type: 'Street',
      power: 32,
      accuracy: 0.88,
      pp: 12,
      anim: 'coin_rain',
      cashBonus: 20,
      desc: 'Wirft eine Handvoll Kleingeld aus der Wechselkasse.',
    },
    {
      name: 'Filterkaffee-Schub',
      type: 'Wasser',
      power: 0,
      accuracy: 1.0,
      pp: 8,
      anim: 'heal_buff',
      healRatio: 0.35,
      selfBuff: { atkStage: 1 },
      desc: 'Schwarzer Wachmacher aus der Hinterzimmer-Thermoskanne.',
    },
  ],
  rival_gang: [
    {
      name: 'Schlagring-Haken',
      type: 'Kampf',
      power: 42,
      accuracy: 0.88,
      pp: 12,
      anim: 'brawl_slap',
      critBonus: 0.22,
      desc: 'Fieser Kiez-Treffer mit ordentlicher Volltreffer-Quote.',
    },
    {
      name: 'Tommy-Salve',
      type: 'Street',
      power: 44,
      accuracy: 0.86,
      pp: 10,
      anim: 'gun_precision',
      targetDebuff: { defStage: -1, chance: 0.35 },
      desc: 'Knappes Feuer aus dem langen Trenchcoat.',
    },
    {
      name: 'Schutzgeld-Druck',
      type: 'Street',
      power: 28,
      accuracy: 0.98,
      pp: 12,
      anim: 'coin_rain',
      targetDebuff: { atkStage: -1 },
      desc: 'Unfreundliche Erinnerung an die fällige Kiez-Abgabe.',
    },
    {
      name: 'Hafen-Tarnung',
      type: 'Geist',
      power: 0,
      accuracy: 1.0,
      pp: 10,
      anim: 'shadow_psy',
      selfBuff: { defStage: 1, shield: true, accBoost: true },
      desc: 'Tritt kurz in den Schatten und bereitet den Konter vor.',
    },
  ],
  afd_gang: [
    {
      name: 'Stammtisch-Tirade',
      type: 'Geist',
      power: 0,
      accuracy: 0.92,
      pp: 12,
      anim: 'sleep_song',
      statusEffect: 'sleep',
      statusChance: 0.45,
      targetDebuff: { atkStage: -1 },
      desc: 'Langer Monolog ohne Punkt und Komma – macht furchtbar müde.',
    },
    {
      name: 'Megafon-Geheul',
      type: 'Psycho',
      power: 32,
      accuracy: 0.78,
      pp: 12,
      anim: 'intimidate',
      statusEffect: 'confuse',
      statusChance: 0.42,
      desc: 'Übertrieben laute Parolen, die selbst Verbündete verwirren.',
    },
    {
      name: 'Klappstuhl-Wackler',
      type: 'Street',
      power: 36,
      accuracy: 0.74,
      pp: 12,
      anim: 'frisbee_throw',
      desc: 'Wirft einen Campingstuhl eher ungeschickt durch die Gegend.',
    },
    {
      name: 'Brotzeit-Ausrede',
      type: 'Street',
      power: 0,
      accuracy: 1.0,
      pp: 8,
      anim: 'heal_buff',
      healRatio: 0.3,
      selfBuff: { defStage: 1 },
      desc: 'Macht kurz Pause und schiebt die Schuld auf alle anderen.',
    },
  ],
  nazi_gang: [
    {
      name: 'Plumper Rempler',
      type: 'Kampf',
      power: 38,
      accuracy: 0.72,
      pp: 12,
      anim: 'headlock',
      desc: 'Viel Anlauf, wenig Plan und schwaches Zielgefühl.',
    },
    {
      name: 'Holzhammer-Gepolter',
      type: 'Kampf',
      power: 44,
      accuracy: 0.68,
      pp: 10,
      anim: 'dumbbell_hurl',
      statusEffect: 'par',
      statusChance: 0.2,
      desc: 'Schlägt wild um sich und trifft nur mit Glück.',
    },
    {
      name: 'Grölen im Chor',
      type: 'Street',
      power: 0,
      accuracy: 0.88,
      pp: 12,
      anim: 'intimidate',
      selfBuff: { atkStage: 1 },
      targetDebuff: { defStage: -1 },
      desc: 'Mehr Lautstärke als Argumente – heizt sich selbst an.',
    },
    {
      name: 'Dosenwurf-Panne',
      type: 'Street',
      power: 28,
      accuracy: 0.74,
      pp: 14,
      anim: 'frisbee_throw',
      statusEffect: 'confuse',
      statusChance: 0.25,
      desc: 'Fliegt krumm durch die Luft, scheppert aber unangenehm.',
    },
  ],
  trump_gang: [
    {
      name: '„Huge Deal!“',
      type: 'Psycho',
      power: 0,
      accuracy: 1.0,
      pp: 10,
      anim: 'coin_rain',
      selfBuff: { atkStage: 2, accBoost: true },
      cashBonus: 25,
      desc: 'Verspricht den größten Deal aller Zeiten und steigert den Angriff.',
    },
    {
      name: 'Gold-Caddy-Drive',
      type: 'Street',
      power: 42,
      accuracy: 0.84,
      pp: 12,
      anim: 'freekick',
      critBonus: 0.25,
      desc: 'Schwungvoller Golfabschlag direkt vom roten Teppich.',
    },
    {
      name: 'Fake-News-Wirbel',
      type: 'Psycho',
      power: 34,
      accuracy: 0.9,
      pp: 12,
      anim: 'shadow_psy',
      statusEffect: 'confuse',
      statusChance: 0.45,
      desc: 'Dreht die Tatsachen um, bis keiner mehr durchsieht.',
    },
    {
      name: 'Secret-Service-Salve',
      type: 'Elektro',
      power: 44,
      accuracy: 0.88,
      pp: 10,
      anim: 'gun_precision',
      desc: 'Koordinierter Schutztrupp-Schuss aus dem dunklen SUV.',
    },
  ],
  bloods_gang: [
    {
      name: 'Lowrider-Drive-By',
      type: 'Feuer',
      power: 46,
      accuracy: 0.86,
      pp: 10,
      anim: 'gun_precision',
      statusEffect: 'burn',
      statusChance: 0.25,
      desc: 'Schnelle Feuersalve aus dem offenen Seitenfenster.',
    },
    {
      name: 'Block-Respekt',
      type: 'Street',
      power: 0,
      accuracy: 1.0,
      pp: 12,
      anim: 'intimidate',
      selfBuff: { atkStage: 1 },
      targetDebuff: { atkStage: -1, defStage: -1 },
      desc: 'Rotes Bandana zurechtgerückt – der ganze Block schaut zu.',
    },
    {
      name: 'Krimson-Kombo',
      type: 'Kampf',
      power: 40,
      accuracy: 0.92,
      pp: 12,
      anim: 'brawl_slap',
      critBonus: 0.22,
      desc: 'Flotte Schlagserie direkt von der Straßenecke.',
    },
    {
      name: 'Asphalt-Fokus',
      type: 'Psycho',
      power: 0,
      accuracy: 1.0,
      pp: 10,
      anim: 'hyperfocus',
      selfBuff: { atkStage: 1, accBoost: true },
      healRatio: 0.2,
      desc: 'Sammelt sich kurz und bereitet den nächsten Treffer vor.',
    },
  ],
};

export const JACKPOT_WEAPON_MOVES = {
  minigun: {
    name: 'Minigun-Hagel',
    type: 'Feuer',
    power: 68,
    accuracy: 0.84,
    pp: 6,
    anim: 'gun_precision',
    targetDebuff: { defStage: -1, chance: 0.55 },
    desc: 'Sechs rotierende Läufe – verheerend, aber schwer ruhig zu halten!',
  },
  rpg: {
    name: 'RPG-Volltreffer',
    type: 'Feuer',
    power: 76,
    accuracy: 0.78,
    pp: 4,
    anim: 'fire',
    statusEffect: 'burn',
    statusChance: 0.5,
    desc: 'Schwere Panzerfaust mit enormer Druckwelle und Brandgefahr.',
  },
  railgun: {
    name: 'Railgun-Impuls',
    type: 'Elektro',
    power: 74,
    accuracy: 0.9,
    pp: 5,
    anim: 'electric',
    statusEffect: 'par',
    statusChance: 0.45,
    desc: 'Elektromagnetisches Hochgeschwindigkeitsgeschoss durch jede Deckung.',
  },
  flammenwerfer: {
    name: 'Inferno-Flammenstoß',
    type: 'Feuer',
    power: 66,
    accuracy: 0.86,
    pp: 6,
    anim: 'fire',
    statusEffect: 'burn',
    statusChance: 0.75,
    desc: 'Lodernde Feuerwand, die fast sicher einen Brand hinterlässt.',
  },
  katana: {
    name: 'Meister-Katana-Schnitt',
    type: 'Kampf',
    power: 64,
    accuracy: 0.94,
    pp: 6,
    anim: 'pole_spear',
    critBonus: 0.4,
    desc: 'Blitzsauberer Klingenhieb mit gewaltiger Volltreffer-Quote.',
  },
  pump_schrotflinte: {
    name: 'Pumpgun-Streuung',
    type: 'Street',
    power: 62,
    accuracy: 0.88,
    pp: 6,
    anim: 'gun_precision',
    targetDebuff: { defStage: -1, chance: 0.5 },
    desc: 'Breite Schrotladung auf kurze Distanz mit hoher Wucht.',
  },
};

// ---------- Damage Calculation ----------

function clampStage(val) {
  return Math.max(-4, Math.min(4, Math.floor(Number(val) || 0)));
}

function getStageMultiplier(stage) {
  const s = clampStage(stage);
  if (s >= 0) return 1 + s * 0.25;
  return 1 / (1 + Math.abs(s) * 0.25);
}

export function computeBattleDamage({ attacker, defender, move, randFn = Math.random } = {}) {
  if (!attacker || !defender || !move) {
    return { hit: false, missed: true, damage: 0, effectiveness: 1.0, effLabel: null, crit: false, mercyCapped: false };
  }
  const power = Math.max(0, Number(move.power) || 0);
  const acc = attacker.accBoost ? 1.0 : (Number.isFinite(move.accuracy) ? move.accuracy : 1.0);
  const hitRoll = randFn();

  if (hitRoll > acc) {
    return { hit: false, missed: true, damage: 0, effectiveness: 1.0, effLabel: null, crit: false, mercyCapped: false };
  }

  if (power <= 0) {
    return { hit: true, missed: false, damage: 0, effectiveness: 1.0, effLabel: null, crit: false, mercyCapped: false };
  }

  const atkStat = Math.max(1, Number(attacker.atk) || 20) * getStageMultiplier(attacker.atkStage);
  const defStat = Math.max(1, Number(defender.def) || 18) * getStageMultiplier(defender.defStage);
  const effectiveness = getTypeEffectiveness(move.type, defender.type);
  const critChance = 0.08 + (Number(move.critBonus) || 0);
  const crit = randFn() < critChance;
  const critMult = crit ? 1.5 : 1.0;
  const variance = 0.90 + randFn() * 0.20;

  let raw = ((atkStat / defStat) * power * 0.72 + power * 0.18) * effectiveness * critMult * variance;
  if (defender.shield) {
    raw *= 0.65;
  }
  let damage = Math.max(2, Math.round(raw));

  let mercyCapped = false;
  if ((move.mercy1Hp || attacker.nextMercy1Hp) && defender.hp > 0) {
    const maxAllowed = Math.max(0, defender.hp - 1);
    if (damage > maxAllowed) {
      damage = maxAllowed;
      mercyCapped = true;
    }
  }

  const effLabel = effectiveness >= 1.25
    ? 'sehr effektiv'
    : effectiveness <= 0.8
      ? 'nicht sehr effektiv'
      : null;

  return {
    hit: true,
    missed: false,
    damage,
    effectiveness,
    effLabel,
    crit,
    mercyCapped,
  };
}

// ---------- Weapon Battle Moves & Hero Move Builder ----------

const WEAPON_BATTLE_FALLBACKS = {
  handtasche: { name: 'Handtaschen-Schlag', type: 'Kampf', combatPower: 15, accuracy: 0.92, pp: 12, anim: 'weapon_melee', statusEffect: 'confuse', statusChance: 0.25, desc: 'Schwingt die schwere Leder-Handtasche mit Backstein-Bonus.' },
  nudelholz: { name: 'Nudelholz-Hieb', type: 'Kampf', combatPower: 19, accuracy: 0.91, pp: 12, anim: 'weapon_melee', statusEffect: 'confuse', statusChance: 0.22, desc: 'Küchen-Justiz aus massivem Eichenholz.' },
  schlagring: { name: 'Schlagring-Haken', type: 'Kampf', combatPower: 18, accuracy: 0.94, pp: 12, anim: 'weapon_melee', critBonus: 0.22, desc: 'Harter Messing-Haken auf kurze Distanz.' },
  gehstock: { name: 'Gehstock-Schwung', type: 'Kampf', combatPower: 22, accuracy: 0.9, pp: 11, anim: 'weapon_melee', targetDebuff: { defStage: -1, chance: 0.3 }, desc: 'Weiter Schwungbogen mit Stahl-Griff.' },
  klappstuhl: { name: 'Klappstuhl-Wucht', type: 'Kampf', combatPower: 29, accuracy: 0.88, pp: 10, anim: 'weapon_melee', statusEffect: 'par', statusChance: 0.24, desc: 'Stahlklappstuhl direkt aus dem Wrestling-Ring.' },
  paintball: { name: 'Paintball-Salve', type: 'Stahl', combatPower: 26, accuracy: 0.92, pp: 12, anim: 'weapon_shot', targetDebuff: { defStage: -1, chance: 0.4 }, desc: 'Neonfarbe verklebt die Sicht und schwächt die Abwehr.' },
  holzhammer: { name: 'Holzhammer-Hieb', type: 'Kampf', combatPower: 38, accuracy: 0.86, pp: 9, anim: 'weapon_melee', statusEffect: 'par', statusChance: 0.32, desc: 'Riesiger Cartoon-Hammer mit satter Betäubungs-Chance.' },
  verbogene_schrotflinte: { name: 'Krummlauf-Schuss', type: 'Stahl', combatPower: 34, accuracy: 0.78, pp: 9, anim: 'weapon_shot', desc: 'Feuert im schrägen Bogen um Deckungen herum.' },
  taser: { name: 'Taser-Schock', type: 'Elektro', combatPower: 36, accuracy: 0.93, pp: 10, anim: 'weapon_taser', statusEffect: 'par', statusChance: 0.55, desc: 'Hochspannungs-Entladung, die Ziele häufig lähmt.' },
  pistole: { name: '9mm-Schuss', type: 'Stahl', combatPower: 44, accuracy: 0.92, pp: 10, anim: 'weapon_shot', critBonus: 0.16, desc: 'Präziser Schuss aus der halbautomatischen 9mm.' },
  katana: { name: 'Katana-Hieb', type: 'Stahl', combatPower: 62, accuracy: 0.95, pp: 8, anim: 'weapon_katana', critBonus: 0.38, desc: 'Rasiermesserscharfer Klingenhieb mit hoher Volltreffer-Quote.' },
  dual_pistols: { name: 'Akimbo-Doppelschuss', type: 'Stahl', combatPower: 60, accuracy: 0.88, pp: 8, anim: 'weapon_shot', critBonus: 0.2, desc: 'Zwei Läufe gleichzeitig im Hollywood-Stil.' },
  pump_schrotflinte: { name: 'Schrot-Salve', type: 'Stahl', combatPower: 56, accuracy: 0.88, pp: 8, anim: 'weapon_shot', targetDebuff: { defStage: -1, chance: 0.45 }, desc: 'Breiter Schrotfächer mit hoher Durchschlagskraft.' },
  uzi: { name: 'Uzi-Salve', type: 'Stahl', combatPower: 64, accuracy: 0.82, pp: 8, anim: 'weapon_shot', targetDebuff: { defStage: -1, chance: 0.35 }, desc: 'Schnelles Dauerfeuer mit kräftigem Rückstoß.' },
  schalldaempfer_pistol: { name: 'Taktik-Schuss', type: 'Stahl', combatPower: 72, accuracy: 0.96, pp: 8, anim: 'weapon_shot', critBonus: 0.28, desc: 'Flüsterleiser Präzisionstreffer für Profis.' },
  jagd_schrotflinte: { name: 'Doppellauf-Schuss', type: 'Stahl', combatPower: 68, accuracy: 0.84, pp: 7, anim: 'weapon_shot', targetDebuff: { defStage: -1, chance: 0.5 }, desc: 'Beide Läufe gleichzeitig für doppelte Streuung.' },
  tommy_gun: { name: 'Tommy-Salve', type: 'Stahl', combatPower: 78, accuracy: 0.82, pp: 7, anim: 'weapon_shot', targetDebuff: { defStage: -1, chance: 0.4 }, desc: 'Trommelmagazin-Salve im echten Gangster-Look.' },
  sturmgewehr: { name: '3er-Feuerstoß', type: 'Stahl', combatPower: 82, accuracy: 0.88, pp: 7, anim: 'weapon_shot', critBonus: 0.18, desc: 'Kontrollierte Dreiersalve mit hoher Wucht.' },
  flammenwerfer: { name: 'Flammenschwall', type: 'Feuer', combatPower: 88, accuracy: 0.87, pp: 6, anim: 'weapon_flame', statusEffect: 'burn', statusChance: 0.72, desc: 'Lodernder Flammenkegel mit hoher Brand-Chance.' },
  gewehr: { name: 'Scharfschützen-Schuss', type: 'Stahl', combatPower: 96, accuracy: 0.95, pp: 6, anim: 'weapon_shot', critBonus: 0.34, desc: 'Durchschlagender Fernschuss mit Zielfernrohr.' },
  minigun: { name: 'Minigun-Salve', type: 'Stahl', combatPower: 112, accuracy: 0.8, pp: 6, anim: 'weapon_shot', targetDebuff: { defStage: -1, chance: 0.55 }, desc: 'Sechs rotierende Läufe – verheerend und laut.' },
  rpg: { name: 'RPG-Schuss', type: 'Feuer', combatPower: 132, accuracy: 0.78, pp: 6, anim: 'weapon_rpg', statusEffect: 'burn', statusChance: 0.48, desc: 'Schwere Panzerfaust mit gewaltiger Druckwelle.' },
  railgun: { name: 'Railgun-Strahl', type: 'Stahl', combatPower: 124, accuracy: 0.92, pp: 6, anim: 'weapon_railgun', statusEffect: 'par', statusChance: 0.42, desc: 'Elektromagnetisches Geschoss durch jede Deckung.' },
};

function inferWeaponBattleMeta(weaponId, def) {
  const id = String(weaponId || '').toLowerCase();
  const fs = String(def?.fireStyle || '').toLowerCase();
  const isFlame = id.includes('flamm') || fs === 'flamethrower';
  const isRpg = id.includes('rpg') || id.includes('raket') || fs === 'rpg';
  const isRail = id.includes('railgun') || fs === 'railgun';
  const isTaser = id.includes('taser') || fs === 'taser';
  const isKatana = id.includes('katana') || fs === 'katana';
  const isMelee = !isKatana && (fs === 'melee' || fs === 'club' || fs === 'handbag' || fs === 'chair' || fs === 'mallet' || /schlagring|handtasche|nudelholz|gehstock|klappstuhl|holzhammer/.test(id));
  const type = (isFlame || isRpg) ? 'Feuer' : isTaser ? 'Elektro' : isMelee ? 'Kampf' : 'Stahl';
  const anim = isRpg ? 'weapon_rpg' : isRail ? 'weapon_railgun' : isFlame ? 'weapon_flame' : isTaser ? 'weapon_taser' : isKatana ? 'weapon_katana' : isMelee ? 'weapon_melee' : 'weapon_shot';
  return { type, anim, isMelee };
}

export function buildWeaponBattleMove(weaponId, weaponsCatalog = null, hirn = 64) {
  if (!weaponId || weaponId === 'faust') return null;
  const id = String(weaponId);
  const catalogDef = weaponsCatalog && typeof weaponsCatalog === 'object' ? weaponsCatalog[id] : null;
  const fallback = WEAPON_BATTLE_FALLBACKS[id] || null;
  const meta = inferWeaponBattleMeta(id, catalogDef);

  const combatPower = Math.max(8, Number(catalogDef?.combatPower ?? fallback?.combatPower ?? 32));
  const power = Math.max(32, Math.min(74, Math.round(28 + Math.min(140, combatPower) * 0.36)));

  const safeHirn = Number.isFinite(Number(hirn)) ? Number(hirn) : 64;
  const baseAcc = fallback?.accuracy ?? (0.86 + (Number(catalogDef?.accuracyBonus) || 0) * 0.004);
  const hirnDelta = (safeHirn - 60) * 0.0022;
  const accuracy = Number(Math.max(0.72, Math.min(0.98, baseAcc + hirnDelta)).toFixed(2));

  const pp = fallback?.pp ?? (combatPower >= 85 ? 6 : combatPower >= 50 ? 8 : combatPower >= 28 ? 10 : 12);
  const rawShort = catalogDef?.shortName || catalogDef?.name || id.replace(/_/g, ' ');
  const name = fallback?.name || (meta.isMelee ? `${rawShort}-Hieb` : `${rawShort}-Schuss`).slice(0, 22);
  const type = fallback?.type || meta.type;
  const anim = fallback?.anim || meta.anim;
  const desc = fallback?.desc || catalogDef?.desc || `Setzt ${rawShort} direkt im Duell ein.`;

  const move = {
    id: `weapon_${id}`,
    name,
    type,
    power,
    accuracy,
    pp,
    maxPp: pp,
    isWeaponMove: true,
    weaponId: id,
    anim,
    desc,
  };
  if (fallback?.statusEffect) {
    move.statusEffect = fallback.statusEffect;
    move.statusChance = fallback.statusChance ?? 0.3;
  }
  if (fallback?.critBonus) move.critBonus = fallback.critBonus;
  if (fallback?.targetDebuff) move.targetDebuff = { ...fallback.targetDebuff };
  return move;
}

export function buildPlayerBattleMoves(playerOrKey, options = {}) {
  const isObj = Boolean(playerOrKey && typeof playerOrKey === 'object');
  const playerKey = isObj
    ? (isAnniPlayer(playerOrKey) ? 'mausi' : 'prollo')
    : (playerOrKey === 'mausi' || playerOrKey === 'anni' ? 'mausi' : 'prollo');

  const baseMoves = cloneMoves(PLAYER_MOVES[playerKey]);
  const opts = options && typeof options === 'object' ? options : {};
  const hasExplicitWeapon = opts.equippedWeapon !== undefined;
  let equippedWeapon = hasExplicitWeapon
    ? opts.equippedWeapon
    : (isObj ? playerOrKey.equippedWeapon : null);

  if (!equippedWeapon || equippedWeapon === 'faust') {
    return baseMoves;
  }

  // Respect ownedWeapons list if explicitly passed without a forced override
  const owned = Array.isArray(opts.ownedWeapons)
    ? opts.ownedWeapons
    : (isObj && Array.isArray(playerOrKey.ownedWeapons) ? playerOrKey.ownedWeapons : null);
  if (owned && owned.length > 0 && !hasExplicitWeapon && !owned.includes(equippedWeapon)) {
    return baseMoves;
  }

  const hirn = opts.hirn ?? (isObj ? (playerOrKey.hirn ?? playerOrKey.stats?.hirn) : undefined) ?? 64;
  const weaponMove = buildWeaponBattleMove(equippedWeapon, opts.weaponsCatalog || null, hirn);
  if (!weaponMove) return baseMoves;

  // Replace slot 2 (Einschüchtern) for Tobi keeping Schwitzkasten at index 1;
  // replace slot 3 (Frisbee-Wurf) for Anni keeping Hyperfokus at index 1.
  const replaceIdx = playerKey === 'mausi' ? 3 : 2;
  if (replaceIdx >= 0 && replaceIdx < baseMoves.length) {
    baseMoves[replaceIdx] = weaponMove;
  }
  return baseMoves;
}

// ---------- Party & Encounter Builders ----------

function cloneMoves(moves) {
  return (Array.isArray(moves) ? moves : []).map((m) => ({
    ...m,
    maxPp: m.maxPp || m.pp || 10,
    pp: m.pp || 10,
    type: m.isWeaponMove && m.type ? m.type : normalizeBattleType(m.type),
  }));
}

function resolveGangDef(gangCatalog, memberId) {
  if (!gangCatalog) return null;
  if (Array.isArray(gangCatalog)) {
    return gangCatalog.find((g) => g && g.id === memberId) || null;
  }
  if (typeof gangCatalog === 'object') {
    return gangCatalog[memberId] || null;
  }
  return null;
}

function isAnniPlayer(player) {
  if (!player) return false;
  const id = String(player.id || player.charId || player.characterId || '').toLowerCase();
  if (id === 'mausi' || id === 'anni') return true;
  if (id === 'prollo' || id === 'tobi') return false;
  const name = String(player.name || player.shortName || '').toLowerCase();
  return name.includes('anni') || name.includes('mausi');
}

function readPersistentHp(player, uid, maxHp) {
  const store = player?.pokemonBattleHp;
  if (!store || typeof store !== 'object' || store[uid] === undefined) {
    return maxHp;
  }
  const val = Number(store[uid]);
  if (!Number.isFinite(val)) return maxHp;
  return Math.max(0, Math.min(maxHp, Math.round(val)));
}

export function buildPlayerBattleParty(player, gangCatalog = {}, hotelBuff = null, weaponsCatalogOrOpts = null) {
  ensurePokemonState(player);
  const party = [];

  // 1. Player Fighter (Tobi / Anni)
  const anni = isAnniPlayer(player);
  const playerKey = anni ? 'mausi' : 'prollo';
  const playerName = player?.shortName || player?.name || (anni ? 'Anni' : 'Tobi');
  const pKraft = Math.max(40, Number(player?.kraft) || (anni ? 62 : 76));
  const pHirn = Math.max(30, Number(player?.hirn) || 64);
  const pLevel = Math.max(1, Math.min(20, Math.floor(Number(player?.level) || 1 + Math.floor((pKraft + pHirn - 90) / 25))));
  const pMaxHp = Math.max(95, Math.round(Number(player?.maxHp) || (anni ? 115 : 128)));
  const pUid = `player_${playerKey}`;
  const moveOpts = (weaponsCatalogOrOpts && typeof weaponsCatalogOrOpts === 'object' && (
    'weaponsCatalog' in weaponsCatalogOrOpts ||
    'equippedWeapon' in weaponsCatalogOrOpts ||
    'ownedWeapons' in weaponsCatalogOrOpts ||
    'hirn' in weaponsCatalogOrOpts
  ))
    ? { hirn: pHirn, ...weaponsCatalogOrOpts }
    : { weaponsCatalog: weaponsCatalogOrOpts || null, hirn: pHirn };

  party.push({
    uid: pUid,
    kind: 'player',
    id: playerKey,
    name: playerName,
    roleLabel: anni ? 'Anni · Kämpferin' : 'Tobi · Kämpfer',
    type: anni ? 'Psycho' : 'Kampf',
    level: pLevel,
    maxHp: pMaxHp,
    hp: readPersistentHp(player, pUid, pMaxHp),
    atk: Math.round(18 + pKraft * 0.22),
    def: Math.round(14 + pKraft * 0.14 + pHirn * 0.08),
    speed: anni ? 34 : 30,
    atkStage: 0,
    defStage: 0,
    status: null,
    statusTurns: 0,
    nextMercy1Hp: false,
    accBoost: false,
    shield: false,
    xp: 0,
    nextXp: 100,
    portraitKey: playerKey,
    spriteStyle: anni
      ? { shirt: '#f43f5e', pants: '#1e293b', skin: '#f5cba7', hair: '#451a03' }
      : { shirt: '#f59e0b', pants: '#1e293b', skin: '#eab676', hair: '#451a03' },
    moves: buildPlayerBattleMoves(player, moveOpts),
  });

  // 2. Up to 2 active Pokémon
  const activePoke = (Array.isArray(player?.activePokemon) ? player.activePokemon : [])
    .filter((pid) => Boolean(POKEMON_CATALOG[pid]))
    .slice(0, 2);

  for (const pokeId of activePoke) {
    const def = POKEMON_CATALOG[pokeId];
    const eff = getEffectivePokemonStats(player, pokeId);
    const uid = `poke_${pokeId}`;
    const pokeMaxHp = eff.hp;
    party.push({
      uid,
      kind: 'pokemon',
      id: pokeId,
      name: def.name,
      roleLabel: `Pokémon · ${def.type}`,
      type: normalizeBattleType(def.type),
      level: eff.level,
      maxHp: pokeMaxHp,
      hp: readPersistentHp(player, uid, pokeMaxHp),
      atk: eff.atk,
      def: Math.round(14 + eff.level * 1.4 + (def.hp - 85) * 0.12),
      speed: Math.round(22 + eff.range * 3 + (eff.level - 1) * 0.8),
      atkStage: 0,
      defStage: 0,
      status: null,
      statusTurns: 0,
      nextMercy1Hp: false,
      accBoost: false,
      shield: pokeId === 'schiggy',
      xp: eff.xp,
      nextXp: eff.nextXp,
      portraitKey: pokeId,
      spriteStyle: { typeColor: def.typeColor, accentColor: def.accentColor },
      moves: cloneMoves(POKEMON_MOVES[pokeId] || POKEMON_MOVES.pikachu),
    });
  }

  // 3. Up to 4 recruited Gang Members
  const rawMembers = Array.isArray(player?.gangMembers) ? player.gangMembers : [];
  const roster = (player?.gangRoster && typeof player.gangRoster === 'object') ? player.gangRoster : {};

  // Prefer activeSquad members first, then fill up to 4
  const normalizedMembers = rawMembers
    .map((entry) => {
      if (typeof entry === 'string') {
        const cat = resolveGangDef(gangCatalog, entry);
        const r = roster[entry];
        return {
          id: entry,
          ...(cat || {}),
          ...(r && typeof r === 'object' ? r : {}),
        };
      }
      if (entry && typeof entry === 'object' && entry.id) {
        const cat = resolveGangDef(gangCatalog, entry.id);
        const r = roster[entry.id];
        return {
          ...(cat || {}),
          ...(r && typeof r === 'object' ? r : {}),
          ...entry,
        };
      }
      return null;
    })
    .filter((m) => Boolean(m && m.id));

  const orderedGang = [
    ...normalizedMembers.filter((m) => m.activeSquad),
    ...normalizedMembers.filter((m) => !m.activeSquad),
  ].slice(0, 4);

  for (const gm of orderedGang) {
    const id = gm.id;
    const moves = GANG_MOVES[id] || GANG_MOVES.kneipenschlaeger;
    const gKraft = Math.max(35, Number(gm.kraft) || 65);
    const gHirn = Math.max(30, Number(gm.hirn) || 55);
    const gMaxHp = Math.max(85, Math.round(Number(gm.maxHp) || 115));
    const uid = `gang_${id}`;
    const gangType = gKraft >= 80 ? 'Kampf' : gHirn >= 80 ? 'Psycho' : 'Street';
    party.push({
      uid,
      kind: 'gang',
      id,
      name: gm.shortName || gm.name || id,
      roleLabel: 'Crew-Mitglied',
      type: gangType,
      level: Math.max(1, Math.min(15, Math.floor((gKraft + gHirn) / 28))),
      maxHp: gMaxHp,
      hp: readPersistentHp(player, uid, gMaxHp),
      atk: Math.round(14 + gKraft * 0.24),
      def: Math.round(12 + gKraft * 0.12 + gHirn * 0.1),
      speed: Math.round(20 + gHirn * 0.16),
      atkStage: 0,
      defStage: 0,
      status: null,
      statusTurns: 0,
      nextMercy1Hp: false,
      accBoost: false,
      shield: false,
      xp: 0,
      nextXp: 100,
      portraitKey: gm.portraitKey || id,
      spriteStyle: gm.spriteStyle || null,
      moves: cloneMoves(moves),
    });
  }

  // Apply active hotel wellness buff (HP & ATK multipliers)
  if (hotelBuff?.active) {
    const hpMult = Number(hotelBuff.hpMult) || 1;
    const dmgMult = Number(hotelBuff.dmgMult) || 1;
    for (const fighter of party) {
      const oldMaxHp = Math.max(1, fighter.maxHp);
      const oldHp = fighter.hp;
      const wasAlive = oldHp > 0;
      const newMaxHp = Math.max(1, Math.round(oldMaxHp * hpMult));
      const ratio = oldHp / oldMaxHp;
      let newHp = Math.round(newMaxHp * ratio);
      if (wasAlive && newHp < 1) newHp = 1;
      fighter.maxHp = newMaxHp;
      fighter.hp = Math.max(0, Math.min(newMaxHp, newHp));
      fighter.atk = Math.max(1, Math.round(fighter.atk * dmgMult));
    }
  }

  // Ensure at least 1 living fighter
  const hasAlive = party.some((f) => f.hp > 0);
  if (!hasAlive && party.length > 0) {
    party[0].hp = Math.max(1, Math.round(party[0].maxHp * 0.25));
  }

  return party;
}

function buildEnemyPokemonFighter(pokeId, level, suffix = '') {
  const def = POKEMON_CATALOG[pokeId] || POKEMON_CATALOG.pikachu;
  const safeLv = Math.max(1, Math.min(15, Math.floor(Number(level) || 2)));
  const maxHp = def.hp + (safeLv - 1) * 5;
  const atk = def.atk + (safeLv - 1) * 2;
  return {
    uid: `enemy_${def.id}${suffix}`,
    kind: 'pokemon',
    id: def.id,
    name: def.name,
    roleLabel: `Wildes Pokémon · ${def.type}`,
    type: normalizeBattleType(def.type),
    level: safeLv,
    maxHp,
    hp: maxHp,
    atk,
    def: Math.round(13 + safeLv * 1.3 + (def.hp - 85) * 0.1),
    speed: Math.round(20 + def.range * 2.8 + (safeLv - 1) * 0.8),
    atkStage: 0,
    defStage: 0,
    status: null,
    statusTurns: 0,
    nextMercy1Hp: false,
    accBoost: false,
    shield: false,
    xp: 0,
    nextXp: 100,
    portraitKey: def.id,
    spriteStyle: { typeColor: def.typeColor, accentColor: def.accentColor },
    moves: cloneMoves(POKEMON_MOVES[def.id] || POKEMON_MOVES.pikachu),
  };
}

export function buildEnemyEncounter({
  mode = 'wild',
  pokeId = 'pikachu',
  biome = 'park',
  faction = 'police',
  severity = 2,
  enemyCount,
  playerLevel = 3,
  weaponsCatalog = null,
  forceJackpot = false,
  title = '',
} = {}) {
  const safeLv = Math.max(1, Math.min(15, Math.floor(Number(playerLevel) || 3)));

  if (mode === 'gang_battle') {
    const normFaction = normalizeFactionId(faction);
    const profile = FACTION_GBA_PROFILES[normFaction];
    const meta = FACTION_META[normFaction] || FACTION_META.police;
    const safeSeverity = Math.max(1, Math.min(5, Math.floor(Number(severity) || 2)));
    const count = Math.max(
      2,
      Math.min(
        4,
        Number.isFinite(enemyCount)
          ? Math.floor(enemyCount)
          : (2 + Math.floor(safeSeverity * 0.65))
      )
    );
    const baseMoves = FACTION_GBA_MOVES[normFaction] || FACTION_GBA_MOVES.police;
    const enemies = [];

    for (let i = 0; i < count; i += 1) {
      // Optional 22% chance for slot 1 to be a trainer-owned faction mascot Pokémon
      const spawnMascot = count >= 3 && i === 1 && !forceJackpot && Math.random() < 0.22;
      if (spawnMascot) {
        const pool = Array.isArray(profile.mascotPool) && profile.mascotPool.length > 0
          ? profile.mascotPool
          : ['pikachu'];
        const mascotId = pool[Math.floor(Math.random() * pool.length)];
        const mascotLv = Math.max(1, Math.min(15, safeLv + (safeSeverity >= 4 ? 1 : 0)));
        const mascot = buildEnemyPokemonFighter(mascotId, mascotLv, `_gang_${i}`);
        mascot.uid = `enemy_gang_${i}`;
        mascot.faction = normFaction;
        mascot.isTrainerOwned = true;
        mascot.roleLabel = `${profile.shortLabel}-Maskottchen`;
        mascot.pokeballGagLine = 'Gehört einer Bande – Pokéball prallt ab!';
        mascot.isJackpot = false;
        mascot.jackpotTitle = null;
        mascot.weaponId = null;
        mascot.bonusCash = 0;
        enemies.push(mascot);
        continue;
      }

      const loadout = rollEnemyLoadout(
        normFaction,
        safeSeverity,
        weaponsCatalog,
        Boolean(forceJackpot && i === count - 1)
      );
      const isJackpot = Boolean(loadout.isJackpot);
      const level = Math.max(
        1,
        Math.min(15, safeLv + (isJackpot ? 1 : 0) + (safeSeverity >= 4 ? 1 : 0) - (i === 0 && count >= 3 ? 1 : 0))
      );
      const maxHp = Math.round(74 + level * 9 + safeSeverity * 10 + (isJackpot ? 38 : 0) + (i === count - 1 ? 8 : 0));
      const atk = Math.round(16 + level * 2.4 + safeSeverity * 2.2 + (isJackpot ? 8 : 0));
      const def = Math.round(12 + level * 1.6 + safeSeverity * 1.5 + (isJackpot ? 5 : 0));
      const speed = Math.round(19 + (loadout.hirn || 40) * 0.16 + level * 0.6);

      const moves = cloneMoves(baseMoves);
      if (isJackpot && JACKPOT_WEAPON_MOVES[loadout.weaponId]) {
        const jpRaw = JACKPOT_WEAPON_MOVES[loadout.weaponId];
        const hirnVal = Number.isFinite(loadout.hirn) ? loadout.hirn : 50;
        const hirnFactor = Math.max(0.55, Math.min(1.05, 0.52 + (hirnVal / 100) * 0.58));
        const scaledAcc = Math.max(0.38, Math.min(0.96, Number(((jpRaw.accuracy ?? 0.85) * hirnFactor).toFixed(2))));
        const jpClone = cloneMoves([{ ...jpRaw, accuracy: scaledAcc }])[0];
        if (moves.length >= 4) {
          moves[3] = jpClone;
        } else {
          moves.push(jpClone);
        }
      }

      enemies.push({
        uid: `enemy_gang_${i}`,
        kind: 'faction_human',
        id: `${normFaction}_${i}`,
        faction: normFaction,
        archetype: profile.archetype,
        name: loadout.name || meta.shortLabel,
        roleLabel: isJackpot ? (loadout.jackpotTitle || 'JACKPOT-GEGNER!') : profile.shortLabel,
        type: profile.type,
        level,
        maxHp,
        hp: maxHp,
        atk,
        def,
        speed,
        hirn: loadout.hirn,
        isJackpot,
        jackpotTitle: loadout.jackpotTitle || null,
        weaponId: loadout.weaponId || null,
        bonusCash: loadout.bonusCash || 0,
        pokeballGagLine: profile.pokeballGagLine,
        portraitKey: profile.portraitKey,
        streetPortraitKey: profile.streetPortraitKey,
        spriteStyle: profile.spriteStyle,
        atkStage: 0,
        defStage: 0,
        status: null,
        statusTurns: 0,
        nextMercy1Hp: false,
        accBoost: false,
        shield: false,
        xp: 0,
        nextXp: 100,
        moves,
      });
    }

    const jackpotEnemies = enemies.filter((e) => e.isJackpot);
    const trainerTitle = profile.trainerTitle || meta.label;
    return {
      encounterName: title || trainerTitle,
      trainerName: trainerTitle,
      faction: normFaction,
      jackpotEnemies,
      enemies,
    };
  }

  if (mode === 'trainer') {
    const pool = [...POKEMON_ORDER];
    const idx1 = Math.floor(Math.random() * pool.length);
    const id1 = pool.splice(idx1, 1)[0];
    const idx2 = Math.floor(Math.random() * pool.length);
    const id2 = pool[idx2];
    const e1 = buildEnemyPokemonFighter(id1, Math.max(1, safeLv - 1), '_1');
    const e2 = buildEnemyPokemonFighter(id2, safeLv, '_2');
    e1.roleLabel = `Team Rocket · ${POKEMON_CATALOG[id1].type}`;
    e2.roleLabel = `Team Rocket · ${POKEMON_CATALOG[id2].type}`;
    return {
      encounterName: 'Team-Rocket-Duo',
      trainerName: 'Team Rocket',
      enemies: [e1, e2],
    };
  }

  const resolvedId = POKEMON_CATALOG[pokeId]
    ? pokeId
    : (POKEMON_ORDER.find((id) => POKEMON_CATALOG[id].biomes.includes(biome)) || 'pikachu');
  const wildLv = Math.max(1, Math.min(15, safeLv + (Math.random() < 0.35 ? 1 : -1)));
  const wildFighter = buildEnemyPokemonFighter(resolvedId, Math.max(1, wildLv));
  return {
    encounterName: `Wildes ${wildFighter.name}`,
    trainerName: null,
    enemies: [wildFighter],
  };
}
