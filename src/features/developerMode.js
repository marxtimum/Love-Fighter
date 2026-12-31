// Project Love Fighter v4.0.0 — Entwickler-Modus / Developer Test Center (Honey After-Rain Edition)
// Neo-Retro Pop-Art modal for testing all 46+ minigames & Tobi/Anni endboss editions,
// live Honey-After-Rain 3D graphics presets/sliders, 3D models & teleporter, windows, and cheats.
// 100% keyboard (1-4, Tab, Arrows/WASD, Enter, ESC/F9) + mouse operable.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  VEHICLE_ORDER,
  VEHICLE_REGISTRY,
  resolveValidVehicleId,
} from '../core/vehicleRegistry.js';
import {
  loadVehicleBundle,
  instantiateVehicle3D,
} from '../world/vehicleModelLoader3D.js';
import {
  applyPalworldCharacterShader,
  CAR_MODEL_CONFIGS,
  NPC_MODEL_CONFIGS,
} from '../world/overworld3D.js';
import {
  POKEMON_ORDER,
  POKEMON_CATALOG,
  addCaughtPokemon,
  awardShinyPokemon,
  ensurePokemonState,
  isPokemonShiny,
} from '../core/pokemonSystem.js';
import { GANG_CATALOG, ensureGangRoster, hireGangMember } from './gangCatalog.js';
import { FULL_WEAPON_ORDER, NEW_WEAPONS } from './weaponsCatalog.js';
import { TUM_LOGIC_VARIANTS } from './tumLogicGames.js';
import { WAVE4_WIMMEL_VARIATIONS } from './wave4GiftsAndWimmel.js';

// Vite-safe optional loader for npcCharacters3D.js (succeeds cleanly before or after Subagent 2 lands)
const OPTIONAL_NPC_MODULES =
  typeof import.meta !== 'undefined' && typeof import.meta.glob === 'function'
    ? import.meta.glob('../world/npcCharacters3D.js')
    : {};

const INK_HEX = 0x090d16;
const BACKDROP_ID = 'plf-dev-backdrop';
const MODAL_ID = 'plf-dev-modal';
const STYLE_ID = 'plf-dev-mode-styles';
const CANVAS_ID = 'plf-dev-3d-canvas';

const TAB_ORDER = ['minigames', 'models', 'windows', 'cheats'];
const TAB_META = {
  minigames: { label: '🎮 Minispiele', key: '1' },
  models: { label: '🧊 3D-Modelle & Welt', key: '2' },
  windows: { label: '🪟 Eingabefenster & Menüs', key: '3' },
  cheats: { label: '⚡ Cheats & Status', key: '4' },
};

const MINIGAME_CATEGORIES = [
  'Alle',
  'Kampf & Gang',
  'Pokémon & GBA',
  'Heist & Einbruch',
  'Arcade & Retro',
  'TUM & Rätsel',
  'Trips & Lifestyle',
  'Endbosse',
];

const GANG_FACTIONS = [
  { id: 'trump_gang', label: '🇺🇸 Trump-Gang' },
  { id: 'bloods', label: '🔴 Bloods' },
  { id: 'afd', label: '🔵 AfD-Gang' },
  { id: 'nazi', label: '⚫ Neo-Nazi-Gang' },
  { id: 'polizei', label: '🚓 Polizei' },
  { id: 'oma', label: '👵 Oma-Squad' },
  { id: 'tuersteher', label: '🚪 Türsteher' },
];

const BURGLARY_MODES = [
  { id: 'stealth_cones', label: 'Schleichen · Sichtkegel' },
  { id: 'apartment_search', label: 'Wohnung durchsuchen' },
  { id: 'sokoban_heist', label: 'Tresor-Sokoban' },
];

const HIJACK_VEHICLES = VEHICLE_ORDER.map((id) => ({
  id,
  label: VEHICLE_REGISTRY[id].name,
}));

const PINBALL_SCENARIOS = [
  { id: 'mediamarkt_8bit', label: 'MediaMarkt 8-Bit' },
  { id: 'oktoberfest', label: 'Oktoberfest Wiesn' },
  { id: 'praia_neon', label: 'Praia Neon' },
];

const POOL_SCENARIOS = [
  { id: 'hafen_kneipe', label: 'Hafen-Kneipe' },
  { id: 'sendling_bar', label: 'Sendling Billard' },
  { id: 'strand_club', label: 'Strand-Club' },
];

const PIPE_HOSTS = [
  { id: 'christiane', label: 'Christiane · Heidelberg' },
  { id: 'monika', label: 'Monika · Allhartsmais' },
];

const BLUETEN_VARIANTS = [
  { id: 'print', label: '🖨️ Blüten drucken' },
  { id: 'launder', label: '🧼 Heißes Geld waschen' },
];

const PATRICK_COURSES = [
  { id: 0, label: 'Kurs 1 · Eicher-Wiesen-Sprint' },
  { id: 1, label: 'Kurs 2 · Scheunen-Dächer-Hüpfen' },
  { id: 2, label: 'Kurs 3 · Allhartsmais-Gipfelsturm' },
];

const PICKPOCKET_LOCS = [
  'Oktoberfest-Festzelt',
  'Sendlinger Tor',
  'Hauptbahnhof Gleis 1',
  'Praia do Barranco Strand',
];

const LEGACY_WEAPON_LABELS = {
  faust: '👊 Faust',
  schlagring: '🥊 Schlagring',
  paintball: '🎨 Paintball-Markierer',
  verbogene_schrotflinte: '🪃 Verbogene Schrotflinte',
  pistole: '🔫 Pistole',
  pump_schrotflinte: '🔫 Pump-Schrotflinte',
  jagd_schrotflinte: '🔫 Jagd-Schrotflinte',
  sturmgewehr: '🪖 Sturmgewehr',
  gewehr: '🎯 Scharfschützengewehr',
};

const TOP_CREW_IDS = ['dark_magician_girl', 'yugi_muto', 'stewie_griffin', 'peter_griffin', 'harley_quinn', 'john_wick'];

const HIGHLIGHT_POKEMON = new Set(['brian_griffin', 'spongebob', 'die_maus', 'saskia', 'mew']);

const TELEPORT_PRESETS = [
  { id: 'sendling', label: 'Almbachstraße 14', emoji: '🏠', wx: 9.5, wy: 7.5, heading: 0 },
  { id: 'ganswoanders', label: 'Ganswoanders Hexenhaus', emoji: '🧙‍♀️', buildingMatch: ['cafe_schwabing', 'ganswoanders'], fallback: { wx: 17.5, wy: 4.5, heading: 0 } },
  { id: 'pokecenter', label: 'Pokécenter / Krankenhaus', emoji: '🏥', buildingMatch: ['pokecenter'], fallback: { wx: 12.15, wy: 5.7, heading: 0 } },
  { id: 'kredithai_2', label: 'Kreditstube West', emoji: '💸', buildingMatch: ['kredithai_2'], fallback: { wx: 6.45, wy: 14.7, heading: 0 } },
  { id: 'heidelberg', label: 'Heidelberg · Christiane', emoji: '🌿', wx: 2.2, wy: 5.5, heading: 0 },
  { id: 'isar_bridge', label: 'Isar-Brücke', emoji: '🌉', wx: 21.5, wy: 7.5, heading: 0 },
  { id: 'praia', label: 'Praia do Barranco Küste', emoji: '🏖️', wx: 18.5, wy: 19.5, heading: 0 },
  { id: 'oktoberfest', label: 'Oktoberfest & Park', emoji: '🎡', wx: 12.5, wy: 11.5, heading: 0 },
  { id: 'tum_mcfit', label: 'TUM / McFit', emoji: '🎓', wx: 13.5, wy: 5.5, heading: 0 },
  { id: 'hafen', label: 'Hafen & Schmuggel', emoji: '⚓', wx: 25.5, wy: 11.5, heading: 0 },
  { id: 'helmut_huette', label: 'IKEA-Filiale · Helmut', emoji: '🛒', buildingMatch: ['helmut_huette', 'ikea'], fallback: { wx: 3.1, wy: 17.6, heading: 0 } },
  { id: 'werner_hof', label: 'Werners Hof · Allhartsmais', emoji: '📡', buildingMatch: ['werner_hof', 'werner'], fallback: { wx: 26.5, wy: 2.5, heading: Math.PI } },
];

const MODEL_CATALOG = [
  {
    id: 'tobi',
    kind: 'hero',
    heroKey: 'tobi',
    label: '🧑 Tobi · Streetwear',
    accent: '#f59e0b',
    pathLabel: './assets/models/tobi_idle.glb (+ walk/run)',
    idleUrl: './assets/models/tobi_idle.glb',
    walkUrl: './assets/models/tobi_walk.glb',
    runUrl: './assets/models/tobi_run.glb',
    staticUrl: './assets/models/tobi.glb',
    targetH: 3.7,
    forwardOffsetY: 0,
  },
  {
    id: 'tobi_casual_leather',
    kind: 'hero',
    heroKey: 'tobi_casual_leather',
    label: '🧥 Tobi · Lederjacke',
    accent: '#d97706',
    pathLabel: './assets/models/tobi_casual_leather.glb',
    idleUrl: './assets/models/tobi_casual_leather_idle.glb',
    walkUrl: './assets/models/tobi_casual_leather_walk.glb',
    runUrl: './assets/models/tobi_casual_leather_walk.glb',
    staticUrl: './assets/models/tobi_casual_leather.glb',
    targetH: 3.7,
    forwardOffsetY: 0,
  },
  {
    id: 'tobi_sport_mcfit',
    kind: 'hero',
    heroKey: 'tobi_sport_mcfit',
    label: '💪 Tobi · Sport',
    accent: '#22c55e',
    pathLabel: './assets/models/tobi_sport_mcfit.glb',
    idleUrl: './assets/models/tobi_sport_mcfit_idle.glb',
    walkUrl: './assets/models/tobi_sport_mcfit_walk.glb',
    runUrl: './assets/models/tobi_sport_mcfit_walk.glb',
    staticUrl: './assets/models/tobi_sport_mcfit.glb',
    targetH: 3.7,
    forwardOffsetY: 0,
  },
  {
    id: 'tobi_date_sexy',
    kind: 'hero',
    heroKey: 'tobi_date_sexy',
    label: '🖤 Tobi · Date',
    accent: '#a855f7',
    pathLabel: './assets/models/tobi_date_sexy.glb',
    idleUrl: './assets/models/tobi_date_sexy_idle.glb',
    walkUrl: './assets/models/tobi_date_sexy_walk.glb',
    runUrl: './assets/models/tobi_date_sexy_walk.glb',
    staticUrl: './assets/models/tobi_date_sexy.glb',
    targetH: 3.7,
    forwardOffsetY: 0,
  },
  {
    id: 'anni',
    kind: 'hero',
    heroKey: 'anni',
    label: '👩 Anni · Streetwear',
    accent: '#ec4899',
    pathLabel: './assets/models/anni_idle.glb (+ walk/run)',
    idleUrl: './assets/models/anni_idle.glb',
    walkUrl: './assets/models/anni_walk.glb',
    runUrl: './assets/models/anni_run.glb',
    staticUrl: './assets/models/anni.glb',
    targetH: 3.54,
    forwardOffsetY: 0,
  },
  {
    id: 'anni_sport_mcfit',
    kind: 'hero',
    heroKey: 'anni_sport_mcfit',
    label: '🏃‍♀️ Anni · Sport',
    accent: '#38bdf8',
    pathLabel: './assets/models/anni_sport_mcfit.glb',
    idleUrl: './assets/models/anni_sport_mcfit_idle.glb',
    walkUrl: './assets/models/anni_sport_mcfit_walk.glb',
    runUrl: './assets/models/anni_sport_mcfit_walk.glb',
    staticUrl: './assets/models/anni_sport_mcfit.glb',
    targetH: 3.54,
    forwardOffsetY: 0,
  },
  {
    id: 'anni_date_sexy',
    kind: 'hero',
    heroKey: 'anni_date_sexy',
    label: '💋 Anni · Sexy Abend',
    accent: '#e11d48',
    pathLabel: './assets/models/anni_date_sexy.glb',
    idleUrl: './assets/models/anni_date_sexy_idle.glb',
    walkUrl: './assets/models/anni_date_sexy_walk.glb',
    runUrl: './assets/models/anni_date_sexy_walk.glb',
    staticUrl: './assets/models/anni_date_sexy.glb',
    targetH: 3.54,
    forwardOffsetY: 0,
  },
  {
    id: 'npc_dark_magician_girl',
    kind: 'hero',
    heroKey: 'npc_dark_magician_girl',
    label: '🪄 Dunkles Magier-Mädchen',
    accent: '#f472b6',
    pathLabel: './assets/models/npcs/npc_dark_magician_girl_idle.glb',
    idleUrl: './assets/models/npcs/npc_dark_magician_girl_idle.glb',
    walkUrl: './assets/models/npcs/npc_dark_magician_girl_walk.glb',
    runUrl: './assets/models/npcs/npc_dark_magician_girl_walk.glb',
    staticUrl: './assets/models/npcs/npc_dark_magician_girl_idle.glb',
    targetH: 3.54,
    forwardOffsetY: 0,
  },
  {
    id: 'npc_yugi_muto',
    kind: 'hero',
    heroKey: 'npc_yugi_muto',
    label: '🃏 Yugi Muto',
    accent: '#a855f7',
    pathLabel: './assets/models/npcs/npc_yugi_muto_idle.glb',
    idleUrl: './assets/models/npcs/npc_yugi_muto_idle.glb',
    walkUrl: './assets/models/npcs/npc_yugi_muto_walk.glb',
    runUrl: './assets/models/npcs/npc_yugi_muto_walk.glb',
    staticUrl: './assets/models/npcs/npc_yugi_muto_idle.glb',
    targetH: 3.52,
    forwardOffsetY: 0,
  },
  {
    id: 'npc_stewie_griffin',
    kind: 'hero',
    heroKey: 'npc_stewie_griffin',
    label: '🔫 Stewie Griffin',
    accent: '#ef4444',
    pathLabel: './assets/models/npcs/npc_stewie_griffin_idle.glb',
    idleUrl: './assets/models/npcs/npc_stewie_griffin_idle.glb',
    walkUrl: './assets/models/npcs/npc_stewie_griffin_walk.glb',
    runUrl: './assets/models/npcs/npc_stewie_griffin_walk.glb',
    staticUrl: './assets/models/npcs/npc_stewie_griffin_idle.glb',
    targetH: 2.65,
    forwardOffsetY: 0,
  },
  {
    id: 'npc_peter_griffin',
    kind: 'hero',
    heroKey: 'npc_peter_griffin',
    label: '🍺 Peter Griffin',
    accent: '#22c55e',
    pathLabel: './assets/models/npcs/npc_peter_griffin_idle.glb',
    idleUrl: './assets/models/npcs/npc_peter_griffin_idle.glb',
    walkUrl: './assets/models/npcs/npc_peter_griffin_walk.glb',
    runUrl: './assets/models/npcs/npc_peter_griffin_walk.glb',
    staticUrl: './assets/models/npcs/npc_peter_griffin_idle.glb',
    targetH: 3.7,
    forwardOffsetY: 0,
  },
  {
    id: 'npc_trump',
    kind: 'hero',
    heroKey: 'npc_trump',
    label: '🟧 Trump · 3D',
    accent: '#fb923c',
    pathLabel: './assets/models/npcs/npc_trump_idle.glb (+ walk)',
    idleUrl: './assets/models/npcs/npc_trump_idle.glb',
    walkUrl: './assets/models/npcs/npc_trump_walk.glb',
    runUrl: './assets/models/npcs/npc_trump_walk.glb',
    staticUrl: './assets/models/npcs/npc_trump_idle.glb',
    targetH: 3.72,
    forwardOffsetY: 0,
  },
  {
    id: 'npc_polizei',
    kind: 'hero',
    heroKey: 'npc_polizei',
    label: '🚓 Polizei · 3D',
    accent: '#60a5fa',
    pathLabel: './assets/models/npcs/npc_polizei_idle.glb (+ walk)',
    idleUrl: './assets/models/npcs/npc_polizei_idle.glb',
    walkUrl: './assets/models/npcs/npc_polizei_walk.glb',
    runUrl: './assets/models/npcs/npc_polizei_walk.glb',
    staticUrl: './assets/models/npcs/npc_polizei_idle.glb',
    targetH: 3.65,
    forwardOffsetY: 0,
  },
  {
    id: 'npc_oma',
    kind: 'hero',
    heroKey: 'npc_oma',
    label: '👵 Oma · 3D',
    accent: '#f472b6',
    pathLabel: './assets/models/npcs/npc_oma_idle.glb (+ walk)',
    idleUrl: './assets/models/npcs/npc_oma_idle.glb',
    walkUrl: './assets/models/npcs/npc_oma_walk.glb',
    runUrl: './assets/models/npcs/npc_oma_walk.glb',
    staticUrl: './assets/models/npcs/npc_oma_idle.glb',
    targetH: 3.35,
    forwardOffsetY: 0,
  },
  {
    id: 'npc_bloods',
    kind: 'hero',
    heroKey: 'npc_bloods',
    label: '🟥 Bloods · 3D',
    accent: '#ef4444',
    pathLabel: './assets/models/npcs/npc_bloods_idle.glb (+ walk)',
    idleUrl: './assets/models/npcs/npc_bloods_idle.glb',
    walkUrl: './assets/models/npcs/npc_bloods_walk.glb',
    runUrl: './assets/models/npcs/npc_bloods_walk.glb',
    staticUrl: './assets/models/npcs/npc_bloods_idle.glb',
    targetH: 3.66,
    forwardOffsetY: 0,
  },
  {
    id: 'npc_afd',
    kind: 'hero',
    heroKey: 'npc_afd',
    label: '🔵 Wutbürger · 3D',
    accent: '#38bdf8',
    pathLabel: './assets/models/npcs/npc_afd_idle.glb (+ walk)',
    idleUrl: './assets/models/npcs/npc_afd_idle.glb',
    walkUrl: './assets/models/npcs/npc_afd_walk.glb',
    runUrl: './assets/models/npcs/npc_afd_walk.glb',
    staticUrl: './assets/models/npcs/npc_afd_idle.glb',
    targetH: 3.60,
    forwardOffsetY: 0,
  },
  {
    id: 'npc_skinhead',
    kind: 'hero',
    heroKey: 'npc_skinhead',
    label: '🥾 Rowdy · 3D',
    accent: '#d97706',
    pathLabel: './assets/models/npcs/npc_skinhead_idle.glb (+ walk)',
    idleUrl: './assets/models/npcs/npc_skinhead_idle.glb',
    walkUrl: './assets/models/npcs/npc_skinhead_walk.glb',
    runUrl: './assets/models/npcs/npc_skinhead_walk.glb',
    staticUrl: './assets/models/npcs/npc_skinhead_idle.glb',
    targetH: 3.68,
    forwardOffsetY: 0,
  },
  {
    id: 'npc_citizen',
    kind: 'hero',
    heroKey: 'npc_citizen',
    label: '🚶 Passant · 3D',
    accent: '#10b981',
    pathLabel: './assets/models/npcs/npc_citizen_idle.glb (+ walk)',
    idleUrl: './assets/models/npcs/npc_citizen_idle.glb',
    walkUrl: './assets/models/npcs/npc_citizen_walk.glb',
    runUrl: './assets/models/npcs/npc_citizen_walk.glb',
    staticUrl: './assets/models/npcs/npc_citizen_idle.glb',
    targetH: 3.55,
    forwardOffsetY: 0,
  },
  ...VEHICLE_ORDER.map((carId) => {
    const v = VEHICLE_REGISTRY[carId];
    return {
      id: `${carId}_glb`,
      kind: 'glb_car',
      carId,
      label: `${v.emoji} ${v.shortName}`,
      accent: v.bodyColor,
      pathLabel: v.url,
      glbUrl: v.url,
      spec: { bodyColor: v.bodyColor, accentColor: v.accentColor },
      targetLen: v.targetLength,
    };
  }),
];

// Persistent session UI state across reopen cycles (e.g. return-after-minigame)
const sessionState = {
  activeTab: 'minigames',
  search: '',
  category: 'Alle',
  twoPlayer: false,
  returnAfterGame: true,
  selectedPokemon: 'pikachu',
  selectedGbaFaction: 'trump_gang',
  selectedGridFaction: 'bloods',
  selectedPoliceFaction: 'oma',
  selectedPoliceSev: 2,
  selectedBurglaryMode: 'stealth_cones',
  selectedBurglaryTier: 1,
  selectedTumVariant: 0,
  selectedBluetenVariant: 'print',
  selectedPatrickCourse: 0,
  selectedFotoalbumIdx: 1,
  selectedWimmelScenario: 'wimmel_v4_festival_soso',
  wormsArmed: true,
  razziaPanic: true,
  selectedHijackVehicle: 'porsche_gt3_rs',
  selectedCarHeistVehicle: 'suzuki_carry',
  selectedPinballScenario: 'mediamarkt_8bit',
  selectedPoolScenario: 'hafen_kneipe',
  selectedPipeHost: 'christiane',
  selectedPickpocketLoc: 'Oktoberfest-Festzelt',
  selectedModelId: 'tobi',
  selectedAnim: 'idle',
  cameraPreset: 'auto',
  wireframe: false,
  teleportCamera: 'chase3d',
  teleportVehicle: 'foot',
  selectedHouseIdx: 0,
  selectedBribeBuilding: 'bank',
  selectedStreetGang: 'street_trump',
  selectedKeybindGame: 'little_fighter',
  buildingFilter: '',
  selectedWeaponId: 'railgun',
  selectedCheatVehicle: 'porsche_gt3_rs',
};

let activeModalHandle = null;
let returnObserver = null;
let returnReopenTimer = null;
let lastDeps = {};

function escapeHtml(raw) {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getApi(deps) {
  return deps?.api || (typeof window !== 'undefined' ? window.__PLF_API__ : null) || {};
}

function getGameState(deps) {
  if (typeof deps?.getGameState === 'function') return deps.getGameState();
  if (typeof deps?.getState === 'function') return deps.getState();
  if (deps?.gameState) return deps.gameState;
  if (typeof window !== 'undefined' && typeof window.__PLF_API__?.getState === 'function') {
    return window.__PLF_API__.getState();
  }
  return null;
}

function getActivePlayer(deps) {
  if (typeof deps?.getActivePlayer === 'function') {
    const p = deps.getActivePlayer();
    if (p) return p;
  }
  const gs = getGameState(deps);
  if (gs?.players?.length) {
    return gs.players[gs.activePlayerIndex ?? 0] || gs.players[0];
  }
  return null;
}

function getBuildingsList(deps) {
  try {
    if (typeof deps?.getBuildings === 'function') {
      const list = deps.getBuildings();
      if (Array.isArray(list) && list.length > 0) return list;
    }
    const api = getApi(deps);
    const manifest = api.getFrozenMapManifest?.();
    if (Array.isArray(manifest?.buildings) && manifest.buildings.length > 0) return manifest.buildings;
    if (Array.isArray(manifest?.landmarks) && manifest.landmarks.length > 0) return manifest.landmarks;
    const mapInfo = api.getMapInfo?.();
    if (mapInfo && typeof mapInfo === 'object') {
      return Object.values(mapInfo).filter((v) => v && typeof v === 'object' && v.id);
    }
  } catch {
    // Ignore lookup failures
  }
  return [];
}

function getWeaponsCatalog(deps) {
  const fromDeps = typeof deps?.getWeapons === 'function' ? deps.getWeapons() : null;
  if (fromDeps && typeof fromDeps === 'object') {
    if (Array.isArray(fromDeps)) {
      return fromDeps.map((w) =>
        typeof w === 'string'
          ? { id: w, label: NEW_WEAPONS[w]?.name || LEGACY_WEAPON_LABELS[w] || w }
          : { id: w.id, label: `${w.emoji || '⚔️'} ${w.shortName || w.name || w.id}` }
      );
    }
    return Object.keys(fromDeps).map((id) => {
      const w = fromDeps[id];
      return {
        id,
        label: `${w?.emoji || '⚔️'} ${w?.shortName || w?.name || LEGACY_WEAPON_LABELS[id] || id}`,
      };
    });
  }
  return FULL_WEAPON_ORDER.map((id) => {
    const nw = NEW_WEAPONS[id];
    const label = nw ? `${nw.emoji} ${nw.shortName}` : LEGACY_WEAPON_LABELS[id] || id;
    return { id, label };
  });
}

function syncHud(deps) {
  try {
    deps?.onHudSync?.();
  } catch {
    // Ignore sync errors
  }
}

function clearReturnWatcher() {
  if (returnReopenTimer) {
    clearTimeout(returnReopenTimer);
    returnReopenTimer = null;
  }
  if (returnObserver) {
    try {
      returnObserver.disconnect();
    } catch {
      // Ignore
    }
    returnObserver = null;
  }
}

function isAnyGameModalActive() {
  const mb = document.querySelector('#modal-backdrop');
  if (mb && !mb.classList.contains('hidden') && mb.children.length > 0) return true;
  return Boolean(document.querySelector('#plf-modal-backdrop'));
}

function armReturnToDevWatcher(deps) {
  clearReturnWatcher();
  if (!sessionState.returnAfterGame || typeof MutationObserver === 'undefined') return;

  let sawGameModal = isAnyGameModalActive();
  const startTime = Date.now();

  returnObserver = new MutationObserver(() => {
    const hasModal = isAnyGameModalActive();
    if (hasModal) {
      sawGameModal = true;
      return;
    }
    if (sawGameModal && !hasModal) {
      clearReturnWatcher();
      returnReopenTimer = setTimeout(() => {
        if (!document.querySelector(`#${BACKDROP_ID}`) && !isAnyGameModalActive()) {
          openDeveloperModeModal(deps);
        }
      }, 140);
    } else if (Date.now() - startTime > 30000 && !sawGameModal) {
      clearReturnWatcher();
    }
  });

  returnObserver.observe(document.body, { childList: true, subtree: false });
  const mb = document.querySelector('#modal-backdrop');
  if (mb) {
    returnObserver.observe(mb, { attributes: true, attributeFilter: ['class'], childList: true });
  }
}

function ensureStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    #${BACKDROP_ID} {
      position: fixed;
      inset: 0;
      z-index: 10080;
      background: rgba(9, 13, 22, 0.90);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 14px;
      box-sizing: border-box;
      overscroll-behavior: contain;
      font-family: 'Space Grotesk', system-ui, -apple-system, sans-serif;
    }
    #${MODAL_ID} {
      width: min(1160px, 97vw);
      height: min(820px, 94vh);
      display: flex;
      flex-direction: column;
      background: linear-gradient(180deg, #0f172a 0%, #131c31 100%);
      border: 4px solid #090d16;
      border-radius: 18px;
      box-shadow: 9px 9px 0 #090d16;
      overscroll-behavior: contain;
      overflow: hidden;
      color: #f8fafc;
      box-sizing: border-box;
    }
    #${MODAL_ID} * { box-sizing: border-box; }
    .plf-dev-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 18px;
      background-color: #fde047;
      background-image:
        radial-gradient(rgba(9, 13, 22, 0.18) 1.3px, transparent 1.3px),
        linear-gradient(105deg, rgba(255,255,255,0.3) 0%, rgba(255,255,255,0) 58%);
      background-size: 7px 7px, 100% 100%;
      border-bottom: 4px solid #090d16;
      color: #090d16;
      flex-shrink: 0;
    }
    .plf-dev-title {
      font-family: 'Bangers', 'Impact', 'Arial Black', sans-serif;
      font-size: 27px;
      letter-spacing: 0.05em;
      line-height: 1;
      color: #090d16;
      text-shadow: 2px 2px 0 rgba(255, 255, 255, 0.65);
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .plf-dev-ver-badge {
      font-family: 'Space Grotesk', sans-serif;
      font-size: 11px;
      font-weight: 900;
      padding: 2px 8px;
      border-radius: 999px;
      background: #090d16;
      color: #fde047;
      letter-spacing: 0.04em;
      text-shadow: none;
    }
    .plf-dev-subtitle {
      font-size: 12px;
      font-weight: 700;
      color: rgba(9, 13, 22, 0.82);
      margin-top: 2px;
    }
    .plf-dev-btn {
      font-family: 'Space Grotesk', system-ui, sans-serif;
      font-weight: 800;
      font-size: 12.5px;
      padding: 7px 12px;
      border-radius: 10px;
      border: 2.5px solid #090d16;
      box-shadow: 3px 3px 0 #090d16;
      background: #1e293b;
      color: #f8fafc;
      cursor: pointer;
      transition: transform 0.08s ease, background 0.12s ease, box-shadow 0.08s ease;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      white-space: nowrap;
    }
    .plf-dev-btn:hover {
      background: #334155;
      transform: translate(-1px, -1px);
      box-shadow: 4px 4px 0 #090d16;
    }
    .plf-dev-btn:active {
      transform: translate(1px, 1px);
      box-shadow: 1px 1px 0 #090d16;
    }
    .plf-dev-btn-amber {
      background: #fde047;
      color: #090d16;
    }
    .plf-dev-btn-amber:hover { background: #fef08a; }
    .plf-dev-btn-emerald {
      background: #10b981;
      color: #052e16;
    }
    .plf-dev-btn-emerald:hover { background: #34d399; }
    .plf-dev-btn-sky {
      background: #38bdf8;
      color: #082f49;
    }
    .plf-dev-btn-sky:hover { background: #7dd3fc; }
    .plf-dev-btn-rose {
      background: #fb7185;
      color: #4c0519;
    }
    .plf-dev-btn-rose:hover { background: #fda4af; }
    .plf-dev-btn-purple {
      background: #c084fc;
      color: #2e1065;
    }
    .plf-dev-btn-purple:hover { background: #d8b4fe; }
    .plf-dev-btn.is-active {
      background: #fde047;
      color: #090d16;
      border-color: #090d16;
    }
    .plf-dev-tabs {
      display: flex;
      gap: 8px;
      padding: 10px 16px;
      background: #090d16;
      border-bottom: 3px solid #1e293b;
      flex-wrap: wrap;
      align-items: center;
      flex-shrink: 0;
    }
    .plf-dev-tab {
      font-weight: 900;
      font-size: 13px;
      padding: 8px 14px;
      border-radius: 10px;
      border: 2.5px solid #334155;
      background: #1e293b;
      color: #e2e8f0;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      transition: all 0.1s ease;
    }
    .plf-dev-tab:hover { border-color: #fde047; color: #fde047; }
    .plf-dev-tab.is-active {
      background: #fde047;
      color: #090d16;
      border-color: #090d16;
      box-shadow: 0 3px 0 #b45309;
    }
    .plf-dev-kbd {
      font-size: 10px;
      font-weight: 900;
      padding: 1px 5px;
      border-radius: 4px;
      background: rgba(9, 13, 22, 0.28);
      border: 1px solid rgba(9, 13, 22, 0.45);
      color: inherit;
    }
    .plf-dev-body {
      flex: 1;
      overflow-y: auto;
      padding: 14px 16px 18px;
      scrollbar-width: thin;
      scrollbar-color: #fde047 #0f172a;
    }
    .plf-dev-toolbar {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      align-items: center;
      margin-bottom: 12px;
      padding: 10px 12px;
      background: #090d16;
      border: 2.5px solid #1e293b;
      border-radius: 12px;
    }
    .plf-dev-input, .plf-dev-select {
      background: #0f172a;
      color: #f8fafc;
      border: 2px solid #475569;
      border-radius: 8px;
      padding: 6px 10px;
      font-size: 12.5px;
      font-weight: 700;
      font-family: inherit;
      outline: none;
    }
    .plf-dev-input:focus, .plf-dev-select:focus {
      border-color: #fde047;
      box-shadow: 0 0 0 2px rgba(253, 224, 71, 0.25);
    }
    .plf-dev-cats {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      margin-bottom: 12px;
    }
    .plf-dev-pill {
      font-size: 11.5px;
      font-weight: 800;
      padding: 5px 10px;
      border-radius: 999px;
      border: 2px solid #334155;
      background: #1e293b;
      color: #cbd5e1;
      cursor: pointer;
    }
    .plf-dev-pill:hover { border-color: #fde047; color: #f8fafc; }
    .plf-dev-pill.is-active {
      background: #fde047;
      color: #090d16;
      border-color: #090d16;
      box-shadow: 2px 2px 0 #090d16;
    }
    .plf-dev-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(255px, 1fr));
      gap: 10px;
    }
    .plf-dev-card {
      background: #1e293b;
      border: 3px solid #090d16;
      border-radius: 12px;
      box-shadow: 4px 4px 0 #090d16;
      padding: 11px 12px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      transition: transform 0.08s ease, border-color 0.1s ease;
      position: relative;
    }
    .plf-dev-card:hover {
      border-color: #38bdf8;
    }
    .plf-dev-card.is-kbd-focus,
    .plf-dev-btn.is-kbd-focus,
    .plf-dev-pill.is-kbd-focus {
      outline: 3px solid #fde047 !important;
      outline-offset: 2px;
      box-shadow: 0 0 0 5px rgba(253, 224, 71, 0.25), 4px 4px 0 #090d16 !important;
    }
    .plf-dev-card-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 6px;
    }
    .plf-dev-card-title {
      font-weight: 900;
      font-size: 13.5px;
      color: #f8fafc;
      line-height: 1.2;
    }
    .plf-dev-cat-badge {
      font-size: 9.5px;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      padding: 2px 6px;
      border-radius: 6px;
      background: #090d16;
      color: #fde047;
      border: 1px solid #334155;
      white-space: nowrap;
      flex-shrink: 0;
    }
    .plf-dev-card-desc {
      font-size: 11.5px;
      color: #cbd5e1;
      line-height: 1.3;
    }
    .plf-dev-card-controls {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      align-items: center;
    }
    .plf-dev-card-controls select {
      flex: 1;
      min-width: 110px;
      padding: 4px 6px;
      font-size: 11.5px;
    }
    .plf-dev-card-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      margin-top: auto;
    }
    .plf-dev-api-tag {
      font-family: ui-monospace, 'JetBrains Mono', monospace;
      font-size: 10px;
      color: #94a3b8;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .plf-dev-3d-layout {
      display: grid;
      grid-template-columns: minmax(0, 1.5fr) minmax(290px, 1fr);
      gap: 14px;
      align-items: start;
    }
    @media (max-width: 860px) {
      .plf-dev-3d-layout { grid-template-columns: 1fr; }
    }
    .plf-dev-3d-stage {
      background: radial-gradient(circle at 50% 42%, #1e3a8a 0%, #090d16 80%);
      border: 3.5px solid #090d16;
      border-radius: 14px;
      box-shadow: 5px 5px 0 #090d16;
      overflow: hidden;
      position: relative;
      height: 390px;
    }
    #${CANVAS_ID} {
      width: 100%;
      height: 100%;
      display: block;
      cursor: grab;
    }
    .plf-dev-3d-overlay {
      position: absolute;
      left: 10px;
      right: 10px;
      bottom: 10px;
      display: flex;
      justify-content: space-between;
      gap: 8px;
      pointer-events: none;
      flex-wrap: wrap;
    }
    .plf-dev-chip {
      background: rgba(9, 13, 22, 0.88);
      border: 2px solid #38bdf8;
      color: #e0f2fe;
      border-radius: 8px;
      padding: 4px 9px;
      font-size: 11px;
      font-weight: 800;
    }
    .plf-dev-panel {
      background: #1e293b;
      border: 3px solid #090d16;
      border-radius: 14px;
      box-shadow: 4px 4px 0 #090d16;
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .plf-dev-section-title {
      font-weight: 900;
      font-size: 13px;
      color: #fde047;
      letter-spacing: 0.03em;
      text-transform: uppercase;
      border-bottom: 2px solid #334155;
      padding-bottom: 4px;
      margin: 0 0 6px;
    }
    .plf-dev-telemetry {
      background: #090d16;
      border: 2px solid #334155;
      border-radius: 10px;
      padding: 9px 10px;
      font-family: ui-monospace, 'JetBrains Mono', monospace;
      font-size: 11.5px;
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 4px 10px;
      color: #e2e8f0;
    }
    .plf-dev-telemetry span:nth-child(odd) {
      color: #94a3b8;
      font-weight: 700;
    }
    .plf-dev-stats-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
      gap: 8px;
    }
    .plf-dev-stat-tile {
      background: #090d16;
      border: 2.5px solid #334155;
      border-radius: 10px;
      padding: 8px 10px;
    }
    .plf-dev-stat-k {
      font-size: 10.5px;
      font-weight: 800;
      color: #94a3b8;
      text-transform: uppercase;
    }
    .plf-dev-stat-v {
      font-size: 15.5px;
      font-weight: 900;
      color: #fde047;
      margin-top: 2px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .plf-dev-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      padding: 8px 16px;
      background: #090d16;
      border-top: 3px solid #1e293b;
      font-size: 11.5px;
      color: #cbd5e1;
      flex-wrap: wrap;
      flex-shrink: 0;
    }
    .plf-dev-toast {
      color: #4ade80;
      font-weight: 800;
    }
  `;
  document.head.appendChild(style);
}

function buildPokemonOptionsHtml(selectedId) {
  return POKEMON_ORDER.map((id) => {
    const p = POKEMON_CATALOG[id];
    const isSpecial = HIGHLIGHT_POKEMON.has(id);
    const prefix = isSpecial ? '★ ' : '';
    const suffix = id === 'die_maus' || id === 'saskia' ? ' [Kult!]' : id === 'mew' ? ' [Legendär!]' : '';
    const label = `${prefix}${p?.emoji || '🔹'} ${p?.name || id} (${p?.type || '?'})${suffix}`;
    return `<option value="${escapeHtml(id)}"${id === selectedId ? ' selected' : ''}>${escapeHtml(label)}</option>`;
  }).join('');
}

function buildFactionOptionsHtml(selectedId) {
  return GANG_FACTIONS.map(
    (f) => `<option value="${escapeHtml(f.id)}"${f.id === selectedId ? ' selected' : ''}>${escapeHtml(f.label)}</option>`
  ).join('');
}

function createToonGradientTexture() {
  // Bright, airy 4-band Palworld daylight ramp matching overworld3D.js
  const data = new Uint8Array([
    194, 202, 222, 255,
    222, 226, 238, 255,
    244, 245, 250, 255,
    255, 253, 248, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function stylizeHeroRig(root) {
  applyPalworldCharacterShader(root);
}

function buildProceduralNpcFallback(item, gradientMap) {
  const g = new THREE.Group();
  const c = item.colors || { top: 0x3b82f6, bottom: 0x1e293b, hat: 0x0f172a, skin: 0xf4c7a5, prop: 0xfde047 };
  const topMat = new THREE.MeshToonMaterial({ color: c.top, gradientMap });
  const botMat = new THREE.MeshToonMaterial({ color: c.bottom, gradientMap });
  const hatMat = new THREE.MeshToonMaterial({ color: c.hat, gradientMap });
  const skinMat = new THREE.MeshToonMaterial({ color: c.skin, gradientMap });
  const propMat = new THREE.MeshToonMaterial({ color: c.prop, gradientMap });

  const addOutlined = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geo, 30),
      new THREE.LineBasicMaterial({ color: INK_HEX })
    );
    m.add(edges);
    return m;
  };

  const legL = addOutlined(new THREE.BoxGeometry(0.42, 1.15, 0.42), botMat, -0.26, 0.575, 0);
  const legR = addOutlined(new THREE.BoxGeometry(0.42, 1.15, 0.42), botMat, 0.26, 0.575, 0);
  const torso = addOutlined(new THREE.BoxGeometry(1.05, 1.25, 0.58), topMat, 0, 1.78, 0);
  const armL = addOutlined(new THREE.BoxGeometry(0.32, 1.05, 0.32), topMat, -0.74, 1.76, 0);
  const armR = addOutlined(new THREE.BoxGeometry(0.32, 1.05, 0.32), topMat, 0.74, 1.76, 0);
  const head = addOutlined(new THREE.BoxGeometry(0.86, 0.86, 0.86), skinMat, 0, 2.86, 0);
  g.add(legL, legR, torso, armL, armR, head);

  if (item.npcRole === 'polizei') {
    g.add(addOutlined(new THREE.CylinderGeometry(0.54, 0.48, 0.28, 12), hatMat, 0, 3.4, 0));
    g.add(addOutlined(new THREE.BoxGeometry(0.24, 0.24, 0.08), propMat, 0.28, 1.98, 0.32));
  } else if (item.npcRole === 'oma') {
    g.add(addOutlined(new THREE.SphereGeometry(0.34, 10, 8), hatMat, 0, 3.35, -0.15));
    g.add(addOutlined(new THREE.BoxGeometry(0.34, 0.48, 0.22), propMat, 0.76, 1.12, 0.26));
  } else if (item.npcRole === 'bloods') {
    g.add(addOutlined(new THREE.BoxGeometry(0.92, 0.22, 0.92), hatMat, 0, 3.32, 0));
    g.add(addOutlined(new THREE.BoxGeometry(0.38, 0.14, 0.08), propMat, 0, 2.08, 0.32));
  } else {
    g.add(addOutlined(new THREE.BoxGeometry(0.96, 0.28, 0.92), hatMat, 0, 3.34, 0.08));
    g.add(addOutlined(new THREE.BoxGeometry(0.2, 0.78, 0.08), propMat, 0, 1.82, 0.32));
  }

  g.userData.animParts = { legL, legR, armL, armR, torso, head };
  return g;
}

function computeObjectTelemetry(obj, animState, pathLabel, extraNote = '') {
  if (!obj) {
    return { triangles: 0, meshes: 0, dims: '–', pathLabel, animState: extraNote || animState };
  }
  obj.updateMatrixWorld(true);
  let triangles = 0;
  let meshes = 0;
  obj.traverse((child) => {
    if (!child.isMesh || child.userData?.isInkHull) return;
    meshes += 1;
    const geo = child.geometry;
    if (!geo) return;
    if (geo.index) triangles += Math.floor(geo.index.count / 3);
    else if (geo.attributes?.position) triangles += Math.floor(geo.attributes.position.count / 3);
  });
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  box.getSize(size);
  const dims =
    Number.isFinite(size.x) && Number.isFinite(size.y) && Number.isFinite(size.z)
      ? `${size.z.toFixed(2)} × ${size.y.toFixed(2)} × ${size.x.toFixed(2)} m`
      : '–';
  return {
    triangles,
    meshes,
    dims,
    pathLabel,
    animState: extraNote ? `${animState} (${extraNote})` : animState,
  };
}

function applyWireframeToObject(obj, enabled) {
  if (!obj) return;
  obj.traverse((child) => {
    if (!child.isMesh || child.userData?.isInkHull) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    for (const m of mats) {
      if (m && 'wireframe' in m) {
        m.wireframe = enabled;
        m.needsUpdate = true;
      }
    }
  });
}

function buildMinigameDefinitions() {
  return [
    {
      id: 'pokemon_catch',
      title: 'GBA Wild Battle',
      category: 'Pokémon & GBA',
      desc: 'Wildes Pokémon fangen — alle 23 Pokémon inkl. Brian Griffin, SpongeBob, Die Maus, Saskia & Mew.',
      apiName: 'launchPokemonCatchTest',
      extraHtml: () => `
        <select data-ctrl="selectedPokemon" aria-label="Pokémon wählen">
          ${buildPokemonOptionsHtml(sessionState.selectedPokemon)}
        </select>
      `,
      launch: (api) => api.launchPokemonCatchTest?.(sessionState.selectedPokemon),
    },
    {
      id: 'pokemon_duel',
      title: 'GBA Trainer-Duell',
      category: 'Pokémon & GBA',
      desc: 'Team-Rocket-Duo im klassischen GBA-Kampfsystem.',
      apiName: 'launchPokemonDuelTest',
      launch: (api) => api.launchPokemonDuelTest?.(),
    },
    {
      id: 'gba_gang_combat',
      title: 'GBA Bandenkampf',
      category: 'Pokémon & GBA',
      desc: 'Rundenbasierter Gang-Kampf im GBA-Stil gegen Fraktion.',
      apiName: 'launchGbaGangCombatTest',
      extraHtml: () => `
        <select data-ctrl="selectedGbaFaction" aria-label="Fraktion wählen">
          ${buildFactionOptionsHtml(sessionState.selectedGbaFaction)}
        </select>
      `,
      launch: (api) => api.launchGbaGangCombatTest?.({ faction: sessionState.selectedGbaFaction }),
    },
    {
      id: 'gang_combat',
      title: 'Bandenkampf Grid',
      category: 'Kampf & Gang',
      desc: 'Taktischer Squad-Kampf auf dem Pop-Art-Kampffeld.',
      apiName: 'launchGangCombatTest',
      extraHtml: () => `
        <select data-ctrl="selectedGridFaction" aria-label="Gegner-Fraktion">
          ${buildFactionOptionsHtml(sessionState.selectedGridFaction)}
        </select>
      `,
      launch: (api) => api.launchGangCombatTest?.({ faction: sessionState.selectedGridFaction, battleStyle: 'grid' }),
    },
    {
      id: 'police_fight',
      title: 'Polizei- & Straßen-Schlägerei',
      category: 'Kampf & Gang',
      desc: 'Direktes Handgemenge mit wählbarer Fraktion & Härte.',
      apiName: 'launchPoliceFightTest',
      extraHtml: () => `
        <select data-ctrl="selectedPoliceFaction" aria-label="Fraktion">
          ${buildFactionOptionsHtml(sessionState.selectedPoliceFaction)}
        </select>
        <select data-ctrl="selectedPoliceSev" aria-label="Schweregrad" style="max-width:86px;">
          ${[1, 2, 3].map((s) => `<option value="${s}"${sessionState.selectedPoliceSev === s ? ' selected' : ''}>Stufe ${s}</option>`).join('')}
        </select>
      `,
      launch: (api) => api.launchPoliceFightTest?.(sessionState.selectedPoliceFaction, Number(sessionState.selectedPoliceSev) || 2),
    },
    {
      id: 'shootout',
      title: 'Feuergefecht',
      category: 'Kampf & Gang',
      desc: 'Echte Vogelperspektive mit Gang-Crew, Pokémon-Begleitern & Deckung.',
      apiName: 'launchShootoutTest',
      launch: (api) => api.launchShootoutTest?.(),
    },
    {
      id: 'little_fighter',
      title: 'Little Fighter Arena',
      category: 'Kampf & Gang',
      desc: 'Side-Scrolling Prügel-Arena für 1P oder 2P.',
      apiName: 'launchLittleFighterTest',
      usesTwoPlayer: true,
      launch: (api) => api.launchLittleFighterTest?.(Boolean(sessionState.twoPlayer)),
    },
    {
      id: 'love_worms',
      title: 'Love Worms',
      category: 'Kampf & Gang',
      desc: 'Artillerie-Duell mit zerstörbarem Gelände.',
      apiName: 'launchWormsTest / Unarmed',
      extraHtml: () => `
        <select data-ctrl="wormsArmed" aria-label="Bewaffnung">
          <option value="true"${sessionState.wormsArmed ? ' selected' : ''}>🔫 Bewaffnet</option>
          <option value="false"${!sessionState.wormsArmed ? ' selected' : ''}>👊 Unbewaffnet</option>
        </select>
      `,
      launch: (api) => (sessionState.wormsArmed ? api.launchWormsTest?.() : api.launchWormsUnarmedTest?.()),
    },
    {
      id: 'therme_spanner',
      title: 'Therme Erding Spanner abwehren',
      category: 'Trips & Lifestyle',
      desc: 'Werde im Paradies-Becken alle neugierigen Spanner los.',
      apiName: 'launchThermeSpannerTest',
      launch: (api) => api.launchThermeSpannerTest?.(),
    },
    {
      id: 'house_burglary',
      title: 'Haus-Coup Einbruch',
      category: 'Heist & Einbruch',
      desc: 'Wähle Einbruch-Modus & Sicherheits-Tier.',
      apiName: 'launchHouseBurglaryTest',
      extraHtml: () => `
        <select data-ctrl="selectedBurglaryMode" aria-label="Modus">
          ${BURGLARY_MODES.map((m) => `<option value="${m.id}"${sessionState.selectedBurglaryMode === m.id ? ' selected' : ''}>${escapeHtml(m.label)}</option>`).join('')}
        </select>
        <select data-ctrl="selectedBurglaryTier" aria-label="Tier" style="max-width:78px;">
          ${[1, 2, 3].map((t) => `<option value="${t}"${sessionState.selectedBurglaryTier === t ? ' selected' : ''}>Tier ${t}</option>`).join('')}
        </select>
      `,
      launch: (api) => api.launchHouseBurglaryTest?.(sessionState.selectedBurglaryMode, Number(sessionState.selectedBurglaryTier) || 1),
    },
    {
      id: 'wheelchair_heist',
      title: 'Geklauter Rollstuhl',
      category: 'Heist & Einbruch',
      desc: 'HiDPI Klinik-Schleichen im Pokécenter / Krankenhaus für das 880-❤️-Geschenk.',
      apiName: 'launchWheelchairHeistTest',
      launch: (api) => api.launchWheelchairHeistTest?.(),
    },
    {
      id: 'blueten_druckerei',
      title: 'Blüten-Druckerei',
      category: 'Heist & Einbruch',
      desc: 'Förderband-Stempelpresse für frische Blüten & Geldwäsche.',
      apiName: 'launchBluetenDruckereiTest',
      extraHtml: () => `
        <select data-ctrl="selectedBluetenVariant" aria-label="Druckerei-Modus">
          ${BLUETEN_VARIANTS.map((v) => `<option value="${v.id}"${sessionState.selectedBluetenVariant === v.id ? ' selected' : ''}>${escapeHtml(v.label)}</option>`).join('')}
        </select>
      `,
      launch: (api) => api.launchBluetenDruckereiTest?.(sessionState.selectedBluetenVariant),
    },
    {
      id: 'karibik_schmuggel',
      title: 'Schmuggelfahrt',
      category: 'Heist & Einbruch',
      desc: 'Karibik-Schmuggelboot-Fahrt mit Küstenwache, Riffen & Schadens-Abzug.',
      apiName: 'launchKaribikSchmuggelTest',
      launch: (api) => api.launchKaribikSchmuggelTest?.(),
    },
    {
      id: 'razzia',
      title: 'Polizei-Razzia Flucht',
      category: 'Heist & Einbruch',
      desc: 'Räume Beweise weg und flüchte vor der Streife.',
      apiName: 'launchRazziaTest',
      extraHtml: () => `
        <select data-ctrl="razziaPanic" aria-label="Razzia-Modus">
          <option value="true"${sessionState.razziaPanic ? ' selected' : ''}>🚨 Panik-Razzia</option>
          <option value="false"${!sessionState.razziaPanic ? ' selected' : ''}>👮 Standard</option>
        </select>
      `,
      launch: (api) => api.launchRazziaTest?.(Boolean(sessionState.razziaPanic)),
    },
    {
      id: 'hijack',
      title: 'Auto-Klau & Kurzschließen',
      category: 'Heist & Einbruch',
      desc: 'Schloss knacken & Zündkabel verbinden — alle 22 Modelle.',
      apiName: 'launchHijackTest',
      extraHtml: () => `
        <select data-ctrl="selectedHijackVehicle" aria-label="Fahrzeug">
          ${HIJACK_VEHICLES.map((v) => `<option value="${v.id}"${sessionState.selectedHijackVehicle === v.id ? ' selected' : ''}>${escapeHtml(v.label)}</option>`).join('')}
        </select>
      `,
      launch: (api) => api.launchHijackTest?.(sessionState.selectedHijackVehicle),
    },
    {
      id: 'car_heist',
      title: 'Autohaus-Einbruch',
      category: 'Heist & Einbruch',
      desc: 'Dealership-Heist mit Alarm & Zeitdruck — alle 22 Modelle.',
      apiName: 'launchCarHeistTest',
      extraHtml: () => `
        <select data-ctrl="selectedCarHeistVehicle" aria-label="Fahrzeug">
          ${HIJACK_VEHICLES.map((v) => `<option value="${v.id}"${sessionState.selectedCarHeistVehicle === v.id ? ' selected' : ''}>${escapeHtml(v.label)}</option>`).join('')}
        </select>
      `,
      launch: (api) => api.launchCarHeistTest?.(sessionState.selectedCarHeistVehicle),
    },
    {
      id: 'bank_robbery',
      title: 'Bankfiliale & Tresor-Gefecht',
      category: 'Heist & Einbruch',
      desc: 'Echtzeit-Gefecht in der Bankfiliale mit Waffe & mitfeuernder Crew.',
      apiName: 'launchBankRobberyTest',
      launch: (api) => api.launchBankRobberyTest?.(),
    },
    {
      id: 'laser_heist',
      title: 'Laser-Tresor Heist',
      category: 'Heist & Einbruch',
      desc: 'Durch bewegliche Sicherheitslaser zum Tresor.',
      apiName: 'launchLaserHeistTest',
      launch: (api) => api.launchLaserHeistTest?.(),
    },
    {
      id: 'postzug',
      title: 'Postzug-Überfall',
      category: 'Heist & Einbruch',
      desc: 'Action-Raubzug auf den gepanzerten Postzug.',
      apiName: 'launchPostzugTest',
      launch: (api) => api.launchPostzugTest?.(),
    },
    {
      id: 'pickpocket',
      title: 'Taschendiebstahl',
      category: 'Heist & Einbruch',
      desc: 'Unauffällig zugreifen — mit Geheimakte & seltenen Pokébällen.',
      apiName: 'launchPickpocketTest',
      extraHtml: () => `
        <select data-ctrl="selectedPickpocketLoc" aria-label="Ort">
          ${PICKPOCKET_LOCS.map((l) => `<option value="${escapeHtml(l)}"${sessionState.selectedPickpocketLoc === l ? ' selected' : ''}>${escapeHtml(l)}</option>`).join('')}
        </select>
      `,
      launch: (api) => api.launchPickpocketTest?.(sessionState.selectedPickpocketLoc),
    },
    {
      id: 'pinball',
      title: 'Retro-Flipper',
      category: 'Arcade & Retro',
      desc: 'Pop-Art Flippertisch mit Bonus-Rampen.',
      apiName: 'launchPinballTest',
      extraHtml: () => `
        <select data-ctrl="selectedPinballScenario" aria-label="Szenario">
          ${PINBALL_SCENARIOS.map((s) => `<option value="${s.id}"${sessionState.selectedPinballScenario === s.id ? ' selected' : ''}>${escapeHtml(s.label)}</option>`).join('')}
        </select>
      `,
      launch: (api) => api.launchPinballTest?.(sessionState.selectedPinballScenario),
    },
    {
      id: 'pool',
      title: 'Billard & Pool',
      category: 'Arcade & Retro',
      desc: 'Physik-Billard in der Kneipe.',
      apiName: 'launchPoolTest',
      extraHtml: () => `
        <select data-ctrl="selectedPoolScenario" aria-label="Tisch">
          ${POOL_SCENARIOS.map((s) => `<option value="${s.id}"${sessionState.selectedPoolScenario === s.id ? ' selected' : ''}>${escapeHtml(s.label)}</option>`).join('')}
        </select>
      `,
      launch: (api) => api.launchPoolTest?.(sessionState.selectedPoolScenario),
    },
    {
      id: 'airhockey',
      title: 'Airhockey & Pong',
      category: 'Arcade & Retro',
      desc: 'Schnelle Scheiben-Duelle am Automaten.',
      apiName: 'launchAirhockeyTest',
      launch: (api) => api.launchAirhockeyTest?.(),
    },
    {
      id: 'curve_fever',
      title: 'Curve Fever',
      category: 'Arcade & Retro',
      desc: 'Neon-Spuren ohne Kollision ausweichen.',
      apiName: 'launchCurveFeverTest',
      launch: (api) => api.launchCurveFeverTest?.(),
    },
    {
      id: 'dstroy',
      title: 'Dstroy Arena',
      category: 'Arcade & Retro',
      desc: 'Retro-Sprengkörper & Labyrinthe.',
      apiName: 'launchDstroyTest',
      launch: (api) => api.launchDstroyTest?.(),
    },
    {
      id: 'doodle_jump',
      title: 'Balkon-Kletter-Sprint',
      category: 'Arcade & Retro',
      desc: 'HiDPI 30s Kletter-Sprint über Balkone mit seltenem Pokéball-Bonus.',
      apiName: 'launchDoodleJumpTest',
      launch: (api) => api.launchDoodleJumpTest?.(),
    },
    {
      id: 'pipe_dream',
      title: 'Wasserleitung',
      category: 'Arcade & Retro',
      desc: 'Rohrleitungen mit Rohr-Maus, Zahnbürsten & seltenem Pokéball verlegen.',
      apiName: 'launchPipeDreamTest',
      extraHtml: () => `
        <select data-ctrl="selectedPipeHost" aria-label="Host">
          ${PIPE_HOSTS.map((h) => `<option value="${h.id}"${sessionState.selectedPipeHost === h.id ? ' selected' : ''}>${escapeHtml(h.label)}</option>`).join('')}
        </select>
      `,
      launch: (api) => api.launchPipeDreamTest?.(sessionState.selectedPipeHost),
    },
    {
      id: 'patrick_parcours',
      title: 'Patrick ins Team holen',
      category: 'Arcade & Retro',
      desc: 'Mario-Parcours über 3 Kurse mit blauem Eicher-Traktor.',
      apiName: 'launchPatrickParcoursTest',
      extraHtml: () => `
        <select data-ctrl="selectedPatrickCourse" aria-label="Kurs wählen">
          ${PATRICK_COURSES.map((c) => `<option value="${c.id}"${sessionState.selectedPatrickCourse === c.id ? ' selected' : ''}>${escapeHtml(c.label)}</option>`).join('')}
        </select>
      `,
      launch: (api) => api.launchPatrickParcoursTest?.(Number(sessionState.selectedPatrickCourse) || 0),
    },
    {
      id: 'monikas_fridge',
      title: 'Monikas Kühlschrank plündern',
      category: 'Arcade & Retro',
      desc: 'Pac-Man-Beutezug durch Monikas Kühlschrank-Labyrinth.',
      apiName: 'launchMonikasFridgeTest',
      launch: (api) => api.launchMonikasFridgeTest?.(),
    },
    {
      id: 'moorhuhn',
      title: 'Wiesn-Moorhuhn',
      category: 'Arcade & Retro',
      desc: 'Punktejagd mit Zielkreuz & Nachladen.',
      apiName: 'launchMoorhuhnTest',
      launch: (api) => api.launchMoorhuhnTest?.(),
    },
    {
      id: 'autoscooter',
      title: 'Autoscooter-Arena',
      category: 'Arcade & Retro',
      desc: 'Volksfest-Rammbock mit Funkenflug.',
      apiName: 'launchAutoscooterTest',
      launch: (api) => api.launchAutoscooterTest?.(),
    },
    {
      id: 'tum_logic',
      title: 'TUM Logik-Spiele',
      category: 'TUM & Rätsel',
      desc: 'Tresorcode, Spiegel-Optikbank, Wer lügt im Audimax? & Architektur-Schattenriss.',
      apiName: 'launchTumLogicTest',
      extraHtml: () => `
        <select data-ctrl="selectedTumVariant" aria-label="Variante">
          ${TUM_LOGIC_VARIANTS.map((v, i) => `<option value="${i}"${sessionState.selectedTumVariant === i ? ' selected' : ''}>#${i} ${escapeHtml(v.icon)} ${escapeHtml(v.shortTitle)}</option>`).join('')}
        </select>
      `,
      launch: (api) => api.launchTumLogicTest?.(null, Number(sessionState.selectedTumVariant) || 0),
    },
    {
      id: 'erotik_crossword',
      title: 'Erotik-Kreuzworträtsel',
      category: 'TUM & Rätsel',
      desc: '5×5 Kreuzworträtsel im Ganswoanders Hexenhaus.',
      apiName: 'launchErotikCrosswordTest',
      launch: (api) => api.launchErotikCrosswordTest?.(),
    },
    {
      id: 'gefuehlsknoten',
      title: 'Gefühlsknoten entwirren',
      category: 'TUM & Rätsel',
      desc: '4×3 Eisberg-Linienrätsel mit 3 freien Slots im Glockenbach-Coaching.',
      apiName: 'launchGefuehlsknotenTest',
      launch: (api) => api.launchGefuehlsknotenTest?.(),
    },
    {
      id: 'oma_thea_fotoalbum',
      title: 'Oma Theas Fotoalbum',
      category: 'TUM & Rätsel',
      desc: '4×3 Pop-Art-Erinnerungspuzzle aus 30 Fotos mit [V]-Vorschau.',
      apiName: 'launchOmaTheaFotoalbumTest',
      extraHtml: () => `
        <select data-ctrl="selectedFotoalbumIdx" aria-label="Foto wählen">
          ${Array.from({ length: 30 }, (_, i) => i + 1)
            .map((idx) => `<option value="${idx}"${sessionState.selectedFotoalbumIdx === idx ? ' selected' : ''}>📸 Foto #${String(idx).padStart(2, '0')}</option>`)
            .join('')}
        </select>
      `,
      launch: (api) => api.launchOmaTheaFotoalbumTest?.(Number(sessionState.selectedFotoalbumIdx) || 1),
    },
    {
      id: 'wimmelbilder',
      title: 'Pop-Art-Wimmelbilder',
      category: 'TUM & Rätsel',
      desc: '8 neue Pop-Art-Wimmelszenen inkl. Wo ist Tobi, Anni & Soso?',
      apiName: 'launchWimmelbildTest',
      extraHtml: () => `
        <select data-ctrl="selectedWimmelScenario" aria-label="Wimmelbild wählen">
          ${WAVE4_WIMMEL_VARIATIONS.map((w) => `<option value="${escapeHtml(w.id)}"${sessionState.selectedWimmelScenario === w.id ? ' selected' : ''}>${escapeHtml(w.icon)} ${escapeHtml(w.title.replace(/^.*?WIMMELBILD:\s*/i, ''))}</option>`).join('')}
        </select>
      `,
      launch: (api) => api.launchWimmelbildTest?.(sessionState.selectedWimmelScenario),
    },
    {
      id: 'brau_balance',
      title: 'Spezial-Charge Brauküche',
      category: 'TUM & Rätsel',
      desc: 'Halte die Synthese in der Brauküche im grünen Druckfenster.',
      apiName: 'launchBraukuecheBalanceTest',
      launch: (api) => api.launchBraukuecheBalanceTest?.(),
    },
    {
      id: 'container_kunstwerk',
      title: 'Container-Kunstwerk',
      category: 'Trips & Lifestyle',
      desc: '3-Lagen Schablonen-Graffiti sprühen am Bahnwärter Thiel.',
      apiName: 'launchContainerKunstwerkTest',
      launch: (api) => api.launchContainerKunstwerkTest?.(),
    },
    {
      id: 'sonebite_choreo',
      title: 'Choreografie üben',
      category: 'Trips & Lifestyle',
      desc: 'SoneBite Spiegel-Studio Tanz-Choreografie im Takt.',
      apiName: 'launchChoreografieTest',
      launch: (api) => api.launchChoreografieTest?.(),
    },
    {
      id: 'club_lehmann',
      title: 'Club Lehmann',
      category: 'Trips & Lifestyle',
      desc: 'Rhythmus & Club-Action für 1P oder 2P.',
      apiName: 'launchClubLehmannTest',
      usesTwoPlayer: true,
      launch: (api) => api.launchClubLehmannTest?.(Boolean(sessionState.twoPlayer)),
    },
    {
      id: 'neon_trip',
      title: 'Neon-Rave-Trip',
      category: 'Trips & Lifestyle',
      desc: 'Psychedelischer Tunnel-Run im Takt.',
      apiName: 'launchNeonTripTest',
      launch: (api) => api.launchNeonTripTest?.(),
    },
    {
      id: 'ice_bath',
      title: 'Eisbad-Challenge',
      category: 'Trips & Lifestyle',
      desc: 'Atemrhythmus & Kältetoleranz halten.',
      apiName: 'launchIceBathTest',
      launch: (api) => api.launchIceBathTest?.(),
    },
    {
      id: 'pfandbon',
      title: 'Pfandbons & Flaschen sammeln',
      category: 'Trips & Lifestyle',
      desc: 'Leergut-Chaos vor Ladenschluss sortieren.',
      apiName: 'launchPfandbonTest',
      launch: (api) => api.launchPfandbonTest?.(),
    },
    {
      id: 'handstand',
      title: 'Handstand-Balance',
      category: 'Trips & Lifestyle',
      desc: 'Schwerpunkt halten für maximale Pose.',
      apiName: 'launchHandstandTest',
      launch: (api) => api.launchHandstandTest?.(),
    },
    {
      id: 'couples',
      title: '200 Fragen',
      category: 'Trips & Lifestyle',
      desc: 'Gemeinsame Paar-Fragen für extra Herzen.',
      apiName: 'launchCouplesTest',
      launch: (api) => api.launchCouplesTest?.(),
    },
    {
      id: 'helmut_boss_tobi',
      title: 'IKEA-Abenteuer · Tobi-Edition',
      category: 'Endbosse',
      desc: '120s Hochregal-Lager & SB-Halle mit KALLAX-Schieberätseln, Köttbullar & Geheimnische ✨ Shiny Relaxo.',
      apiName: "launchHelmutTest('tobi')",
      launch: (api) => api.launchHelmutTest?.('tobi'),
    },
    {
      id: 'helmut_boss_anni',
      title: 'IKEA-Abenteuer · Anni-Edition',
      category: 'Endbosse',
      desc: '120s Showroom & Lichter-Abteilung mit MALM-Schieberätseln, Plantbullar & Geheimnische ✨ Shiny Mew.',
      apiName: "launchHelmutTest('anni')",
      launch: (api) => api.launchHelmutTest?.('anni'),
    },
    {
      id: 'werner_boss_tobi',
      title: 'Böse Nachbarn · Tobi-Edition',
      category: 'Endbosse',
      desc: 'Werners 6-Zimmer-Aluhut-Bunker mit Schwingtüren, Wut-Thermometer & 7 Technik-Kombo-Streichen.',
      apiName: "launchWernerTest('tobi')",
      launch: (api) => api.launchWernerTest?.('tobi'),
    },
    {
      id: 'werner_boss_anni',
      title: 'Böse Nachbarn · Anni-Edition',
      category: 'Endbosse',
      desc: 'Werners 6-Zimmer-Esoterik-Villa mit Schwingtüren, Wut-Thermometer & 7 Esoterik-Kombo-Streichen.',
      apiName: "launchWernerTest('anni')",
      launch: (api) => api.launchWernerTest?.('anni'),
    },
  ];
}

export function isDeveloperModeOpen() {
  return Boolean(activeModalHandle && document.getElementById(BACKDROP_ID));
}

export function closeDeveloperModeModal() {
  if (activeModalHandle) {
    activeModalHandle.close();
    return;
  }
  document.getElementById(BACKDROP_ID)?.remove();
}

export function openDeveloperModeModal(deps = {}) {
  lastDeps = deps || {};
  clearReturnWatcher();
  if (activeModalHandle) {
    activeModalHandle.close({ silent: true });
  }
  if (deps?.initialTab && TAB_ORDER.includes(deps.initialTab)) {
    sessionState.activeTab = deps.initialTab;
  }
  ensureStyles();

  const api = getApi(deps);
  const minigames = buildMinigameDefinitions();

  const backdrop = document.createElement('div');
  backdrop.id = BACKDROP_ID;
  backdrop.innerHTML = `
    <div id="${MODAL_ID}" role="dialog" aria-modal="true" aria-labelledby="plf-dev-heading">
      <div class="plf-dev-header">
        <div>
          <h1 id="plf-dev-heading" class="plf-dev-title" style="margin:0;">
            🛠️ ENTWICKLER-MODUS <span class="plf-dev-ver-badge">V4.0.0 HONEY EDITION</span>
          </h1>
          <div class="plf-dev-subtitle">
            Alle 46+ Minispiele &amp; Endboss-Editionen, Honey-Grafikregler, 22 Fahrzeuge, Fenster &amp; Cheats · Tasten: [1–4 / Tab] Reiter · [↑↓←→ / WASD] Navigieren · [Enter] Start · [ESC / F9] Schließen
          </div>
        </div>
        <button type="button" id="plf-dev-close" class="plf-dev-btn" style="background:#090d16;color:#fde047;">✖ Schließen [ESC]</button>
      </div>
      <div class="plf-dev-tabs" role="tablist">
        ${TAB_ORDER.map(
          (tabId) => `
          <button type="button" class="plf-dev-tab" data-dev-tab="${tabId}" role="tab">
            <span>${TAB_META[tabId].label}</span>
            <span class="plf-dev-kbd">${TAB_META[tabId].key}</span>
          </button>
        `
        ).join('')}
      </div>
      <div class="plf-dev-body" id="plf-dev-body"></div>
      <div class="plf-dev-footer">
        <span id="plf-dev-toast" class="plf-dev-toast">Bereit — wähle einen Reiter oder ein Modul.</span>
        <span id="plf-dev-footer-meta">PLF Dev Tools v4.0.0 · 100% Tastatur &amp; Maus</span>
      </div>
    </div>
  `;
  document.body.appendChild(backdrop);

  const bodyEl = backdrop.querySelector('#plf-dev-body');
  const toastEl = backdrop.querySelector('#plf-dev-toast');
  const closeBtn = backdrop.querySelector('#plf-dev-close');
  let closed = false;
  let kbdFocusIndex = -1;

  // 3D Inspector state (created lazily when Tab 2 opens, destroyed on tab leave or close)
  let inspector3D = null;

  function setToast(msg, isError = false) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.style.color = isError ? '#fb7185' : '#4ade80';
  }

  function disposeInspector3D() {
    if (!inspector3D) return;
    inspector3D.dispose();
    inspector3D = null;
  }

  function closeAndRun(fn, label = '', allowReturnWatcher = false) {
    if (allowReturnWatcher && sessionState.returnAfterGame) {
      armReturnToDevWatcher(deps);
    }
    close();
    try {
      const res = fn();
      if (res === null || res === false) {
        console.warn(`[DeveloperMode] Action "${label}" returned ${res}`);
      }
    } catch (err) {
      console.error(`[DeveloperMode] Error running "${label}":`, err);
    }
  }

  function getFocusableItems() {
    if (!bodyEl) return [];
    const selector =
      sessionState.activeTab === 'minigames'
        ? '.plf-dev-card[data-mg-id], .plf-dev-pill'
        : 'button.plf-dev-btn, button.plf-dev-pill';
    return Array.from(bodyEl.querySelectorAll(selector)).filter((el) => {
      if (el.disabled) return false;
      return typeof el.checkVisibility === 'function' ? el.checkVisibility() : el.offsetParent !== null;
    });
  }

  function clearKbdFocus() {
    bodyEl?.querySelectorAll('.is-kbd-focus').forEach((el) => {
      el.classList.remove('is-kbd-focus');
      if (el.matches('.plf-dev-card[data-mg-id]')) el.setAttribute('tabindex', '-1');
    });
  }

  function setKbdFocus(idx) {
    const items = getFocusableItems();
    if (items.length === 0) {
      kbdFocusIndex = -1;
      return;
    }
    kbdFocusIndex = ((idx % items.length) + items.length) % items.length;
    clearKbdFocus();
    const target = items[kbdFocusIndex];
    if (document.activeElement?.matches?.('button') && document.activeElement.closest(`#${MODAL_ID}`)) {
      document.activeElement.blur?.();
    }
    target.classList.add('is-kbd-focus');
    if (target.matches('.plf-dev-card[data-mg-id]')) target.setAttribute('tabindex', '0');
    target.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }

  function moveKbdFocus(dir) {
    const items = getFocusableItems();
    if (items.length === 0) return false;
    if (kbdFocusIndex < 0 || kbdFocusIndex >= items.length) {
      setKbdFocus(0);
      return true;
    }
    if (dir === 'left') {
      if (kbdFocusIndex <= 0) return false;
      setKbdFocus(kbdFocusIndex - 1);
      return true;
    }
    if (dir === 'right') {
      if (kbdFocusIndex >= items.length - 1) return false;
      setKbdFocus(kbdFocusIndex + 1);
      return true;
    }
    const curRect = items[kbdFocusIndex].getBoundingClientRect();
    const curCx = curRect.left + curRect.width / 2;
    let bestIdx = -1;
    let bestScore = Infinity;

    for (let i = 0; i < items.length; i += 1) {
      if (i === kbdFocusIndex) continue;
      const r = items[i].getBoundingClientRect();
      if (dir === 'down' && r.top < curRect.bottom - 6) continue;
      if (dir === 'up' && r.bottom > curRect.top + 6) continue;
      const overlapsX = r.right >= curRect.left + 4 && r.left <= curRect.right - 4;
      const gapY = dir === 'down' ? Math.max(0, r.top - curRect.bottom) : Math.max(0, curRect.top - r.bottom);
      const dx = Math.abs(r.left + r.width / 2 - curCx);
      const score = overlapsX ? gapY + dx * 0.35 : 4000 + gapY + dx * 2.2;
      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    if (bestIdx >= 0) {
      setKbdFocus(bestIdx);
      return true;
    }
    return false;
  }

  function activateFocusedItem() {
    const items = getFocusableItems();
    if (kbdFocusIndex < 0 || kbdFocusIndex >= items.length) {
      if (items[0]) setKbdFocus(0);
      return;
    }
    const el = items[kbdFocusIndex];
    if (el.matches('.plf-dev-card[data-mg-id]')) {
      el.querySelector('[data-launch-mg]')?.click();
    } else {
      el.click();
    }
  }

  function syncTabButtons() {
    backdrop.querySelectorAll('[data-dev-tab]').forEach((btn) => {
      const active = btn.getAttribute('data-dev-tab') === sessionState.activeTab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }

  function switchTab(tabId) {
    if (!TAB_ORDER.includes(tabId)) return;
    sessionState.activeTab = tabId;
    kbdFocusIndex = -1;
    disposeInspector3D();
    syncTabButtons();
    renderActiveTab();
  }

  // ---- TAB 1: MINIGAMES ----
  function renderMinigamesTab() {
    bodyEl.innerHTML = `
      <div class="plf-dev-toolbar">
        <input type="search" id="plf-dev-search" class="plf-dev-input" style="flex:1;min-width:200px;" placeholder="🔍 Minispiel, Kategorie oder API suchen…" value="${escapeHtml(sessionState.search)}" />
        <button type="button" id="plf-dev-p2-toggle" class="plf-dev-btn ${sessionState.twoPlayer ? 'plf-dev-btn-emerald' : ''}">
          ${sessionState.twoPlayer ? '👥 2P Modus AKTIV' : '👤 1P Modus'}
        </button>
        <label style="display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:800;cursor:pointer;user-select:none;color:#fde047;">
          <input type="checkbox" id="plf-dev-return-cb"${sessionState.returnAfterGame ? ' checked' : ''} style="width:16px;height:16px;accent-color:#fde047;" />
          🔄 Nach Spielende zurück ins Dev-Menü
        </label>
      </div>
      <div class="plf-dev-cats" id="plf-dev-cats">
        ${MINIGAME_CATEGORIES.map(
          (cat) => `
          <button type="button" class="plf-dev-pill${sessionState.category === cat ? ' is-active' : ''}" data-dev-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>
        `
        ).join('')}
      </div>
      <div class="plf-dev-grid" id="plf-dev-mg-grid" role="grid" aria-label="Minispiele Katalog"></div>
    `;

    const searchInput = bodyEl.querySelector('#plf-dev-search');
    const p2Btn = bodyEl.querySelector('#plf-dev-p2-toggle');
    const returnCb = bodyEl.querySelector('#plf-dev-return-cb');
    const gridEl = bodyEl.querySelector('#plf-dev-mg-grid');

    function renderGrid() {
      const q = sessionState.search.trim().toLowerCase();
      const filtered = minigames.filter((mg) => {
        if (sessionState.category !== 'Alle' && mg.category !== sessionState.category) return false;
        if (!q) return true;
        return (
          mg.title.toLowerCase().includes(q) ||
          mg.desc.toLowerCase().includes(q) ||
          mg.category.toLowerCase().includes(q) ||
          mg.apiName.toLowerCase().includes(q)
        );
      });

      if (filtered.length === 0) {
        gridEl.innerHTML = `<div style="grid-column:1/-1;padding:24px;text-align:center;color:#94a3b8;font-weight:800;border:2px dashed #334155;border-radius:12px;">Keine Minispiele für „${escapeHtml(sessionState.search)}“ gefunden.</div>`;
        return;
      }

      gridEl.innerHTML = filtered
        .map(
          (mg) => `
        <div class="plf-dev-card" data-mg-id="${mg.id}" role="gridcell" tabindex="-1">
          <div class="plf-dev-card-top">
            <div class="plf-dev-card-title">${escapeHtml(mg.title)}${mg.usesTwoPlayer ? ` <span style="font-size:10px;color:#4ade80;">[${sessionState.twoPlayer ? '2P' : '1P'}]</span>` : ''}</div>
            <span class="plf-dev-cat-badge">${escapeHtml(mg.category)}</span>
          </div>
          <div class="plf-dev-card-desc">${escapeHtml(mg.desc)}</div>
          ${mg.extraHtml ? `<div class="plf-dev-card-controls">${mg.extraHtml()}</div>` : ''}
          <div class="plf-dev-card-foot">
            <span class="plf-dev-api-tag" title="${escapeHtml(mg.apiName)}">${escapeHtml(mg.apiName)}</span>
            <button type="button" class="plf-dev-btn plf-dev-btn-amber" data-launch-mg="${mg.id}" style="padding:5px 10px;font-size:11.5px;">▶ Start</button>
          </div>
        </div>
      `
        )
        .join('');

      gridEl.querySelectorAll('[data-ctrl]').forEach((sel) => {
        sel.addEventListener('change', (e) => {
          const key = sel.getAttribute('data-ctrl');
          const val = e.target.value;
          if (key === 'wormsArmed' || key === 'razziaPanic') {
            sessionState[key] = val === 'true';
          } else if (
            key === 'selectedPoliceSev' ||
            key === 'selectedBurglaryTier' ||
            key === 'selectedTumVariant' ||
            key === 'selectedPatrickCourse' ||
            key === 'selectedFotoalbumIdx'
          ) {
            sessionState[key] = Number(val);
          } else {
            sessionState[key] = val;
          }
          setToast(`Option aktualisiert: ${key} = ${sessionState[key]}`);
        });
      });

      gridEl.querySelectorAll('[data-launch-mg]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-launch-mg');
          const def = minigames.find((m) => m.id === id);
          if (!def) return;
          closeAndRun(() => def.launch(api), def.title, true);
        });
      });

      setToast(`${filtered.length} von ${minigames.length} Minispielen angezeigt.`);
    }

    searchInput.addEventListener('input', () => {
      sessionState.search = searchInput.value;
      kbdFocusIndex = -1;
      renderGrid();
    });

    p2Btn.addEventListener('click', () => {
      sessionState.twoPlayer = !sessionState.twoPlayer;
      p2Btn.classList.toggle('plf-dev-btn-emerald', sessionState.twoPlayer);
      p2Btn.textContent = sessionState.twoPlayer ? '👥 2P Modus AKTIV' : '👤 1P Modus';
      renderGrid();
    });

    returnCb.addEventListener('change', () => {
      sessionState.returnAfterGame = returnCb.checked;
      setToast(
        sessionState.returnAfterGame
          ? 'Auto-Rückkehr ins Dev-Menü aktiviert.'
          : 'Auto-Rückkehr deaktiviert.'
      );
    });

    bodyEl.querySelectorAll('[data-dev-cat]').forEach((pill) => {
      pill.addEventListener('click', () => {
        sessionState.category = pill.getAttribute('data-dev-cat');
        bodyEl.querySelectorAll('[data-dev-cat]').forEach((p) => p.classList.toggle('is-active', p === pill));
        kbdFocusIndex = -1;
        renderGrid();
      });
    });

    renderGrid();
  }

  // ---- TAB 2: 3D MODELS & WORLD ----
  function resolveTeleportTarget(preset) {
    if (!preset.buildingMatch) return { wx: preset.wx, wy: preset.wy, heading: preset.heading ?? 0 };
    const buildings = getBuildingsList(deps);
    const match = buildings.find((b) => {
      const id = String(b.id || '').toLowerCase();
      const name = String(b.name || '').toLowerCase();
      return preset.buildingMatch.some((m) => id.includes(m) || name.includes(m));
    });
    if (match) {
      const wx = Number(match.wx ?? match.doorX ?? match.x ?? match.tileX);
      const wy = Number(match.wy ?? match.doorY ?? match.y ?? match.tileY);
      if (Number.isFinite(wx) && Number.isFinite(wy)) {
        return { wx: wx + 0.5, wy: wy + 1.2, heading: 0 };
      }
    }
    return preset.fallback || { wx: 9.5, wy: 7.5, heading: 0 };
  }

  function performTeleport(preset) {
    const coords = resolveTeleportTarget(preset);
    const payload = {
      wx: coords.wx,
      wy: coords.wy,
      heading: coords.heading ?? 0,
      cameraMode: sessionState.teleportCamera,
      vehicleId: sessionState.teleportVehicle,
      presetId: preset.id,
    };

    closeAndRun(() => {
      if (typeof deps?.teleport === 'function') {
        deps.teleport(payload);
      } else {
        const pl = getActivePlayer(deps);
        const gs = getGameState(deps);
        if (pl) {
          pl.wx = payload.wx;
          pl.wy = payload.wy;
          pl.heading = payload.heading;
          if (payload.vehicleId) {
            pl.vehicleId = payload.vehicleId;
            pl.hijackedVehicleId = null;
          }
        }
        const zd = api.getWorldController?.();
        const activeIdx = gs?.activePlayerIndex ?? 0;
        if (zd?.tokenVisuals?.[activeIdx]) {
          zd.tokenVisuals[activeIdx].x = payload.wx;
          zd.tokenVisuals[activeIdx].y = payload.wy;
        }
      }
      if (typeof deps?.setCameraMode === 'function') {
        deps.setCameraMode(payload.cameraMode);
      } else if (typeof deps?.getOverworld3D === 'function') {
        deps.getOverworld3D()?.setMode?.(payload.cameraMode);
      }
      syncHud(deps);
    }, `Teleport: ${preset.label}`, false);
  }

  function initInspector3D() {
    const canvas = bodyEl.querySelector(`#${CANVAS_ID}`);
    const statusChip = bodyEl.querySelector('#plf-dev-3d-status');
    const telTris = bodyEl.querySelector('#plf-dev-tel-tris');
    const telMeshes = bodyEl.querySelector('#plf-dev-tel-meshes');
    const telDims = bodyEl.querySelector('#plf-dev-tel-dims');
    const telPath = bodyEl.querySelector('#plf-dev-tel-path');
    const telAnim = bodyEl.querySelector('#plf-dev-tel-anim');
    if (!canvas) return;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    } catch {
      if (statusChip) statusChip.textContent = '⚠️ WebGL nicht verfügbar in dieser Umgebung';
      return;
    }

    const w0 = canvas.clientWidth || 560;
    const h0 = canvas.clientHeight || 390;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setSize(w0, h0, false);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, w0 / h0, 0.1, 120);
    camera.position.set(0, 2.7, 8.6);
    camera.lookAt(0, 1.5, 0);

    const gMap = createToonGradientTexture();
    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x94a3b8, 1.35));
    const keyLight = new THREE.DirectionalLight(0xfff5e0, 1.85);
    keyLight.position.set(6, 10, 8);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xbae6fd, 0.65);
    rimLight.position.set(-7, 5, -6);
    scene.add(rimLight);

    const stage = new THREE.Mesh(
      new THREE.CylinderGeometry(3.8, 4.15, 0.34, 40),
      new THREE.MeshToonMaterial({ color: 0x1e293b, gradientMap: gMap })
    );
    stage.position.y = -0.17;
    scene.add(stage);

    const neonRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.86, 0.08, 8, 56).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xfde047 })
    );
    neonRing.position.y = 0.02;
    scene.add(neonRing);

    const turntable = new THREE.Group();
    scene.add(turntable);

    const loader = new GLTFLoader();
    const modelCache = {};
    let disposed = false;
    let rafId = 0;
    let lastTs = performance.now();
    let rotY = 0.52;
    let camDist = 8.6;
    let dragging = false;
    let lastX = 0;
    let activeEntry = null;
    let activeItemId = sessionState.selectedModelId;
    let lightbarTimer = 0;

    function updateTelemetry(obj, item, animLabel, note = '') {
      const tel = computeObjectTelemetry(obj, animLabel, item.pathLabel, note);
      if (telTris) telTris.textContent = tel.triangles.toLocaleString('de-DE');
      if (telMeshes) telMeshes.textContent = String(tel.meshes);
      if (telDims) telDims.textContent = tel.dims;
      if (telPath) telPath.textContent = tel.pathLabel;
      if (telAnim) telAnim.textContent = tel.animState;
    }

    function applyCameraPreset(preset) {
      sessionState.cameraPreset = preset;
      bodyEl.querySelectorAll('[data-cam-preset]').forEach((b) => {
        b.classList.toggle('is-active', b.getAttribute('data-cam-preset') === preset);
      });
      if (preset === 'front') rotY = 0;
      else if (preset === 'left') rotY = Math.PI / 2;
      else if (preset === 'right') rotY = -Math.PI / 2;
      else if (preset === 'back') rotY = Math.PI;
    }

    function applyAnimToActive() {
      const anim = sessionState.selectedAnim;
      bodyEl.querySelectorAll('[data-model-anim]').forEach((b) => {
        b.classList.toggle('is-active', b.getAttribute('data-model-anim') === anim);
      });
      if (activeEntry?.setAnim) {
        activeEntry.setAnim(anim);
      }
      const item = MODEL_CATALOG.find((m) => m.id === activeItemId);
      if (activeEntry && item) {
        updateTelemetry(activeEntry.object, item, anim, activeEntry.note || '');
      }
    }

    function mountEntry(entry, item) {
      if (disposed || activeItemId !== item.id) return;
      while (turntable.children.length > 0) turntable.remove(turntable.children[0]);
      activeEntry = entry;
      turntable.add(entry.object);
      applyWireframeToObject(entry.object, sessionState.wireframe);
      if (entry.setAnim) entry.setAnim(sessionState.selectedAnim);

      const isCar = item.kind === 'glb_car' || item.kind === 'proc_car';
      camera.position.set(0, isCar ? 2.6 : 2.75, camDist);
      camera.lookAt(0, isCar ? 1.0 : 1.85, 0);

      neonRing.material.color.set(item.accent || '#fde047');
      if (statusChip) statusChip.textContent = `✅ ${item.label}${entry.note ? ` · ${entry.note}` : ''}`;
      updateTelemetry(entry.object, item, sessionState.selectedAnim, entry.note || '');
    }

    function loadGltf(url) {
      return new Promise((resolve, reject) => {
        loader.load(url, resolve, undefined, reject);
      });
    }

    async function loadStylizedNpcFactory() {
      if (typeof deps?.createStylizedNpc3D === 'function') return deps.createStylizedNpc3D;
      const globLoader = OPTIONAL_NPC_MODULES['../world/npcCharacters3D.js'];
      if (globLoader) {
        try {
          const mod = await globLoader();
          if (typeof mod?.createStylizedNpc3D === 'function') return mod.createStylizedNpc3D;
        } catch {
          // Fall back gracefully
        }
      }
      if (typeof globalThis.__PLF_CREATE_NPC_3D__ === 'function') return globalThis.__PLF_CREATE_NPC_3D__;
      return null;
    }

    async function showModel(modelId) {
      const item = MODEL_CATALOG.find((m) => m.id === modelId) || MODEL_CATALOG[0];
      activeItemId = item.id;
      sessionState.selectedModelId = item.id;
      bodyEl.querySelectorAll('[data-model-id]').forEach((b) => {
        b.classList.toggle('is-active', b.getAttribute('data-model-id') === item.id);
      });

      if (modelCache[item.id]) {
        mountEntry(modelCache[item.id], item);
        return;
      }

      if (statusChip) statusChip.textContent = `⏳ Lade ${item.label}…`;

      try {
        if (item.kind === 'glb_car') {
          const bundle = await loadVehicleBundle(loader, item.carId);
          const carInst = instantiateVehicle3D(bundle, { withHeadlights: false, showShadow: false });
          const wrapper = new THREE.Group();
          const scaleFit = Math.max(0.85, Math.min(1.45, 5.4 / Math.max(2.0, item.targetLen || 4.5)));
          carInst.group.scale.setScalar(scaleFit);
          wrapper.add(carInst.group);
          // Car forward is +X; rotate -PI/2 so front grille faces inspector camera on +Z
          wrapper.rotation.y = -Math.PI / 2;
          const entry = { object: wrapper, car: { group: wrapper, wheels: carInst.wheels }, note: 'Optimiertes 3D-GLB' };
          modelCache[item.id] = entry;
          mountEntry(entry, item);
          return;
        }

        if (item.kind === 'hero') {
          let baseScene;
          const clips = {};
          let rigged = false;
          try {
            const [idleG, walkG, runG] = await Promise.all([
              loadGltf(item.idleUrl),
              loadGltf(item.walkUrl).catch(() => null),
              loadGltf(item.runUrl).catch(() => null),
            ]);
            baseScene = idleG.scene;
            if (idleG?.animations?.[0]) {
              const c = idleG.animations[0].clone();
              c.name = 'idle';
              clips.idle = c;
            }
            if (walkG?.animations?.[0]) {
              const c = walkG.animations[0].clone();
              c.name = 'walk';
              clips.walk = c;
            }
            if (runG?.animations?.[0]) {
              const c = runG.animations[0].clone();
              c.name = 'run';
              clips.run = c;
            } else if (clips.walk) {
              clips.run = clips.walk;
            }
            rigged = Object.keys(clips).length > 0;
          } catch {
            const staticG = await loadGltf(item.staticUrl);
            baseScene = staticG.scene;
          }

          const wrapper = new THREE.Group();
          const root = rigged ? SkeletonUtils.clone(baseScene) : baseScene.clone(true);
          root.rotation.set(0, item.forwardOffsetY ?? 0, 0);
          root.updateMatrixWorld(true);
          const box0 = new THREE.Box3().setFromObject(root);
          const size0 = new THREE.Vector3();
          const center0 = new THREE.Vector3();
          box0.getSize(size0);
          box0.getCenter(center0);
          const scale = (item.targetH || 3.6) / Math.max(0.05, size0.y);
          root.scale.setScalar(scale);
          root.position.set(-center0.x * scale, -box0.min.y * scale, -center0.z * scale);
          stylizeHeroRig(root);
          wrapper.add(root);
          // Hero faces +X; rotate -PI/2 so it faces the inspector camera on +Z
          wrapper.rotation.y = -Math.PI / 2;

          let mixer = null;
          const actions = {};
          let currentActionName = 'idle';
          if (rigged) {
            mixer = new THREE.AnimationMixer(root);
            for (const [k, clip] of Object.entries(clips)) {
              const act = mixer.clipAction(clip);
              act.setLoop(THREE.LoopRepeat, Infinity);
              actions[k] = act;
            }
            actions.idle?.play();
          }

          const entry = {
            object: wrapper,
            mixer,
            note: rigged ? 'Palworld-3D Rig aktiv' : 'Statisches GLB',
            setAnim: (next) => {
              const resolved = actions[next] ? next : (actions.walk ? 'walk' : 'idle');
              if (!mixer || !actions[resolved]) return;
              if (resolved === currentActionName) return;
              const prev = actions[currentActionName];
              const act = actions[resolved];
              act.reset();
              act.setEffectiveWeight(1);
              act.play();
              if (prev) prev.crossFadeTo(act, 0.2, false);
              currentActionName = resolved;
            },
          };
          modelCache[item.id] = entry;
          mountEntry(entry, item);
          return;
        }

        if (item.kind === 'npc') {
          const factory = await loadStylizedNpcFactory();
          if (factory) {
            const npcRes = factory(item.npcRole, gMap);
            const obj = npcRes?.group || npcRes?.object || npcRes;
            if (obj?.isObject3D) {
              const entry = {
                object: obj,
                npcAnim: typeof npcRes?.setAnimState === 'function' ? npcRes.setAnimState : null,
                npcUpdate: typeof npcRes?.update === 'function' ? npcRes.update : null,
                note: 'npcCharacters3D aktiv',
                setAnim: (next) => npcRes?.setAnimState?.(next),
              };
              modelCache[item.id] = entry;
              mountEntry(entry, item);
              return;
            }
          }
          const procNpc = buildProceduralNpcFallback(item, gMap);
          const entry = {
            object: procNpc,
            proceduralNpc: procNpc,
            note: 'Vorschau-Fallback',
          };
          modelCache[item.id] = entry;
          mountEntry(entry, item);
        }
      } catch (err) {
        console.warn('[DeveloperMode] Model load failed:', item.id, err);
        if (statusChip && !disposed) statusChip.textContent = `⚠️ Fehler beim Laden von ${item.label}`;
      }
    }

    const onDown = (e) => {
      dragging = true;
      lastX = e.clientX;
      canvas.style.cursor = 'grabbing';
      if (sessionState.cameraPreset === 'auto') applyCameraPreset('manual');
    };
    const onMove = (e) => {
      if (!dragging) return;
      rotY += (e.clientX - lastX) * 0.012;
      lastX = e.clientX;
    };
    const onUp = () => {
      dragging = false;
      canvas.style.cursor = 'grab';
    };
    const onWheel = (e) => {
      e.preventDefault();
      camDist = Math.max(4.5, Math.min(14, camDist + e.deltaY * 0.005));
      camera.position.z = camDist;
    };
    const onResize = () => {
      if (disposed || !canvas.clientWidth || !canvas.clientHeight) return;
      camera.aspect = canvas.clientWidth / canvas.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('resize', onResize);

    function tick(now) {
      if (disposed) return;
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      lightbarTimer += dt;

      if (sessionState.cameraPreset === 'auto' && !dragging) {
        rotY += dt * 0.55;
      }
      turntable.rotation.y = rotY;

      if (activeEntry?.mixer) {
        activeEntry.mixer.update(dt);
      }
      if (activeEntry?.car?.wheels) {
        for (const w of activeEntry.car.wheels) w.spin.rotation.z -= dt * 2.5;
      }
      if (activeEntry?.car?.group?.userData?.policeLightbar) {
        const lb = activeEntry.car.group.userData.policeLightbar;
        const flash = Math.sin(lightbarTimer * 12) > 0;
        if (lb.blue?.material) lb.blue.material.emissiveIntensity = flash ? 2.4 : 0.25;
        if (lb.red?.material) lb.red.material.emissiveIntensity = !flash ? 2.4 : 0.25;
      }
      if (activeEntry?.npcUpdate) {
        activeEntry.npcUpdate(dt, sessionState.selectedAnim);
      }
      if (activeEntry?.proceduralNpc?.userData?.animParts) {
        const parts = activeEntry.proceduralNpc.userData.animParts;
        const anim = sessionState.selectedAnim;
        const speed = anim === 'run' ? 11 : anim === 'walk' ? 6 : 2;
        const amp = anim === 'run' ? 0.65 : anim === 'walk' ? 0.36 : 0.04;
        const s = Math.sin(lightbarTimer * speed) * amp;
        parts.legL.rotation.x = s;
        parts.legR.rotation.x = -s;
        parts.armL.rotation.x = -s * 0.85;
        parts.armR.rotation.x = s * 0.85;
      }

      renderer.render(scene, camera);
    }

    bodyEl.querySelectorAll('[data-model-id]').forEach((btn) => {
      btn.addEventListener('click', () => showModel(btn.getAttribute('data-model-id')));
    });
    bodyEl.querySelectorAll('[data-model-anim]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sessionState.selectedAnim = btn.getAttribute('data-model-anim');
        applyAnimToActive();
      });
    });
    bodyEl.querySelectorAll('[data-cam-preset]').forEach((btn) => {
      btn.addEventListener('click', () => applyCameraPreset(btn.getAttribute('data-cam-preset')));
    });
    const wfBtn = bodyEl.querySelector('#plf-dev-wireframe-btn');
    wfBtn?.addEventListener('click', () => {
      sessionState.wireframe = !sessionState.wireframe;
      wfBtn.classList.toggle('is-active', sessionState.wireframe);
      wfBtn.textContent = sessionState.wireframe ? '🔲 Wireframe: AN' : '🔲 Wireframe: AUS';
      applyWireframeToObject(activeEntry?.object, sessionState.wireframe);
    });

    showModel(sessionState.selectedModelId);
    applyCameraPreset(sessionState.cameraPreset);
    rafId = requestAnimationFrame(tick);

    inspector3D = {
      dispose: () => {
        disposed = true;
        cancelAnimationFrame(rafId);
        canvas.removeEventListener('pointerdown', onDown);
        canvas.removeEventListener('wheel', onWheel);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('resize', onResize);
        const disposeObject3D = (obj) => {
          if (!obj) return;
          const seenGeos = new Set();
          const seenMats = new Set();
          obj.traverse?.((child) => {
            if (child.geometry && !seenGeos.has(child.geometry)) {
              seenGeos.add(child.geometry);
              child.geometry.dispose?.();
            }
            const mats = Array.isArray(child.material) ? child.material : child.material ? [child.material] : [];
            for (const m of mats) {
              if (!m || seenMats.has(m)) continue;
              seenMats.add(m);
              if (m.map && m.map !== gMap) m.map.dispose?.();
              m.dispose?.();
            }
          });
        };
        for (const entry of Object.values(modelCache)) {
          disposeObject3D(entry?.object);
        }
        disposeObject3D(stage);
        disposeObject3D(neonRing);
        gMap.dispose();
        renderer.dispose();
      },
    };
  }

  function renderModelsTab() {
    bodyEl.innerHTML = `
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
        ${MODEL_CATALOG.map(
          (m) => `
          <button type="button" class="plf-dev-pill${sessionState.selectedModelId === m.id ? ' is-active' : ''}" data-model-id="${m.id}">${escapeHtml(m.label)}</button>
        `
        ).join('')}
      </div>
      <div class="plf-dev-3d-layout">
        <div>
          <div class="plf-dev-3d-stage">
            <canvas id="${CANVAS_ID}"></canvas>
            <div class="plf-dev-3d-overlay">
              <span class="plf-dev-chip" id="plf-dev-3d-status">Initialisiere 3D-Bühne…</span>
              <span class="plf-dev-chip">Ziehen: Drehen · Rad: Zoom</span>
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px;justify-content:space-between;">
            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              ${['idle', 'walk', 'run']
                .map(
                  (a) => `<button type="button" class="plf-dev-btn${sessionState.selectedAnim === a ? ' is-active' : ''}" data-model-anim="${a}" style="padding:5px 10px;">${a === 'idle' ? 'Idle' : a === 'walk' ? 'Walk' : 'Run'}</button>`
                )
                .join('')}
            </div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              ${[
                ['front', 'Front'],
                ['left', 'Links'],
                ['right', 'Rechts'],
                ['back', 'Rückseite'],
                ['auto', '360° Auto'],
              ]
                .map(
                  ([id, lbl]) => `<button type="button" class="plf-dev-btn${sessionState.cameraPreset === id ? ' is-active' : ''}" data-cam-preset="${id}" style="padding:5px 9px;font-size:11.5px;">${lbl}</button>`
                )
                .join('')}
            </div>
            <button type="button" id="plf-dev-wireframe-btn" class="plf-dev-btn${sessionState.wireframe ? ' is-active' : ''}" style="padding:5px 10px;font-size:11.5px;">
              ${sessionState.wireframe ? '🔲 Wireframe: AN' : '🔲 Wireframe: AUS'}
            </button>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:12px;">
          <div class="plf-dev-panel">
            <h4 class="plf-dev-section-title">🍯 Honey-After-Rain Grafik &amp; Post-FX [H]</h4>
            ${(() => {
              const hs = (typeof window !== 'undefined' && window._plf3D?.getHoneyState?.()) || {
                preset: 'honey_after_rain',
                wetness: 0.90,
                reflections: 0.85,
                honeyFilter: 0.86,
                ao: 0.76,
                bloom: 0.78,
              };
              const presets = [
                ['honey_after_rain', '🌧️🍯 Honey After-Rain'],
                ['honey_dusk', '🌇 Honey Dusk (Trocken)'],
                ['classic_day', '☀️ Klassik Tag'],
              ];
              const sliders = [
                ['wetness', 'Wetness / Pfützen-Stärke', 0, 1.35, 0.01, hs.wetness ?? 0.90],
                ['reflections', 'Reflexions-Intensität', 0, 1.5, 0.01, hs.reflections ?? 0.85],
                ['honeyFilter', 'Honey-Filter', 0, 1.35, 0.01, hs.honeyFilter ?? 0.86],
                ['ao', 'Ambient Occlusion (AO)', 0, 1.5, 0.01, hs.ao ?? 0.76],
                ['bloom', 'Selektiver Bloom', 0, 1.5, 0.01, hs.bloom ?? 0.78],
              ];
              return `
                <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:10px;">
                  ${presets
                    .map(
                      ([pid, lbl]) =>
                        `<button type="button" class="plf-dev-btn${hs.preset === pid ? ' plf-dev-btn-amber is-active' : ''}" data-honey-preset="${pid}" style="padding:5px 9px;font-size:11.5px;">${lbl}</button>`
                    )
                    .join('')}
                </div>
                <div style="display:grid;gap:7px;">
                  ${sliders
                    .map(
                      ([key, lbl, min, max, step, val]) => `
                      <label style="display:grid;gap:2px;font-size:11.5px;color:#cbd5e1;font-weight:700;">
                        <div style="display:flex;justify-content:space-between;">
                          <span>${lbl}</span>
                          <strong data-honey-val="${key}" style="color:#fde047;">${Number(val).toFixed(2)}</strong>
                        </div>
                        <input type="range" data-honey-slider="${key}" min="${min}" max="${max}" step="${step}" value="${Number(val)}" style="width:100%;accent-color:#f59e0b;cursor:pointer;" />
                      </label>
                    `
                    )
                    .join('')}
                </div>
              `;
            })()}
          </div>
          <div class="plf-dev-panel">
            <h4 class="plf-dev-section-title">📊 Live-Mesh-Telemetrie</h4>
            <div class="plf-dev-telemetry">
              <span>Dreiecke:</span><span id="plf-dev-tel-tris">–</span>
              <span>Meshes:</span><span id="plf-dev-tel-meshes">–</span>
              <span>BBox (L×H×B):</span><span id="plf-dev-tel-dims">–</span>
              <span>Quelle:</span><span id="plf-dev-tel-path" style="word-break:break-all;">–</span>
              <span>Animation:</span><span id="plf-dev-tel-anim">–</span>
            </div>
          </div>
          <div class="plf-dev-panel">
            <h4 class="plf-dev-section-title">🧭 1-Klick Map-Teleporter</h4>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:4px;">
              <select id="plf-dev-tp-cam" class="plf-dev-select" style="flex:1;" aria-label="Kamera-Modus">
                <option value="chase3d"${sessionState.teleportCamera === 'chase3d' ? ' selected' : ''}>🏎️ chase3d (Verfolger)</option>
                <option value="tilt3d"${sessionState.teleportCamera === 'tilt3d' ? ' selected' : ''}>🧊 tilt3d (Schrägblick)</option>
                <option value="top3d"${sessionState.teleportCamera === 'top3d' ? ' selected' : ''}>🦅 top3d (Vogelblick)</option>
                <option value="classic2d"${sessionState.teleportCamera === 'classic2d' ? ' selected' : ''}>🎨 classic2d (2D)</option>
              </select>
              <select id="plf-dev-tp-veh" class="plf-dev-select" style="flex:1;" aria-label="Fahrzeug">
                <option value="foot"${sessionState.teleportVehicle === 'foot' ? ' selected' : ''}>👟 Zu Fuß</option>
                ${VEHICLE_ORDER.map(
                  (vId) =>
                    `<option value="${vId}"${sessionState.teleportVehicle === vId ? ' selected' : ''}>${escapeHtml(VEHICLE_REGISTRY[vId]?.emoji || '🚘')} ${escapeHtml(VEHICLE_REGISTRY[vId]?.name || vId)}</option>`
                ).join('')}
              </select>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
              ${TELEPORT_PRESETS.map(
                (tp) => `<button type="button" class="plf-dev-btn plf-dev-btn-sky" data-tp-id="${tp.id}" style="justify-content:flex-start;font-size:11.5px;padding:6px 8px;white-space:normal;text-align:left;">${tp.emoji} ${escapeHtml(tp.label)}</button>`
              ).join('')}
            </div>
          </div>
        </div>
      </div>
    `;

    bodyEl.querySelectorAll('[data-honey-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pid = btn.getAttribute('data-honey-preset');
        const next = window._plf3D?.setHoneyPreset?.(pid);
        bodyEl.querySelectorAll('[data-honey-preset]').forEach((b) => {
          const active = b.getAttribute('data-honey-preset') === pid;
          b.classList.toggle('is-active', active);
          b.classList.toggle('plf-dev-btn-amber', active);
        });
        if (next) {
          for (const k of ['wetness', 'reflections', 'honeyFilter', 'ao', 'bloom']) {
            if (typeof next[k] === 'number') {
              const sl = bodyEl.querySelector(`[data-honey-slider="${k}"]`);
              const rd = bodyEl.querySelector(`[data-honey-val="${k}"]`);
              if (sl) sl.value = String(next[k]);
              if (rd) rd.textContent = Number(next[k]).toFixed(2);
            }
          }
        }
        setToast(`Grafik-Preset aktiviert: ${pid}`);
      });
    });

    bodyEl.querySelectorAll('[data-honey-slider]').forEach((sl) => {
      sl.addEventListener('input', () => {
        const key = sl.getAttribute('data-honey-slider');
        const val = Number(sl.value);
        const rd = bodyEl.querySelector(`[data-honey-val="${key}"]`);
        if (rd) rd.textContent = val.toFixed(2);
        window._plf3D?.setHoneyParams?.({ [key]: val });
      });
    });

    bodyEl.querySelector('#plf-dev-tp-cam')?.addEventListener('change', (e) => {
      sessionState.teleportCamera = e.target.value;
    });
    bodyEl.querySelector('#plf-dev-tp-veh')?.addEventListener('change', (e) => {
      sessionState.teleportVehicle = e.target.value;
    });
    bodyEl.querySelectorAll('[data-tp-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tp = TELEPORT_PRESETS.find((x) => x.id === btn.getAttribute('data-tp-id'));
        if (tp) performTeleport(tp);
      });
    });

    initInspector3D();
    setToast('3D-Inspektor, Honey-Grafikregler & Teleporter geladen.');
  }

  // ---- TAB 3: WINDOWS & MENUS ----
  function renderWindowsTab() {
    const houses = api.getResidentialHouses?.() || [];
    const buildings = getBuildingsList(deps);
    const streetGangs = api.getStreetGangDefs?.() || {};
    const gangEntries = Object.keys(streetGangs).length
      ? Object.entries(streetGangs).map(([id, g]) => ({ id, label: `${g?.emoji || '👥'} ${g?.name || id}` }))
      : [
          { id: 'street_trump', label: '🇺🇸 Trump-Gang' },
          { id: 'street_bloods', label: '🔴 Bloods' },
          { id: 'street_afd', label: '🔵 AfD-Gang' },
          { id: 'street_nazi', label: '⚫ Neo-Nazi-Gang' },
        ];

    bodyEl.innerHTML = `
      <div class="plf-dev-panel" style="margin-bottom:14px;">
        <h4 class="plf-dev-section-title">🪟 Eingabefenster, Dialoge &amp; System-Menüs</h4>
        <div class="plf-dev-grid">
          <div class="plf-dev-card">
            <div class="plf-dev-card-title">👗 Kleiderschrank</div>
            <div class="plf-dev-card-desc">4 Outfits für Tobi &amp; 3 Outfits für Anni live in 3D &amp; 2D wechseln.</div>
            <div class="plf-dev-card-foot">
              <span class="plf-dev-api-tag">openWardrobeTest</span>
              <button type="button" class="plf-dev-btn plf-dev-btn-amber" data-win-action="wardrobe">Öffnen</button>
            </div>
          </div>
          <div class="plf-dev-card">
            <div class="plf-dev-card-title">📦 Pokébox &amp; 23er-Pokédex</div>
            <div class="plf-dev-card-desc">Alle 23 Pokémon inkl. Brian Griffin, SpongeBob &amp; Shiny-Status.</div>
            <div class="plf-dev-card-foot">
              <span class="plf-dev-api-tag">openPokemonBoxTest</span>
              <button type="button" class="plf-dev-btn plf-dev-btn-amber" data-win-action="pokebox">Öffnen</button>
            </div>
          </div>
          <div class="plf-dev-card">
            <div class="plf-dev-card-title">🚪 Haus-Coup Tür-Fenster</div>
            <div class="plf-dev-card-controls">
              <select id="plf-dev-house-sel" aria-label="Haus wählen">
                ${
                  houses.length > 0
                    ? houses
                        .slice(0, 40)
                        .map(
                          (h, i) =>
                            `<option value="${i}"${sessionState.selectedHouseIdx === i ? ' selected' : ''}>#${i} ${escapeHtml(h.shortLabel || h.name || h.houseId || 'Haus')} (T${h.tier || 1} · ${escapeHtml(h.baseMode || '')})</option>`
                        )
                        .join('')
                    : `<option value="0">Haus #0 (Standard)</option><option value="stealth_cones">stealth_cones</option><option value="apartment_search">apartment_search</option><option value="sokoban_heist">sokoban_heist</option>`
                }
              </select>
            </div>
            <div class="plf-dev-card-foot">
              <span class="plf-dev-api-tag">openResidentialHouseTest</span>
              <button type="button" class="plf-dev-btn plf-dev-btn-amber" data-win-action="house">Öffnen</button>
            </div>
          </div>
          <div class="plf-dev-card">
            <div class="plf-dev-card-title">⌨️ Keybindings-Editor</div>
            <div class="plf-dev-card-controls">
              <select id="plf-dev-kb-sel" aria-label="Spiel wählen">
                ${['little_fighter', 'dstroy', 'love_worms', 'curve_fever', 'airhockey', 'doodle_jump']
                  .map((g) => `<option value="${g}"${sessionState.selectedKeybindGame === g ? ' selected' : ''}>${g}</option>`)
                  .join('')}
              </select>
            </div>
            <div class="plf-dev-card-foot">
              <span class="plf-dev-api-tag">openKeybindingsTest</span>
              <button type="button" class="plf-dev-btn plf-dev-btn-amber" data-win-action="keybinds">Öffnen</button>
            </div>
          </div>
          <div class="plf-dev-card">
            <div class="plf-dev-card-title">💶 Bestechung / Verhör</div>
            <div class="plf-dev-card-controls">
              <select id="plf-dev-bribe-sel" aria-label="Gebäude wählen">
                ${(buildings.length ? buildings.slice(0, 30) : [{ id: 'bank', name: 'Bank' }, { id: 'polizei', name: 'Polizei' }, { id: 'tum', name: 'TUM' }])
                  .map((b) => `<option value="${escapeHtml(b.id)}"${sessionState.selectedBribeBuilding === b.id ? ' selected' : ''}>${escapeHtml(b.name || b.id)}</option>`)
                  .join('')}
              </select>
            </div>
            <div class="plf-dev-card-foot">
              <span class="plf-dev-api-tag">openBribeTest</span>
              <button type="button" class="plf-dev-btn plf-dev-btn-amber" data-win-action="bribe">Öffnen</button>
            </div>
          </div>
          <div class="plf-dev-card">
            <div class="plf-dev-card-title">🧠 KI-Rätsel (TUM)</div>
            <div class="plf-dev-card-desc">Interaktives Prüfungs- &amp; Text-Eingabefenster.</div>
            <div class="plf-dev-card-foot">
              <span class="plf-dev-api-tag">openAiRiddleTest</span>
              <button type="button" class="plf-dev-btn plf-dev-btn-amber" data-win-action="airiddle">Öffnen</button>
            </div>
          </div>
          <div class="plf-dev-card">
            <div class="plf-dev-card-title">📞 Telefon-Worträtsel</div>
            <div class="plf-dev-card-desc">Wort-Rätsel über das Spiel-Telefon.</div>
            <div class="plf-dev-card-foot">
              <span class="plf-dev-api-tag">openPhoneRiddleTest</span>
              <button type="button" class="plf-dev-btn plf-dev-btn-amber" data-win-action="phoneriddle">Öffnen</button>
            </div>
          </div>
          <div class="plf-dev-card">
            <div class="plf-dev-card-title">🚨 Straßen-Gang-Begegnung</div>
            <div class="plf-dev-card-controls">
              <select id="plf-dev-gang-sel" aria-label="Gang wählen">
                ${gangEntries.map((g) => `<option value="${escapeHtml(g.id)}"${sessionState.selectedStreetGang === g.id ? ' selected' : ''}>${escapeHtml(g.label)}</option>`).join('')}
              </select>
            </div>
            <div class="plf-dev-card-foot">
              <span class="plf-dev-api-tag">triggerStreetGangTest</span>
              <button type="button" class="plf-dev-btn plf-dev-btn-rose" data-win-action="streetgang">Auslösen</button>
            </div>
          </div>
          <div class="plf-dev-card">
            <div class="plf-dev-card-title">🧊 3D-Showcase (Legacy)</div>
            <div class="plf-dev-card-desc">Klassisches V3.1 3D-Modelle-Showcase.</div>
            <div class="plf-dev-card-foot">
              <span class="plf-dev-api-tag">_plfOpen3DShowcase</span>
              <button type="button" class="plf-dev-btn plf-dev-btn-sky" data-win-action="showcase">Öffnen</button>
            </div>
          </div>
          <div class="plf-dev-card">
            <div class="plf-dev-card-title">📋 Zentrale &amp; Regeln</div>
            <div class="plf-dev-card-desc">Spiel-Übersicht oder Regelwerk direkt öffnen.</div>
            <div class="plf-dev-card-foot" style="justify-content:flex-end;gap:6px;">
              <button type="button" class="plf-dev-btn" data-win-action="zentrale">Zentrale</button>
              <button type="button" class="plf-dev-btn" data-win-action="rules">Regeln</button>
            </div>
          </div>
        </div>
      </div>

      <div class="plf-dev-panel">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px;">
          <h4 class="plf-dev-section-title" style="margin:0;border:none;padding:0;">🏢 Gebäude-Menü-Wähler (${buildings.length})</h4>
          <input type="search" id="plf-dev-bld-filter" class="plf-dev-input" placeholder="Gebäude filtern…" value="${escapeHtml(sessionState.buildingFilter)}" style="min-width:190px;padding:4px 8px;font-size:12px;" />
        </div>
        <div id="plf-dev-bld-list" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(205px,1fr));gap:6px;"></div>
      </div>
    `;

    bodyEl.querySelector('#plf-dev-house-sel')?.addEventListener('change', (e) => {
      const n = Number(e.target.value);
      sessionState.selectedHouseIdx = Number.isFinite(n) ? n : e.target.value;
    });
    bodyEl.querySelector('#plf-dev-kb-sel')?.addEventListener('change', (e) => {
      sessionState.selectedKeybindGame = e.target.value;
    });
    bodyEl.querySelector('#plf-dev-bribe-sel')?.addEventListener('change', (e) => {
      sessionState.selectedBribeBuilding = e.target.value;
    });
    bodyEl.querySelector('#plf-dev-gang-sel')?.addEventListener('change', (e) => {
      sessionState.selectedStreetGang = e.target.value;
    });

    bodyEl.querySelectorAll('[data-win-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.getAttribute('data-win-action');
        if (act === 'wardrobe') closeAndRun(() => api.openWardrobeTest?.(), 'Kleiderschrank');
        else if (act === 'pokebox') closeAndRun(() => api.openPokemonBoxTest?.(), 'Pokébox');
        else if (act === 'house') closeAndRun(() => api.openResidentialHouseTest?.(sessionState.selectedHouseIdx), 'Haus-Coup Tür');
        else if (act === 'keybinds') closeAndRun(() => api.openKeybindingsTest?.(sessionState.selectedKeybindGame), 'Keybindings');
        else if (act === 'bribe') closeAndRun(() => api.openBribeTest?.(sessionState.selectedBribeBuilding), 'Bestechung');
        else if (act === 'airiddle') closeAndRun(() => api.openAiRiddleTest?.(), 'KI-Rätsel');
        else if (act === 'phoneriddle') closeAndRun(() => api.openPhoneRiddleTest?.(), 'Telefon-Rätsel');
        else if (act === 'streetgang') closeAndRun(() => api.triggerStreetGangTest?.(sessionState.selectedStreetGang), 'Straßen-Gang');
        else if (act === 'showcase') closeAndRun(() => window._plfOpen3DShowcase?.(), '3D-Showcase');
        else if (act === 'zentrale') closeAndRun(() => api.openZentrale?.('overview'), 'Zentrale');
        else if (act === 'rules') closeAndRun(() => api.openRules?.(), 'Regeln');
      });
    });

    const bldListEl = bodyEl.querySelector('#plf-dev-bld-list');
    const bldFilter = bodyEl.querySelector('#plf-dev-bld-filter');

    function renderBuildings() {
      const q = sessionState.buildingFilter.trim().toLowerCase();
      const filtered = buildings.filter((b) => {
        if (!q) return true;
        return String(b.id || '').toLowerCase().includes(q) || String(b.name || '').toLowerCase().includes(q);
      });
      if (filtered.length === 0) {
        bldListEl.innerHTML = `<div style="grid-column:1/-1;color:#94a3b8;font-size:12px;font-weight:700;padding:10px;">Keine Gebäude über deps.getBuildings() gefunden.</div>`;
        return;
      }
      bldListEl.innerHTML = filtered
        .map(
          (b) => `
        <button type="button" class="plf-dev-btn" data-open-bld="${escapeHtml(b.id)}" style="justify-content:flex-start;text-align:left;white-space:normal;padding:6px 9px;font-size:11.5px;">
          <span>${escapeHtml(b.emoji || '🏢')}</span>
          <span style="overflow:hidden;text-overflow:ellipsis;">${escapeHtml(b.shortName || b.name || b.id)}</span>
        </button>
      `
        )
        .join('');
      bldListEl.querySelectorAll('[data-open-bld]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const bid = btn.getAttribute('data-open-bld');
          closeAndRun(() => {
            if (typeof deps?.openBuilding === 'function') deps.openBuilding(bid);
            else api.openBuilding?.(bid);
          }, `Gebäude ${bid}`);
        });
      });
    }

    bldFilter?.addEventListener('input', () => {
      sessionState.buildingFilter = bldFilter.value;
      renderBuildings();
    });
    renderBuildings();
    setToast(`${buildings.length} Gebäude-Menüs verfügbar.`);
  }

  // ---- TAB 4: CHEATS & STATUS ----
  function renderCheatsTab() {
    const gs = getGameState(deps);
    const pl = getActivePlayer(deps);
    const weapons = getWeaponsCatalog(deps);
    const activeIdx = gs?.activePlayerIndex ?? (pl?.id === 'mausi' || pl?.name?.toLowerCase?.().includes('anni') ? 1 : 0);

    const pName = pl ? pl.name || (activeIdx === 0 ? 'Tobi' : 'Anni') : 'Kein aktiver Spielstand';
    const pokeCount = pl ? new Set([...(pl.activePokemon || []), ...(pl.pokemonBox || [])]).size : 0;
    const shinyCount = pl ? POKEMON_ORDER.filter((k) => isPokemonShiny(pl, k)).length : 0;
    const crewCount = pl ? (pl.gangMembers || []).length : 0;
    const cleanStr = pl ? `${Math.round(pl.cleanMoney || 0).toLocaleString('de-DE')} €` : '–';
    const hotStr = pl ? `${Math.round(pl.hotMoney || 0).toLocaleString('de-DE')} €` : '–';
    const loveStr = pl ? `${Math.round(pl.lovePoints || 0).toLocaleString('de-DE')}` : '–';
    const hpStr = pl ? `${Math.round(pl.hp ?? 100)} / ${Math.round(pl.maxHp ?? 100)}` : '–';
    const statsStr = pl?.stats ? `${pl.stats.hirn ?? 0} / ${pl.stats.kraft ?? 0} / ${pl.stats.charme ?? 0}` : '–';
    const starsStr = pl ? `${pl.wantedLevel ?? 0} ★` : '–';
    const wepStr = pl?.equippedWeapon || '–';
    const vehStr = pl?.hijackedVehicleId || pl?.vehicleId || 'foot';

    bodyEl.innerHTML = `
      <div class="plf-dev-panel" style="margin-bottom:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
          <h4 class="plf-dev-section-title" style="margin:0;border:none;padding:0;">👤 Aktiver Held: ${escapeHtml(pName)}</h4>
          <div style="display:flex;gap:6px;">
            <button type="button" class="plf-dev-btn${activeIdx === 0 ? ' is-active' : ''}" data-switch-hero="0">🧢 Tobi · P1</button>
            <button type="button" class="plf-dev-btn${activeIdx === 1 ? ' is-active' : ''}" data-switch-hero="1">💖 Anni · P2</button>
          </div>
        </div>
        <div class="plf-dev-stats-grid">
          <div class="plf-dev-stat-tile"><div class="plf-dev-stat-k">Geld 💚</div><div class="plf-dev-stat-v" style="color:#4ade80;">${escapeHtml(cleanStr)}</div></div>
          <div class="plf-dev-stat-tile"><div class="plf-dev-stat-k">Schwarzgeld 🔥</div><div class="plf-dev-stat-v" style="color:#fb923c;">${escapeHtml(hotStr)}</div></div>
          <div class="plf-dev-stat-tile"><div class="plf-dev-stat-k">Herzen ❤️</div><div class="plf-dev-stat-v" style="color:#f472b6;">${escapeHtml(loveStr)}</div></div>
          <div class="plf-dev-stat-tile"><div class="plf-dev-stat-k">HP</div><div class="plf-dev-stat-v" style="color:#38bdf8;">${escapeHtml(hpStr)}</div></div>
          <div class="plf-dev-stat-tile"><div class="plf-dev-stat-k">Hirn / Kraft / Charme</div><div class="plf-dev-stat-v" style="font-size:13.5px;">${escapeHtml(statsStr)}</div></div>
          <div class="plf-dev-stat-tile"><div class="plf-dev-stat-k">Fahndung</div><div class="plf-dev-stat-v" style="color:#facc15;">${escapeHtml(starsStr)}</div></div>
          <div class="plf-dev-stat-tile"><div class="plf-dev-stat-k">Waffe</div><div class="plf-dev-stat-v" style="font-size:12.5px;">${escapeHtml(wepStr)}</div></div>
          <div class="plf-dev-stat-tile"><div class="plf-dev-stat-k">Fahrzeug</div><div class="plf-dev-stat-v" style="font-size:12.5px;">${escapeHtml(vehStr)}</div></div>
          <div class="plf-dev-stat-tile"><div class="plf-dev-stat-k">Pokémon</div><div class="plf-dev-stat-v" style="color:#c084fc;">${pokeCount} / 23${shinyCount ? ` · ✨${shinyCount}` : ''}</div></div>
          <div class="plf-dev-stat-tile"><div class="plf-dev-stat-k">Crew</div><div class="plf-dev-stat-v" style="color:#fbbf24;">${crewCount} / 24</div></div>
        </div>
      </div>

      ${
        !pl
          ? `<div style="padding:14px;border:2px dashed #fb7185;border-radius:12px;color:#fda4af;font-weight:800;margin-bottom:12px;">Hinweis: Starte zuerst ein Spiel, um Live-Cheats auf den aktiven Charakter anzuwenden.</div>`
          : ''
      }

      <div class="plf-dev-grid" style="grid-template-columns:repeat(auto-fill,minmax(290px,1fr));">
        <div class="plf-dev-panel">
          <h4 class="plf-dev-section-title">💰 Geld &amp; Herzen</h4>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="plf-dev-btn plf-dev-btn-emerald" data-cheat="money_1k">+1.000 € 💚</button>
            <button type="button" class="plf-dev-btn plf-dev-btn-emerald" data-cheat="money_10k">+10.000 € 💚</button>
            <button type="button" class="plf-dev-btn" style="background:#f97316;color:#090d16;" data-cheat="hot_5k">+5.000 € 🔥</button>
            <button type="button" class="plf-dev-btn plf-dev-btn-rose" data-cheat="love_2500">+2.500 ❤️</button>
          </div>
        </div>

        <div class="plf-dev-panel">
          <h4 class="plf-dev-section-title">💪 Stats &amp; HP</h4>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="plf-dev-btn plf-dev-btn-amber" data-cheat="stats_85">Alle Stats → 85 · Endboss-Ready</button>
            <button type="button" class="plf-dev-btn plf-dev-btn-sky" data-cheat="heal_full">HP 100% heilen</button>
            <button type="button" class="plf-dev-btn plf-dev-btn-rose" data-cheat="dmg_25">−25 HP testen</button>
          </div>
        </div>

        <div class="plf-dev-panel">
          <h4 class="plf-dev-section-title">⭐ Fahndungs-Sterne</h4>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${[0, 1, 2, 3, 4, 5]
              .map(
                (s) =>
                  `<button type="button" class="plf-dev-btn${(pl?.wantedLevel ?? -1) === s ? ' is-active' : ''}" data-cheat-stars="${s}">${s} ★</button>`
              )
              .join('')}
          </div>
        </div>

        <div class="plf-dev-panel">
          <h4 class="plf-dev-section-title">🔫 Waffen-Arsenal · 24 Modelle</h4>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            <button type="button" class="plf-dev-btn plf-dev-btn-amber" data-cheat="unlock_weapons">Alle 24 Waffen freischalten</button>
            <div style="display:flex;gap:6px;width:100%;">
              <select id="plf-dev-weapon-sel" class="plf-dev-select" style="flex:1;" aria-label="Waffe wählen">
                ${weapons
                  .map(
                    (w) =>
                      `<option value="${escapeHtml(w.id)}"${sessionState.selectedWeaponId === w.id ? ' selected' : ''}>${escapeHtml(w.label)}</option>`
                  )
                  .join('')}
              </select>
              <button type="button" class="plf-dev-btn plf-dev-btn-sky" data-cheat="equip_weapon">Ausrüsten</button>
            </div>
          </div>
        </div>

        <div class="plf-dev-panel">
          <h4 class="plf-dev-section-title">🚗 Fahrzeug setzen · alle 22 Modelle</h4>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
            <button type="button" class="plf-dev-btn" data-cheat-veh="foot">👟 Zu Fuß</button>
            <button type="button" class="plf-dev-btn" data-cheat-veh="hoonicorn_v2">🦄 Hoonicorn V2</button>
            <button type="button" class="plf-dev-btn" data-cheat-veh="porsche_gt3_rs">🏆 Porsche GT3 RS</button>
            <button type="button" class="plf-dev-btn" data-cheat-veh="vw_beetle">🪲 VW Käfer</button>
            <button type="button" class="plf-dev-btn" data-cheat-veh="mercedes_lp608">🚛 Mercedes LP 608</button>
          </div>
          <div style="display:flex;gap:6px;width:100%;">
            <select id="plf-dev-allveh-sel" class="plf-dev-select" style="flex:1;" aria-label="Alle 22 Fahrzeuge">
              ${VEHICLE_ORDER.map(
                (vId) =>
                  `<option value="${vId}"${sessionState.selectedCheatVehicle === vId ? ' selected' : ''}>${escapeHtml(VEHICLE_REGISTRY[vId]?.emoji || '🚗')} ${escapeHtml(VEHICLE_REGISTRY[vId]?.name || vId)}</option>`
              ).join('')}
            </select>
            <button type="button" class="plf-dev-btn plf-dev-btn-sky" data-cheat="equip_selected_vehicle">Setzen</button>
          </div>
        </div>

        <div class="plf-dev-panel">
          <h4 class="plf-dev-section-title">✨ Pokémon · 23er-Dex &amp; Top-Crew</h4>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="plf-dev-btn plf-dev-btn-purple" data-cheat="all_pokemon">Alle 23 Pokémon fangen + 10 Bälle</button>
            <button type="button" class="plf-dev-btn plf-dev-btn-sky" data-cheat="award_shinies">✨ Shiny Relaxo &amp; Mew +25 %</button>
            <button type="button" class="plf-dev-btn plf-dev-btn-amber" data-cheat="top_crew">Top-Crew anheuern</button>
          </div>
          <div style="font-size:11px;color:#94a3b8;margin-top:4px;">
            Crew: ${TOP_CREW_IDS.map((id) => escapeHtml(GANG_CATALOG[id]?.name || id)).join(' · ')}
          </div>
        </div>
      </div>
    `;

    function mutatePlayer(label, fn) {
      const target = getActivePlayer(deps);
      if (!target) {
        setToast('Kein aktiver Spieler geladen.', true);
        return;
      }
      try {
        fn(target, getGameState(deps));
        syncHud(deps);
        renderCheatsTab();
        setToast(`✅ ${label}`);
      } catch (err) {
        console.error('[DeveloperMode] Cheat error:', err);
        setToast(`Fehler: ${label}`, true);
      }
    }

    bodyEl.querySelectorAll('[data-switch-hero]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-switch-hero'));
        if (typeof deps?.setActivePlayerIndex === 'function') {
          deps.setActivePlayerIndex(idx);
        } else {
          const state = getGameState(deps);
          if (state) state.activePlayerIndex = idx;
        }
        syncHud(deps);
        renderCheatsTab();
        setToast(`Aktiver Held gewechselt → ${idx === 0 ? 'Tobi' : 'Anni'}`);
      });
    });

    bodyEl.querySelector('#plf-dev-weapon-sel')?.addEventListener('change', (e) => {
      sessionState.selectedWeaponId = e.target.value;
    });

    bodyEl.querySelector('#plf-dev-allveh-sel')?.addEventListener('change', (e) => {
      sessionState.selectedCheatVehicle = e.target.value;
    });

    bodyEl.querySelectorAll('[data-cheat-stars]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const stars = Number(btn.getAttribute('data-cheat-stars'));
        mutatePlayer(`Fahndung auf ${stars} ★ gesetzt`, (p) => {
          p.wantedLevel = stars;
          if (stars === 0) p.jailTurns = 0;
        });
      });
    });

    bodyEl.querySelectorAll('[data-cheat-veh]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const vid = btn.getAttribute('data-cheat-veh');
        mutatePlayer(`Fahrzeug → ${vid}`, (p) => {
          p.vehicleId = vid;
          p.hijackedVehicleId = null;
        });
      });
    });

    bodyEl.querySelectorAll('[data-cheat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-cheat');
        if (id === 'money_1k') mutatePlayer('+1.000 € sauber 💚', (p) => { p.cleanMoney = (p.cleanMoney || 0) + 1000; });
        else if (id === 'money_10k') mutatePlayer('+10.000 € sauber 💚', (p) => { p.cleanMoney = (p.cleanMoney || 0) + 10000; });
        else if (id === 'hot_5k') mutatePlayer('+5.000 € schwarz 🔥', (p) => { p.hotMoney = (p.hotMoney || 0) + 5000; });
        else if (id === 'love_2500') mutatePlayer('+2.500 Herzen ❤️', (p) => { p.lovePoints = (p.lovePoints || 0) + 2500; });
        else if (id === 'stats_85') {
          mutatePlayer('Alle Stats → 85 · Endboss-Ready', (p) => {
            p.stats = { ...(p.stats || {}), hirn: 85, kraft: 85, charme: 85 };
          });
        } else if (id === 'heal_full') {
          mutatePlayer('HP auf 100%', (p) => {
            p.hp = p.maxHp ?? 100;
          });
        } else if (id === 'dmg_25') {
          if (typeof api.applyDamageTest === 'function') {
            api.applyDamageTest(25);
            syncHud(deps);
            renderCheatsTab();
            setToast('✅ −25 HP Schadenstest angewandt');
          } else {
            mutatePlayer('−25 HP angewandt', (p) => {
              p.hp = Math.max(0, (p.hp ?? 100) - 25);
            });
          }
        } else if (id === 'unlock_weapons') {
          mutatePlayer('Alle 24 Waffen freigeschaltet', (p) => {
            const existing = Array.isArray(p.weapons) ? p.weapons : ['faust'];
            p.weapons = Array.from(new Set([...existing, ...FULL_WEAPON_ORDER]));
          });
        } else if (id === 'equip_weapon') {
          const wid = sessionState.selectedWeaponId;
          mutatePlayer(`Waffe ausgerüstet: ${wid}`, (p) => {
            if (!Array.isArray(p.weapons)) p.weapons = ['faust'];
            if (!p.weapons.includes(wid)) p.weapons.push(wid);
            p.equippedWeapon = wid;
          });
        } else if (id === 'equip_selected_vehicle') {
          const vid = resolveValidVehicleId(sessionState.selectedCheatVehicle, 'porsche_gt3_rs');
          mutatePlayer(`Fahrzeug gesetzt: ${VEHICLE_REGISTRY[vid]?.name || vid}`, (p) => {
            p.vehicleId = vid;
            p.hijackedVehicleId = null;
          });
        } else if (id === 'all_pokemon') {
          mutatePlayer(`Alle ${POKEMON_ORDER.length} Pokémon gefangen + 10 Bälle!`, (p) => {
            ensurePokemonState(p);
            for (const pokeId of POKEMON_ORDER) {
              try {
                addCaughtPokemon(p, pokeId, 'Entwickler-Modus');
              } catch {
                // Continue even if already caught
              }
            }
            p.pokeballs = p.pokeballs || {};
            p.pokeballs.pokeball = (p.pokeballs.pokeball || 0) + 10;
            p.pokeballs.superball = (p.pokeballs.superball || 0) + 10;
          });
        } else if (id === 'award_shinies') {
          mutatePlayer('✨ Shiny Relaxo & Shiny Mew (+25 % Werte) freigeschaltet!', (p) => {
            awardShinyPokemon(p, 'relaxo', 'Entwickler-Modus');
            awardShinyPokemon(p, 'mew', 'Entwickler-Modus');
          });
        } else if (id === 'top_crew') {
          mutatePlayer('Top-Crew angeheuert!', (p) => {
            ensureGangRoster(p);
            for (const cid of TOP_CREW_IDS) {
              try {
                hireGangMember(p, cid);
              } catch {
                // Fallback direct append
              }
              if (!Array.isArray(p.gangMembers)) p.gangMembers = [];
              if (!p.gangMembers.includes(cid)) p.gangMembers.push(cid);
            }
          });
        }
      });
    });
  }

  function renderActiveTab() {
    if (sessionState.activeTab === 'minigames') renderMinigamesTab();
    else if (sessionState.activeTab === 'models') renderModelsTab();
    else if (sessionState.activeTab === 'windows') renderWindowsTab();
    else if (sessionState.activeTab === 'cheats') renderCheatsTab();
  }

  // ---- KEYBOARD NAVIGATION ----
  function onKeyDown(e) {
    if (closed || e.defaultPrevented) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const rawTarget = e.composedPath?.()?.[0] || e.target;
    const tag = (rawTarget?.tagName || '').toLowerCase();
    const isSelect = tag === 'select';
    const isNativeControl =
      isSelect ||
      tag === 'input' ||
      tag === 'textarea' ||
      Boolean(rawTarget?.matches?.(':read-write, select, input[type="range"], [role="slider"]'));

    if (e.key === 'F9') {
      e.preventDefault();
      e.stopPropagation();
      close();
      return;
    }

    if (e.key === 'Escape') {
      if (isSelect) return;
      e.preventDefault();
      e.stopPropagation();
      close();
      return;
    }

    if (e.key === 'Tab' && !isSelect) {
      e.preventDefault();
      e.stopPropagation();
      const idx = TAB_ORDER.indexOf(sessionState.activeTab);
      const next = (idx + (e.shiftKey ? -1 : 1) + TAB_ORDER.length) % TAB_ORDER.length;
      switchTab(TAB_ORDER[next]);
      return;
    }

    if (isNativeControl) {
      // Allow Enter in search input to launch first visible minigame card
      if ((tag === 'input' || tag === 'textarea') && e.key === 'Enter' && sessionState.activeTab === 'minigames') {
        const firstBtn = bodyEl.querySelector('#plf-dev-mg-grid [data-launch-mg]');
        if (firstBtn) {
          e.preventDefault();
          e.stopPropagation();
          firstBtn.click();
        }
      }
      return;
    }

    if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
      e.preventDefault();
      e.stopPropagation();
      switchTab(TAB_ORDER[Number(e.key) - 1]);
      return;
    }

    const k = e.key.toLowerCase();
    if (e.key === 'ArrowDown' || k === 's') {
      if (moveKbdFocus('down')) {
        e.preventDefault();
        e.stopPropagation();
      }
    } else if (e.key === 'ArrowUp' || k === 'w') {
      if (moveKbdFocus('up')) {
        e.preventDefault();
        e.stopPropagation();
      }
    } else if (e.key === 'ArrowLeft' || k === 'a') {
      if (moveKbdFocus('left')) {
        e.preventDefault();
        e.stopPropagation();
      }
    } else if (e.key === 'ArrowRight' || k === 'd') {
      if (moveKbdFocus('right')) {
        e.preventDefault();
        e.stopPropagation();
      }
    } else if (e.key === 'Enter') {
      if (document.activeElement && document.activeElement.closest(`#${MODAL_ID}`) && document.activeElement !== document.body && document.activeElement.matches('button')) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      activateFocusedItem();
    }
  }

  function close({ silent = false } = {}) {
    if (closed) return;
    closed = true;
    window.removeEventListener('keydown', onKeyDown, true);
    disposeInspector3D();
    backdrop.remove();
    if (activeModalHandle?.backdrop === backdrop) {
      activeModalHandle = null;
    }
    if (!silent) {
      deps?.onClose?.();
    }
  }

  backdrop.querySelectorAll('[data-dev-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.getAttribute('data-dev-tab')));
  });
  closeBtn.addEventListener('click', () => close());
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  window.addEventListener('keydown', onKeyDown, true);

  activeModalHandle = { backdrop, close, switchTab };
  syncTabButtons();
  renderActiveTab();

  return { close, switchTab };
}
