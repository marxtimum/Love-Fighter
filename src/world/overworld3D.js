// Project Love Fighter v3.3.0 — Palworld Stylized 3D Overworld Engine
// - Smooth painterly blue-slate roads, cream limestone sidewalks & stone Isar bridges (roadNetwork3D.js)
// - Recessed 3D emerald river & undulating turquoise ocean with 3D vertex waves & shoreline foam (water3D.js)
// - Continuous 3D rolling green hills & snow-tipped Bavarian Alps horizon ring + golden daylight (atmosphere3D.js)
// - Living Towns: 20 real 3D .glb buildings/houses, 16 Quaternius 3D nature assets, fountains, cafés, markets, boats & seagulls (livingTowns3D.js)
// - Wind-swaying 3D grass tufts, flowering bushes, willows, palms & street props (foliage3D.js, streetProps3D.js)
// - All 23 Vehicles as real optimized 3D .glb models via vehicleRegistry.js & vehicleModelLoader3D.js
// - All 9 Human Character Archetypes (Tobi, Anni + 7 NPCs/Street Gangs) as outline-free rigged & animated Palworld 3D .glb rigs
// - Walk-only smooth on-foot locomotion, actively walking wild 3D Pokémon, and full 360° 3D camera rotation + camera-relative controls

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { MAP_DIMENSIONS } from './mapDataV2.js';
import {
  CAR_MODEL_CONFIGS,
  VEHICLE_ORDER,
  VEHICLE_REGISTRY,
  resolveValidVehicleId,
} from '../core/vehicleRegistry.js';
import {
  loadVehicleBundle,
  instantiateVehicle3D,
  disposeVehicleInstance,
} from './vehicleModelLoader3D.js';
import { buildAtmosphere3D } from './atmosphere3D.js';
import { createStylizedNpc3D } from './npcCharacters3D.js';
import { createCompactBadgeSprite } from './cityArchitecture3D.js';
import { getPlfWorld } from './index.js';
import { buildSplineRoadsAndRail3D } from './render3d/splineRoadsAndRail3D.js';
import { buildParksAndCoast3D } from './render3d/parksAndCoast3D.js';
import { buildLandmarksAndEstates3D } from './render3d/landmarksAndEstates3D.js';
import { buildWayfindingSignage3D } from './render3d/wayfindingSignage3D.js';
import { createPokemon3DSystem } from './render3d/pokemon3D.js';
import { createRadarAndGpsMap3D } from './hud/radarAndGpsMap3D.js';
import { applyPalworldStyle, getPalworldPbrStats } from './render3d/palworldMaterials.js';
import {
  HONEY_PRESETS,
  createHoneyPostProcessor,
  getHoneyGraphicsState,
  setHoneyGraphicsPreset,
  cycleHoneyGraphicsPreset,
  setHoneyGraphicsParams,
  onHoneyGraphicsChange,
} from './honeyPostProcessing3D.js';
import { resolveHero3DModelKey } from '../core/wardrobeSystem.js';

const TILE_SIZE = 10;
const WORLD_W = MAP_DIMENSIONS.width * TILE_SIZE;
const WORLD_H = MAP_DIMENSIONS.height * TILE_SIZE;
const SHADOW_HEX = 0x1e293b;

export const CAMERA_MODES = ['tilt3d', 'chase3d', 'top3d', 'classic2d'];

export const CAMERA_MODE_META = {
  tilt3d: { label: '🧊 3D-Schräg [B]', short: '3D-Schrägblick' },
  chase3d: { label: '🏎️ 3D-Chase [B]', short: '3D-Verfolger' },
  top3d: { label: '🦅 3D-Vogel [B]', short: '3D-Vogelblick' },
  classic2d: { label: '🎨 2D-Klassik [B]', short: '2D-Pop-Art' },
};

// Re-export central 23-vehicle registry config (single source of truth in vehicleRegistry.js)
export { CAR_MODEL_CONFIGS };

// True 1:1 human meter heights preserving Tobi : Anni proportion (~1.84 m vs ~1.76 m) relative to 4.4–4.9 m cars & 2.35 m doors
export const HERO_MODEL_CONFIGS = {
  tobi: {
    baseUrl: './assets/models/tobi_idle.glb',
    staticFallback: './assets/models/tobi.glb',
    clips: {
      idle: './assets/models/tobi_idle.glb',
      walk: './assets/models/tobi_walk.glb',
      run: './assets/models/tobi_run.glb',
    },
    label: 'Tobi (3D V3.3 Palworld)',
    subtitle: 'Athletisch-muskulös · Schnauzer · Fade-Undercut · Unterarm- & Handrücken-Tattoo',
    accent: '#f59e0b',
    targetHeight: 1.84,
    forwardOffsetY: 0,
  },
  anni: {
    baseUrl: './assets/models/anni_idle.glb',
    staticFallback: './assets/models/anni.glb',
    clips: {
      idle: './assets/models/anni_idle.glb',
      walk: './assets/models/anni_walk.glb',
      run: './assets/models/anni_run.glb',
    },
    label: 'Anni · Streetwear',
    subtitle: 'Schulterlanger Bob · Pink-Cap · Schwarzer Sport-BH & Cargo-Jeansrock',
    accent: '#ec4899',
    targetHeight: 1.76,
    forwardOffsetY: 0,
  },
  tobi_casual_leather: {
    baseUrl: './assets/models/tobi_casual_leather.glb',
    staticFallback: './assets/models/tobi_casual_leather.glb',
    clips: {
      idle: './assets/models/tobi_casual_leather.glb',
    },
    label: 'Tobi · Lederjacke',
    subtitle: 'Dunkelbraune Biker-Lederjacke · Weißes Shirt · Schwarze Jeans',
    accent: '#d97706',
    targetHeight: 1.84,
    forwardOffsetY: 0,
  },
  tobi_sport_mcfit: {
    baseUrl: './assets/models/tobi_sport_mcfit.glb',
    staticFallback: './assets/models/tobi_sport_mcfit.glb',
    clips: {
      idle: './assets/models/tobi_sport_mcfit.glb',
    },
    label: 'Tobi · Sport',
    subtitle: 'Schwarzes Stringer-Tanktop · Graue Gym-Shorts · Weiße Sneaker',
    accent: '#22c55e',
    targetHeight: 1.84,
    forwardOffsetY: 0,
  },
  tobi_date_sexy: {
    baseUrl: './assets/models/tobi_date_sexy.glb',
    staticFallback: './assets/models/tobi_date_sexy.glb',
    clips: {
      idle: './assets/models/tobi_date_sexy.glb',
    },
    label: 'Tobi · Date',
    subtitle: 'Schwarzes Seidenhemd · Silberkette · Anthrazit-Chino',
    accent: '#a855f7',
    targetHeight: 1.84,
    forwardOffsetY: 0,
  },
  anni_sport_mcfit: {
    baseUrl: './assets/models/anni_sport_mcfit.glb',
    staticFallback: './assets/models/anni_sport_mcfit.glb',
    clips: {
      idle: './assets/models/anni_sport_mcfit.glb',
    },
    label: 'Anni · Sport',
    subtitle: 'Schulterlanges Haar · Weißer Sport-BH · Graue Leggings',
    accent: '#38bdf8',
    targetHeight: 1.76,
    forwardOffsetY: 0,
  },
  anni_date_sexy: {
    baseUrl: './assets/models/anni_date_sexy.glb',
    staticFallback: './assets/models/anni_date_sexy.glb',
    clips: {
      idle: './assets/models/anni_date_sexy.glb',
    },
    label: 'Anni · Sexy Abend',
    subtitle: 'Schulterlanges Haar · Weinrote Spitzen-Corsage & Strapse',
    accent: '#e11d48',
    targetHeight: 1.76,
    forwardOffsetY: 0,
  },
};

export const NPC_MODEL_CONFIGS = {
  npc_trump: {
    baseUrl: './assets/models/npcs/npc_trump_idle.glb',
    staticFallback: './assets/models/npcs/npc_trump_idle.glb',
    clips: {
      idle: './assets/models/npcs/npc_trump_idle.glb',
      walk: './assets/models/npcs/npc_trump_walk.glb',
    },
    label: 'Donald Trump (3D V3.3 Palworld)',
    subtitle: 'Blonde Tolle · Navy-Anzug & lange rote Krawatte · Geriggt (Idle / Walk)',
    accent: '#f97316',
    targetHeight: 1.86,
    forwardOffsetY: 0,
  },
  npc_polizei: {
    baseUrl: './assets/models/npcs/npc_polizei_idle.glb',
    staticFallback: './assets/models/npcs/npc_polizei_idle.glb',
    clips: {
      idle: './assets/models/npcs/npc_polizei_idle.glb',
      walk: './assets/models/npcs/npc_polizei_walk.glb',
    },
    label: 'Münchner Polizist (3D V3.3 Palworld)',
    subtitle: 'Dienstmütze · Taktische Polizei-Weste · Geriggt (Idle / Walk)',
    accent: '#38bdf8',
    targetHeight: 1.82,
    forwardOffsetY: 0,
  },
  npc_oma: {
    baseUrl: './assets/models/npcs/npc_oma_idle.glb',
    staticFallback: './assets/models/npcs/npc_oma_idle.glb',
    clips: {
      idle: './assets/models/npcs/npc_oma_idle.glb',
      walk: './assets/models/npcs/npc_oma_walk.glb',
    },
    label: 'Wütende Spielplatz-Oma (3D V3.3 Palworld)',
    subtitle: 'Silberner Dutt · Brille · Flieder-Strickjacke & Handtasche · Geriggt (Idle / Walk)',
    accent: '#c084fc',
    targetHeight: 1.66,
    forwardOffsetY: 0,
  },
  npc_bloods: {
    baseUrl: './assets/models/npcs/npc_bloods_idle.glb',
    staticFallback: './assets/models/npcs/npc_bloods_idle.glb',
    clips: {
      idle: './assets/models/npcs/npc_bloods_idle.glb',
      walk: './assets/models/npcs/npc_bloods_walk.glb',
    },
    label: 'Bloods Street-Brawler (3D V3.3 Palworld)',
    subtitle: 'Rotes Bandana · Varsity-Jacke & Goldkette · Geriggt (Idle / Walk)',
    accent: '#ef4444',
    targetHeight: 1.83,
    forwardOffsetY: 0,
  },
  npc_afd: {
    baseUrl: './assets/models/npcs/npc_afd_idle.glb',
    staticFallback: './assets/models/npcs/npc_afd_idle.glb',
    clips: {
      idle: './assets/models/npcs/npc_afd_idle.glb',
      walk: './assets/models/npcs/npc_afd_walk.glb',
    },
    label: 'Wutbürger-Trupp (3D V3.3 Palworld)',
    subtitle: 'Hellblaues Sakko · Rot-Weißes Megafon · Geriggt (Idle / Walk)',
    accent: '#0284c7',
    targetHeight: 1.79,
    forwardOffsetY: 0,
  },
  npc_skinhead: {
    baseUrl: './assets/models/npcs/npc_skinhead_idle.glb',
    staticFallback: './assets/models/npcs/npc_skinhead_idle.glb',
    clips: {
      idle: './assets/models/npcs/npc_skinhead_idle.glb',
      walk: './assets/models/npcs/npc_skinhead_walk.glb',
    },
    label: 'Glatzen-Rowdy (3D V3.3 Palworld)',
    subtitle: 'Olivgrüne Bomberjacke · Schwere Stiefel · Geriggt (Idle / Walk)',
    accent: '#b45309',
    targetHeight: 1.84,
    forwardOffsetY: 0,
  },
  npc_citizen: {
    baseUrl: './assets/models/npcs/npc_citizen_idle.glb',
    staticFallback: './assets/models/npcs/npc_citizen_idle.glb',
    clips: {
      idle: './assets/models/npcs/npc_citizen_idle.glb',
      walk: './assets/models/npcs/npc_citizen_walk.glb',
    },
    label: 'Stadt-Passant (3D V3.3 Palworld)',
    subtitle: 'Freundlicher Fußgänger im Palworld-Look · Geriggt (Idle / Walk)',
    accent: '#10b981',
    targetHeight: 1.77,
    forwardOffsetY: 0,
  },
  npc_dark_magician_girl: {
    baseUrl: './assets/models/npcs/npc_dark_magician_girl_idle.glb',
    staticFallback: './assets/models/npcs/npc_dark_magician_girl_idle.glb',
    clips: {
      idle: './assets/models/npcs/npc_dark_magician_girl_idle.glb',
    },
    label: 'Dunkles Magier-Mädchen (3D V4.0)',
    subtitle: 'Blau-pinke Zauberinnen-Rüstung · Spitzhut & Zauberstab',
    accent: '#f472b6',
    targetHeight: 1.74,
    forwardOffsetY: 0,
  },
  npc_yugi_muto: {
    baseUrl: './assets/models/npcs/npc_yugi_muto_idle.glb',
    staticFallback: './assets/models/npcs/npc_yugi_muto_idle.glb',
    clips: {
      idle: './assets/models/npcs/npc_yugi_muto_idle.glb',
    },
    label: 'Yugi Muto (3D V4.0)',
    subtitle: 'Dreifarbiges Stachelhaar · Goldene Pyramiden-Kette & Duell-Scheibe',
    accent: '#a855f7',
    targetHeight: 1.72,
    forwardOffsetY: 0,
  },
  npc_stewie_griffin: {
    baseUrl: './assets/models/npcs/npc_stewie_griffin_idle.glb',
    staticFallback: './assets/models/npcs/npc_stewie_griffin_idle.glb',
    clips: {
      idle: './assets/models/npcs/npc_stewie_griffin_idle.glb',
    },
    label: 'Stewie Griffin (3D V4.0)',
    subtitle: 'Rote Latzhose · Gelbes Shirt & Sci-Fi-Strahlenpistole',
    accent: '#ef4444',
    targetHeight: 1.18,
    forwardOffsetY: 0,
  },
  npc_peter_griffin: {
    baseUrl: './assets/models/npcs/npc_peter_griffin_idle.glb',
    staticFallback: './assets/models/npcs/npc_peter_griffin_idle.glb',
    clips: {
      idle: './assets/models/npcs/npc_peter_griffin_idle.glb',
    },
    label: 'Peter Griffin (3D V4.0)',
    subtitle: 'Weißes Hemd · Grüne Hose · Runde Brille',
    accent: '#22c55e',
    targetHeight: 1.85,
    forwardOffsetY: 0,
  },
};

const ALL_CHARACTER_CONFIGS = {
  ...HERO_MODEL_CONFIGS,
  ...NPC_MODEL_CONFIGS,
};

const SHOWCASE_ITEMS = {
  tobi: { kind: 'hero', key: 'tobi', label: 'Tobi · Street', subtitle: HERO_MODEL_CONFIGS.tobi.subtitle, accent: '#f59e0b' },
  tobi_casual_leather: { kind: 'hero', key: 'tobi_casual_leather', label: 'Tobi · Lederjacke', subtitle: HERO_MODEL_CONFIGS.tobi_casual_leather.subtitle, accent: '#d97706' },
  tobi_sport_mcfit: { kind: 'hero', key: 'tobi_sport_mcfit', label: 'Tobi · Sport', subtitle: HERO_MODEL_CONFIGS.tobi_sport_mcfit.subtitle, accent: '#22c55e' },
  tobi_date_sexy: { kind: 'hero', key: 'tobi_date_sexy', label: 'Tobi · Date', subtitle: HERO_MODEL_CONFIGS.tobi_date_sexy.subtitle, accent: '#a855f7' },
  anni: { kind: 'hero', key: 'anni', label: 'Anni · Street', subtitle: HERO_MODEL_CONFIGS.anni.subtitle, accent: '#ec4899' },
  anni_sport_mcfit: { kind: 'hero', key: 'anni_sport_mcfit', label: 'Anni · Sport', subtitle: HERO_MODEL_CONFIGS.anni_sport_mcfit.subtitle, accent: '#38bdf8' },
  anni_date_sexy: { kind: 'hero', key: 'anni_date_sexy', label: 'Anni · Sexy Abend', subtitle: HERO_MODEL_CONFIGS.anni_date_sexy.subtitle, accent: '#e11d48' },
  npc_dark_magician_girl: { kind: 'hero', key: 'npc_dark_magician_girl', label: 'Magier-Mädchen', subtitle: NPC_MODEL_CONFIGS.npc_dark_magician_girl.subtitle, accent: '#f472b6' },
  npc_yugi_muto: { kind: 'hero', key: 'npc_yugi_muto', label: 'Yugi Muto', subtitle: NPC_MODEL_CONFIGS.npc_yugi_muto.subtitle, accent: '#a855f7' },
  npc_stewie_griffin: { kind: 'hero', key: 'npc_stewie_griffin', label: 'Stewie Griffin', subtitle: NPC_MODEL_CONFIGS.npc_stewie_griffin.subtitle, accent: '#ef4444' },
  npc_peter_griffin: { kind: 'hero', key: 'npc_peter_griffin', label: 'Peter Griffin', subtitle: NPC_MODEL_CONFIGS.npc_peter_griffin.subtitle, accent: '#22c55e' },
  mustang_fastback: {
    kind: 'car',
    key: 'mustang_fastback',
    label: 'Mustang Fastback',
    subtitle: CAR_MODEL_CONFIGS.mustang_fastback.subtitle,
    accent: '#38bdf8',
    spec: { bodyColor: '#475569', accentColor: '#111827' },
  },
  porsche_gt3_rs: {
    kind: 'car',
    key: 'porsche_gt3_rs',
    label: 'Porsche GT3 RS',
    subtitle: CAR_MODEL_CONFIGS.porsche_gt3_rs.subtitle,
    accent: '#f43f5e',
    spec: { bodyColor: '#f8fafc', accentColor: '#dc2626' },
  },
  npc_trump: { kind: 'hero', key: 'npc_trump', label: 'Donald Trump (3D)', subtitle: NPC_MODEL_CONFIGS.npc_trump.subtitle, accent: '#f97316' },
  npc_polizei: { kind: 'hero', key: 'npc_polizei', label: 'Polizei (3D)', subtitle: NPC_MODEL_CONFIGS.npc_polizei.subtitle, accent: '#38bdf8' },
  npc_oma: { kind: 'hero', key: 'npc_oma', label: 'Oma (3D)', subtitle: NPC_MODEL_CONFIGS.npc_oma.subtitle, accent: '#c084fc' },
};

const POKEMON_BIOME_RING = {
  water: 0x0ea5e9,
  beach: 0xf59e0b,
  forest: 0x22c55e,
  night: 0xa855f7,
  street: 0xef4444,
  park: 0x4ade80,
};

export function createToonGradientTexture() {
  // Bright, airy 4-band Palworld daylight ramp (soft lavender-sky shadow floor, zero muddy darks)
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

const enhancedTexCache = new WeakMap();

/**
 * Fast GPU-friendly Palworld vibrance & warm brightness polish via CSS canvas filter (zero JS per-pixel loop stalls!).
 */
function enhanceTextureToPalworld(srcTex) {
  if (!srcTex) return srcTex;
  if (enhancedTexCache.has(srcTex)) return enhancedTexCache.get(srcTex);
  try {
    const img = srcTex?.image;
    if (!img || typeof document === 'undefined') return srcTex;
    if (enhancedTexCache.has(img)) return enhancedTexCache.get(img);
    const w = Math.min(512, img.width || img.naturalWidth || 512);
    const h = Math.min(512, img.height || img.naturalHeight || 512);
    if (w < 8 || h < 8) return srcTex;

    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.filter = 'saturate(1.14) brightness(1.04)';
    ctx.drawImage(img, 0, 0, w, h);

    const out = new THREE.CanvasTexture(c);
    out.colorSpace = THREE.SRGBColorSpace;
    out.flipY = srcTex.flipY;
    out.wrapS = srcTex.wrapS;
    out.wrapT = srcTex.wrapT;
    out.anisotropy = 4;
    out.needsUpdate = true;
    enhancedTexCache.set(srcTex, out);
    enhancedTexCache.set(img, out);
    return out;
  } catch {
    return srcTex;
  }
}

/**
 * Palworld Stylized 3D Character Shader:
 * - ZERO THREE.BackSide black inverted-hull meshes (completely eliminates black eye-socket & upper-lip artifacts!)
 * - Disables self-shadow acne (`receiveShadow = false`) while keeping crisp ground shadows (`castShadow = true`)
 * - Combines soft matte 3D surface shading with a warm self-illuminated albedo floor so faces stay bright & crystal-clear
 */
export function applyPalworldCharacterShader(root, tintHex = null) {
  const tintColor = tintHex ? new THREE.Color(tintHex) : null;
  root.traverse((obj) => {
    if (obj.userData?.isInkHull) {
      obj.visible = false;
      return;
    }
    if (!obj.isMesh) return;

    if (obj.geometry && !obj.geometry.attributes.normal) {
      obj.geometry.computeVertexNormals();
    }

    obj.castShadow = true;
    obj.receiveShadow = false;

    const srcMat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    const rawTex = srcMat?.map || null;
    const palTex = rawTex ? enhanceTextureToPalworld(rawTex) : null;
    if (palTex) palTex.colorSpace = THREE.SRGBColorSpace;

    const baseCol = palTex
      ? new THREE.Color(0x9ca6b8)
      : (srcMat?.color?.clone?.() || new THREE.Color(0xf8fafc));
    if (tintColor && !palTex) baseCol.lerp(tintColor, 0.35);

    obj.material = new THREE.MeshStandardMaterial({
      color: baseCol,
      map: palTex || undefined,
      emissive: palTex ? new THREE.Color(0xfffcf5) : baseCol.clone().multiplyScalar(0.32),
      emissiveMap: palTex || undefined,
      emissiveIntensity: palTex ? 0.54 : 1.0,
      roughness: 0.88,
      metalness: 0.02,
    });
  });
}

/**
 * Measures the exact rest-pose Y rotation needed to align a humanoid rig's toes to +X forward.
 */
function measureSkeletonYawToPlusX(root, fallbackYaw = 0) {
  try {
    root.updateMatrixWorld(true);
    let lFoot = null;
    let lToe = null;
    let rFoot = null;
    let rToe = null;
    root.traverse((o) => {
      const nm = o.name || '';
      if (!lFoot && /^(L_Foot|LeftFoot)$/i.test(nm)) lFoot = o;
      if (!lToe && /^(L_ToeBase|LeftToe)$/i.test(nm)) lToe = o;
      if (!rFoot && /^(R_Foot|RightFoot)$/i.test(nm)) rFoot = o;
      if (!rToe && /^(R_ToeBase|RightToe)$/i.test(nm)) rToe = o;
    });
    const samples = [];
    const pf = new THREE.Vector3();
    const pt = new THREE.Vector3();
    if (lFoot && lToe) {
      lFoot.getWorldPosition(pf);
      lToe.getWorldPosition(pt);
      samples.push([pt.x - pf.x, pt.z - pf.z]);
    }
    if (rFoot && rToe) {
      rFoot.getWorldPosition(pf);
      rToe.getWorldPosition(pt);
      samples.push([pt.x - pf.x, pt.z - pf.z]);
    }
    if (samples.length === 0) return fallbackYaw;
    const fx = samples.reduce((s, v) => s + v[0], 0) / samples.length;
    const fz = samples.reduce((s, v) => s + v[1], 0) / samples.length;
    if (Math.hypot(fx, fz) < 0.005) return fallbackYaw;
    return Math.atan2(fz, fx);
  } catch {
    return fallbackYaw;
  }
}

const heroBundlePromiseCache = new Map();

/**
 * Delegates to central vehicleModelLoader3D.js for all 23 optimized GLB vehicles.
 */
export function loadBlenderCarBundle(loader, carId) {
  return loadVehicleBundle(loader, carId);
}

export function instantiateBlenderCar(bundle, { withHeadlights = true, paintColor = null, showShadow = true } = {}) {
  return instantiateVehicle3D(bundle, { withHeadlights, paintColor, showShadow });
}

function createProceduralDaylightEnv(renderer) {
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0xbad7f2);
    const domeGeo = new THREE.SphereGeometry(20, 16, 12);
    const domeMat = new THREE.MeshBasicMaterial({ color: 0xfff8e7, side: THREE.BackSide });
    envScene.add(new THREE.Mesh(domeGeo, domeMat));
    const groundMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x64748b })
    );
    groundMesh.position.y = -4;
    envScene.add(groundMesh);
    const sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    sunDisc.position.set(9, 11, 7);
    envScene.add(sunDisc);
    const skyBand = new THREE.Mesh(
      new THREE.CylinderGeometry(18, 18, 8, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc, side: THREE.BackSide })
    );
    skyBand.position.y = 3;
    envScene.add(skyBand);
    const rt = pmrem.fromScene(envScene, 0.04);
    domeGeo.dispose();
    domeMat.dispose();
    groundMesh.geometry.dispose();
    groundMesh.material.dispose();
    sunDisc.geometry.dispose();
    sunDisc.material.dispose();
    skyBand.geometry.dispose();
    skyBand.material.dispose();
    pmrem.dispose();
    return rt;
  } catch {
    return null;
  }
}

function buildProceduralCharacterMesh(colorHex, capHex, tallSlim = false, gradientMap) {
  const g = new THREE.Group();
  const skinMat = new THREE.MeshToonMaterial({ color: 0xf4c7a5, gradientMap });
  const topMat = new THREE.MeshToonMaterial({ color: colorHex, gradientMap });
  const bottomMat = new THREE.MeshToonMaterial({ color: tallSlim ? 0x3b6ea5 : 0x334155, gradientMap });
  const hairMat = new THREE.MeshToonMaterial({ color: tallSlim ? 0x6b4423 : 0x3f2d20, gradientMap });
  const capMat = new THREE.MeshToonMaterial({ color: capHex, gradientMap });

  const addBox = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };

  const legH = tallSlim ? 0.78 : 0.74;
  const legW = tallSlim ? 0.16 : 0.20;
  const torsoH = tallSlim ? 0.58 : 0.64;
  const torsoW = tallSlim ? 0.42 : 0.52;

  addBox(legW, legH, legW, tallSlim ? skinMat : bottomMat, 0, legH * 0.5, -0.13);
  addBox(legW, legH, legW, tallSlim ? skinMat : bottomMat, 0, legH * 0.5, 0.13);
  addBox(0.28, torsoH, torsoW, topMat, 0, legH + torsoH * 0.5, 0);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), skinMat);
  head.position.y = legH + torsoH + 0.26;
  g.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.235, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hair.position.copy(head.position);
  g.add(hair);

  if (tallSlim) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.1, 10), capMat);
    cap.position.set(0, head.position.y + 0.14, 0);
    g.add(cap);
  }
  return g;
}

/**
 * Loads any rigged hero or Palworld NPC bundle (`tobi`, `anni`, `npc_*`) with idle/walk(/run) AnimationClips.
 */
export function loadHeroRigBundle(loader, charKey) {
  const cfg = ALL_CHARACTER_CONFIGS[charKey];
  if (!cfg) return Promise.reject(new Error(`Unknown character ${charKey}`));
  if (heroBundlePromiseCache.has(charKey)) return heroBundlePromiseCache.get(charKey);

  const loadOne = (url) =>
    new Promise((resolve, reject) => {
      loader.load(url, resolve, undefined, reject);
    });

  const p = Promise.all([
    loadOne(cfg.clips.idle),
    cfg.clips.walk ? loadOne(cfg.clips.walk).catch(() => null) : Promise.resolve(null),
    cfg.clips.run ? loadOne(cfg.clips.run).catch(() => null) : Promise.resolve(null),
  ])
    .then(([idleGltf, walkGltf, runGltf]) => {
      const clips = {};
      if (idleGltf?.animations?.[0]) {
        const c = idleGltf.animations[0].clone();
        c.name = 'idle';
        clips.idle = c;
      }
      if (walkGltf?.animations?.[0]) {
        const c = walkGltf.animations[0].clone();
        c.name = 'walk';
        clips.walk = c;
      }
      if (runGltf?.animations?.[0]) {
        const c = runGltf.animations[0].clone();
        c.name = 'run';
        clips.run = c;
      } else if (clips.walk) {
        clips.run = clips.walk;
      }
      const hasClips = Object.keys(clips).length > 0;
      return { baseScene: idleGltf.scene, clips, cfg, rigged: hasClips };
    })
    .catch(() =>
      loadOne(cfg.staticFallback).then((g) => ({
        baseScene: g.scene,
        clips: {},
        cfg,
        rigged: false,
      }))
    )
    .catch((err) => {
      heroBundlePromiseCache.delete(charKey);
      throw err;
    });

  heroBundlePromiseCache.set(charKey, p);
  return p;
}

/**
 * Instantiates a fresh animated character instance from a loaded rig bundle using SkeletonUtils.clone.
 */
export function instantiateHeroInstance(bundle, _gradientMap, heightOverride = null) {
  const { baseScene, clips, cfg, rigged } = bundle;
  const wrapper = new THREE.Group();
  const root = rigged ? SkeletonUtils.clone(baseScene) : baseScene.clone(true);

  const yawOffset = rigged
    ? measureSkeletonYawToPlusX(root, cfg.forwardOffsetY)
    : cfg.forwardOffsetY;
  root.rotation.set(0, yawOffset, 0);
  root.updateMatrixWorld(true);

  const box0 = new THREE.Box3().setFromObject(root);
  const size0 = new THREE.Vector3();
  const center0 = new THREE.Vector3();
  box0.getSize(size0);
  box0.getCenter(center0);

  const targetH = heightOverride || cfg.targetHeight;
  const scale = targetH / Math.max(0.05, size0.y);
  root.scale.setScalar(scale);
  root.position.set(-center0.x * scale, -box0.min.y * scale, -center0.z * scale);

  applyPalworldCharacterShader(root);
  wrapper.add(root);

  let mixer = null;
  const actions = {};
  if (rigged && Object.keys(clips).length > 0) {
    mixer = new THREE.AnimationMixer(root);
    for (const [name, clip] of Object.entries(clips)) {
      const action = mixer.clipAction(clip);
      action.setLoop(THREE.LoopRepeat, Infinity);
      action.clampWhenFinished = false;
      actions[name] = action;
    }
    if (actions.idle) {
      actions.idle.play();
    }
  }

  let activeAnim = 'idle';
  const setAnimState = (nextName, speedScale = 1) => {
    if (!mixer) {
      activeAnim = nextName === 'run' ? 'walk' : nextName || 'idle';
      return;
    }
    const resolved = actions[nextName] ? nextName : (actions.walk && nextName === 'run' ? 'walk' : 'idle');
    if (!actions[resolved]) return;
    if (resolved === activeAnim) {
      actions[resolved].timeScale = speedScale;
      return;
    }
    const prev = actions[activeAnim];
    const next = actions[resolved];
    next.reset();
    next.setEffectiveTimeScale(speedScale);
    next.setEffectiveWeight(1);
    next.play();
    if (prev) prev.crossFadeTo(next, 0.22, false);
    activeAnim = resolved;
  };

  const updateProceduralMotion = (tSec, speed = 0, phaseSeed = 0) => {
    if (mixer) return;
    const moving = speed > 0.08 || activeAnim === 'walk' || activeAnim === 'run';
    if (moving) {
      const rate = Math.max(6.2, Math.min(9.5, 6.4 + speed * 1.4));
      const cyc = tSec * rate + phaseSeed;
      wrapper.position.y = Math.abs(Math.sin(cyc)) * 0.075;
      wrapper.rotation.x = Math.sin(cyc) * 0.052;
      wrapper.rotation.z = -0.055 - Math.abs(Math.cos(cyc)) * 0.025;
      wrapper.scale.set(1, 1, 1);
    } else {
      const breath = 1 + Math.sin(tSec * 2.4 + phaseSeed) * 0.015;
      wrapper.position.y = 0;
      wrapper.rotation.x = Math.sin(tSec * 1.3 + phaseSeed) * 0.014;
      wrapper.rotation.z = 0;
      wrapper.scale.set(1, breath, 1);
    }
  };

  return {
    wrapper,
    root,
    mixer,
    actions,
    setAnimState,
    updateProceduralMotion,
    getAnimState: () => activeAnim,
    rigged,
  };
}

function createRoundedContactShadow(radius = 0.65, opacity = 0.28) {
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 20).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: SHADOW_HEX, transparent: true, opacity, depthWrite: false })
  );
  m.position.y = 0.06;
  return m;
}

export function createOverworld3DController(canvas2D, zdGetter, deps = {}) {
  let mode = 'tilt3d';
  try {
    const saved = window.sessionStorage?.getItem('plf_3d_mode');
    if (saved && CAMERA_MODES.includes(saved)) mode = saved;
  } catch {
    // Ignore storage issues
  }

  let destroyed = false;
  let worldReady = false;
  let buildTimerId = null;
  let webglAvailable = true;
  let canvas3D = null;
  let orbitHudEl = null;
  let mapHudEl = null;
  let mapViewActive = false;
  let mapZoom = 0.22; // clamped [0.22, 1.55]
  let mapPanX = WORLD_W * 0.5;
  let mapPanZ = WORLD_H * 0.5;
  let isMapPanning = false;
  let mapGrabWorld = null;
  let prevFullOverviewFlag = false;
  const MAP_ZOOM_MIN = 0.155;
  const MAP_ZOOM_MAX = 1.55;
  let renderer = null;
  let scene = null;
  let camera = null;
  let groundTexture = null;
  let gradientMap = null;
  let facadeTextures = null;
  let rafId = null;
  let lastTime = performance.now();
  let fpsSmooth = 60;

  // 360° Free 3D Camera Orbit State & Exact 10° Chase Heading Steering
  let orbitYaw = 0;
  let orbitPitch = 0;
  const orbitHeld = { left: false, right: false };
  const chaseSteerHeld = { left: false, right: false, down: false };
  const CHASE_STEP_RAD = Math.PI / 18;
  const CHASE_MAX_STEER_RATE = 1.85; // Smooth responsive ~106°/s continuous turn rate
  let chaseSteerVelSmooth = 0;
  let isPointerOrbiting = false;
  let pointerDownX = 0;
  let pointerDownY = 0;
  let pointerLastX = 0;
  let pointerLastY = 0;
  let pointerDragDist = 0;
  let suppressNextClickUntil = 0;

  const gltfLoader = new GLTFLoader();
  const texLoader = new THREE.TextureLoader();
  const heroBundles = { tobi: null, anni: null };
  const npcBundles = {};
  const carBundles = {};
  const glbLoaded = { tobi: false, anni: false };
  let envRT = null;
  let showroomTurntable = null;
  const pokemonTexCache = new Map();

  let atmosphereCtrl = null;
  let honeyPostCtrl = null;
  let unsubHoneyHud = null;
  let roadsCtrl = null;
  let parksCtrl = null;
  let estatesCtrl = null;
  let signageCtrl = null;
  let pokemon3DCtrl = null;
  let radarCtrl = null;
  let waterCtrl = null;
  let foliageCtrl = null;
  let streetPropsCtrl = null;
  let livingTownsCtrl = null;
  let propStats = {};

  const playerActors = [null, null];
  const buildingEntries = [];
  const parkedCarSlots = [];
  const spinWheels = [];
  const spinDishes = [];
  const bobbers = [];
  let houseMeshCount = 0;
  let blockHouseCount = 0;
  let treeCount = 0;
  let gpsRibbonMesh = null;
  let lastGpsKey = '';

  const trafficGroup = new THREE.Group();
  const pedGroup = new THREE.Group();
  const rivalGroup = new THREE.Group();
  const playgroundKidsGroup = new THREE.Group();
  const pokeGroup = new THREE.Group();
  const driftGroup = new THREE.Group();
  const trafficPool = [];
  const pedPool = [];
  const rivalPool = [];
  const playgroundKidsPool = [];
  const pokePool = [];
  const driftPuffs = [];
  const skidMarks = [];
  let skidCooldown = 0;
  let chaseCamYaw = null;
  let lastRawBackward = false;

  const camTarget = new THREE.Vector3(WORLD_W * 0.5, 0, WORLD_H * 0.5);
  const camDesiredPos = new THREE.Vector3(WORLD_W * 0.5, 42, WORLD_H * 0.5 + 38);
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  const wrap = canvas2D?.parentElement;
  if (!wrap || !canvas2D) return null;

  wrap.style.position = 'relative';
  canvas3D = document.createElement('canvas');
  canvas3D.id = 'overworld-3d-canvas';
  canvas3D.style.cssText =
    'position:absolute;inset:0;width:100%;height:100%;display:block;z-index:2;border-radius:inherit;cursor:grab;touch-action:none;';
  wrap.appendChild(canvas3D);

  function updateHoneyHudBtn() {
    const btn = orbitHudEl?.querySelector('[data-orbit="honey"]');
    if (!btn) return;
    const gs = getHoneyGraphicsState();
    const meta = HONEY_PRESETS[gs.preset] || HONEY_PRESETS.honey_after_rain;
    btn.textContent = `${meta.label} [H]`;
  }

  function mountOrbitHud() {
    if (orbitHudEl) return;
    orbitHudEl = document.createElement('div');
    orbitHudEl.id = 'plf-3d-orbit-hud';
    orbitHudEl.style.cssText =
      'position:absolute;right:12px;bottom:10px;z-index:4;display:flex;align-items:center;gap:5px;padding:4px 8px;' +
      'background:rgba(15,23,42,0.82);backdrop-filter:blur(6px);border:1.5px solid rgba(148,163,184,0.45);' +
      'border-radius:999px;color:#f8fafc;font-family:"Space Grotesk",sans-serif;font-size:11.5px;font-weight:800;' +
      'box-shadow:0 4px 12px rgba(9,13,22,0.42);user-select:none;';
    const curMeta = HONEY_PRESETS[getHoneyGraphicsState().preset] || HONEY_PRESETS.honey_after_rain;
    orbitHudEl.innerHTML = `
      <button type="button" data-orbit="honey" title="Grafik-Preset wechseln (Honey After-Rain / Honey Dusk / Klassik Tag) [H]" style="background:#3b2314;color:#ffd485;border:1px solid rgba(255,184,77,0.65);border-radius:999px;padding:2px 9px;font-size:11px;font-weight:900;cursor:pointer;">${curMeta.label} [H]</button>
      <button type="button" data-orbit="left" title="Kamera links drehen [Q / Bild↑]" style="background:#1e293b;color:#fde047;border:1px solid rgba(253,224,71,0.45);border-radius:999px;padding:2px 9px;font-size:11.5px;font-weight:900;cursor:pointer;">⟲ Q</button>
      <button type="button" data-orbit="reset" title="360° Kamera per Maus ziehen · Blickwinkel zurücksetzen [C]" style="background:transparent;color:#e2e8f0;border:1px solid rgba(148,163,184,0.35);border-radius:999px;padding:2px 9px;font-size:11px;font-weight:800;cursor:pointer;">🎥 360° · Reset [C]</button>
      <button type="button" data-orbit="right" title="Kamera rechts drehen [R / Bild↓]" style="background:#1e293b;color:#fde047;border:1px solid rgba(253,224,71,0.45);border-radius:999px;padding:2px 9px;font-size:11.5px;font-weight:900;cursor:pointer;">R ⟳</button>
    `;
    const honeyBtn = orbitHudEl.querySelector('[data-orbit="honey"]');
    const leftBtn = orbitHudEl.querySelector('[data-orbit="left"]');
    const rightBtn = orbitHudEl.querySelector('[data-orbit="right"]');
    const resetBtn = orbitHudEl.querySelector('[data-orbit="reset"]');
    honeyBtn?.addEventListener('pointerdown', (e) => e.stopPropagation());
    honeyBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      cycleHoneyGraphicsPreset();
      updateHoneyHudBtn();
      syncStateSnapshot();
    });
    unsubHoneyHud = onHoneyGraphicsChange(() => {
      updateHoneyHudBtn();
    });

    const bindHold = (btn, dirKey, stepSign) => {
      if (!btn) return;
      let holdStart = 0;
      btn.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        holdStart = performance.now();
        orbitHeld[dirKey] = true;
      });
      const stop = (e) => {
        if (!orbitHeld[dirKey]) return;
        orbitHeld[dirKey] = false;
        if (performance.now() - holdStart < 170) {
          rotateCamera(stepSign * (Math.PI / 4));
        }
        e?.stopPropagation?.();
      };
      btn.addEventListener('pointerup', stop);
      btn.addEventListener('pointerleave', stop);
      btn.addEventListener('pointercancel', stop);
    };
    bindHold(leftBtn, 'left', -1);
    bindHold(rightBtn, 'right', 1);
    resetBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      resetCamera();
    });
    wrap.appendChild(orbitHudEl);
  }

  function clampMapPan() {
    mapPanX = Math.max(12, Math.min(WORLD_W - 12, mapPanX));
    mapPanZ = Math.max(10, Math.min(WORLD_H - 10, mapPanZ));
  }

  function updateMapHud() {
    if (!mapHudEl) return;
    const zd = zdGetter?.();
    const show = Boolean(mapViewActive && mode !== 'classic2d' && webglAvailable && !zd?.gpsOverlayOpen);
    mapHudEl.style.display = show ? 'flex' : 'none';
    const pctEl = mapHudEl.querySelector('[data-map-zoom-pct]');
    if (pctEl) pctEl.textContent = `${Math.round(mapZoom * 100)} %`;
  }

  function mountMapHud() {
    if (mapHudEl) return;
    mapHudEl = document.createElement('div');
    mapHudEl.id = 'plf-3d-map-hud';
    mapHudEl.style.cssText =
      'position:absolute;top:12px;left:12px;z-index:6;display:none;align-items:center;gap:6px;padding:5px 10px;' +
      'background:rgba(15,23,42,0.86);backdrop-filter:blur(8px);border:1.5px solid #38bdf8;' +
      'border-radius:999px;color:#f8fafc;font-family:"Space Grotesk",sans-serif;font-size:11.5px;font-weight:800;' +
      'box-shadow:0 6px 18px rgba(9,13,22,0.48);user-select:none;flex-wrap:wrap;max-width:calc(100% - 24px);';
    const btnStyle =
      'background:#1e293b;color:#f8fafc;border:1px solid rgba(56,189,248,0.45);border-radius:999px;' +
      'padding:2px 9px;font-size:11.5px;font-weight:900;cursor:pointer;line-height:1.35;';
    mapHudEl.innerHTML = `
      <span style="color:#7dd3fc;font-weight:900;white-space:nowrap;">🌍 3D-Karte</span>
      <span style="color:rgba(148,163,184,0.5);">·</span>
      <button type="button" data-map="zoom-out" title="Rauszoomen [-]" style="${btnStyle}">−</button>
      <span data-map-zoom-pct style="min-width:42px;text-align:center;color:#fde047;font-variant-numeric:tabular-nums;">22 %</span>
      <button type="button" data-map="zoom-in" title="Reinzoomen [+]" style="${btnStyle}">+</button>
      <span style="color:rgba(148,163,184,0.5);">·</span>
      <span style="color:#cbd5e1;font-size:10.5px;font-weight:700;white-space:nowrap;">✋ Ziehen / Pfeile: X/Y</span>
      <button type="button" data-map="center" title="Auf Spielfigur zentrieren [C]" style="${btnStyle}color:#bae6fd;">⌖ Figur [C]</button>
      <button type="button" data-map="exit" title="Zurück ins Spiel [V / ESC]" style="background:#0284c7;color:#ffffff;border:1px solid #7dd3fc;border-radius:999px;padding:2px 10px;font-size:11.5px;font-weight:900;cursor:pointer;line-height:1.35;">▶ Ins Spiel [V]</button>
    `;
    const stopAll = (el) => {
      if (!el) return;
      el.addEventListener('pointerdown', (e) => e.stopPropagation());
    };
    stopAll(mapHudEl);
    mapHudEl.querySelector('[data-map="zoom-out"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      setMapZoom(mapZoom / 1.18);
    });
    mapHudEl.querySelector('[data-map="zoom-in"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      setMapZoom(mapZoom * 1.18);
    });
    mapHudEl.querySelector('[data-map="center"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      centerMapOnPlayer();
    });
    mapHudEl.querySelector('[data-map="exit"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      exitMapView3D();
    });
    wrap.appendChild(mapHudEl);
  }

  function enterMapView3D(opts = {}) {
    const zd = zdGetter?.();
    mapViewActive = true;
    if (zd) zd.fullOverviewActive = true;
    prevFullOverviewFlag = true;
    const rawZoom = Number(opts.zoom ?? 0.22);
    mapZoom = Math.max(MAP_ZOOM_MIN, Math.min(MAP_ZOOM_MAX, Number.isFinite(rawZoom) ? rawZoom : 0.22));
    mapPanX = Number.isFinite(Number(opts.x)) ? Number(opts.x) : WORLD_W * 0.5;
    mapPanZ = Number.isFinite(Number(opts.z)) ? Number(opts.z) : WORLD_H * 0.5;
    clampMapPan();
    snapCameraNextFrame = false;
    chaseCamYaw = null;
    updateMapHud();
    if (orbitHudEl) orbitHudEl.style.display = 'none';
    if (atmosphereCtrl?.cloudsGroup) atmosphereCtrl.cloudsGroup.visible = false;
    radarCtrl?.setVisible?.(false);
    syncStateSnapshot();
    return { mapViewActive, mapZoom, mapPanX, mapPanZ };
  }

  function exitMapView3D() {
    const zd = zdGetter?.();
    mapViewActive = false;
    isMapPanning = false;
    mapGrabWorld = null;
    if (zd) zd.fullOverviewActive = false;
    prevFullOverviewFlag = false;
    updateMapHud();
    const hasModal = Boolean(document.querySelector('#plf-modal-backdrop'));
    const showPlayHud = mode !== 'classic2d' && webglAvailable && !zd?.gpsOverlayOpen;
    if (orbitHudEl) orbitHudEl.style.display = showPlayHud ? 'flex' : 'none';
    radarCtrl?.setVisible?.(showPlayHud && !hasModal);
    syncStateSnapshot();
    return { mapViewActive };
  }

  function toggleMapView3D() {
    return mapViewActive ? exitMapView3D() : enterMapView3D();
  }

  function setMapZoom(nextZoom, focusWorldPt = null) {
    const n = Number(nextZoom);
    if (!Number.isFinite(n)) return mapZoom;
    const clamped = Math.max(MAP_ZOOM_MIN, Math.min(MAP_ZOOM_MAX, n));
    if (
      focusWorldPt &&
      Number.isFinite(focusWorldPt.x) &&
      Number.isFinite(focusWorldPt.z) &&
      clamped > mapZoom
    ) {
      mapPanX += (focusWorldPt.x - mapPanX) * 0.18;
      mapPanZ += (focusWorldPt.z - mapPanZ) * 0.18;
    }
    mapZoom = clamped;
    clampMapPan();
    updateMapHud();
    syncStateSnapshot();
    return mapZoom;
  }

  function panMapBy(dxMeters = 0, dzMeters = 0) {
    mapPanX += Number(dxMeters) || 0;
    mapPanZ += Number(dzMeters) || 0;
    clampMapPan();
    syncStateSnapshot();
    return { mapPanX, mapPanZ };
  }

  function centerMapOnPlayer() {
    const state = deps.getState?.();
    const zd = zdGetter?.();
    const idx = state?.activePlayerIndex ?? 0;
    const ap = state?.players?.[idx];
    const vis = zd?.tokenVisuals?.[idx];
    if (ap || vis) {
      mapPanX = (vis?.x ?? ap?.wx ?? (ap?.x ?? 8) + 0.5) * TILE_SIZE;
      mapPanZ = (vis?.y ?? ap?.wy ?? (ap?.y ?? 6) + 0.5) * TILE_SIZE;
    }
    mapZoom = Math.max(mapZoom, 0.72);
    clampMapPan();
    updateMapHud();
    syncStateSnapshot();
    return { mapZoom, mapPanX, mapPanZ };
  }

  let snapCameraNextFrame = true;

  function rotateCamera(deltaYaw = 0, deltaPitch = 0) {
    orbitYaw = ((orbitYaw + Number(deltaYaw || 0) + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    orbitPitch = Math.max(-0.32, Math.min(0.42, orbitPitch + Number(deltaPitch || 0)));
    snapCameraNextFrame = true;
    syncStateSnapshot();
    return orbitYaw;
  }

  function resetCamera() {
    orbitYaw = 0;
    orbitPitch = 0;
    const state = deps.getState?.();
    const ap = state?.players?.[state.activePlayerIndex ?? 0];
    if (mode === 'chase3d' && ap) {
      chaseCamYaw = ap.heading ?? 0;
    }
    snapCameraNextFrame = true;
    syncStateSnapshot();
  }

  function collectAnimatedProps(root) {
    root.traverse((obj) => {
      if (obj.userData?.spinWheel) spinWheels.push(obj);
      if (obj.userData?.spinDish) spinDishes.push(obj);
      if (obj.userData?.bobPhase !== undefined && obj.userData?.bobBaseY !== undefined) {
        bobbers.push(obj);
      }
    });
  }

  function getPokemonTexture(pokeId) {
    if (!pokeId) return null;
    if (pokemonTexCache.has(pokeId)) return pokemonTexCache.get(pokeId);
    const tex = texLoader.load(`./assets/pokemon/${pokeId}.png`);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    pokemonTexCache.set(pokeId, tex);
    return tex;
  }

  function initThree() {
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvas3D,
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      webglAvailable = false;
      mode = 'classic2d';
      canvas3D.style.display = 'none';
      return false;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.4, 880);
    gradientMap = createToonGradientTexture();
    facadeTextures = null;

    // Honey After-Rain evening sky, PMREMGenerator HDRI env map, soft sunset shadows & Dynamic 8-PointLight Pool
    atmosphereCtrl = buildAtmosphere3D(scene, renderer);
    honeyPostCtrl = createHoneyPostProcessor(renderer, scene, camera);

    mountOrbitHud();
    mountMapHud();
    resize();
    bindEvents();
    applyModeVisibility();
    updateHudButton();
    buildTimerId = setTimeout(() => {
      buildTimerId = null;
      if (destroyed) return;
      buildWorldGeometry();
      scene.add(trafficGroup, pedGroup, rivalGroup, playgroundKidsGroup, pokeGroup, driftGroup);
      worldReady = true;
      syncStateSnapshot();
      loadHeroRigs();
      loadNpcRigs();
      loadAll3DCars();
    }, 16);
    return true;
  }

  function createParkedCarSlot(vId, spec) {
    const validId = resolveValidVehicleId(vId, 'vw_golf_gti');
    const slot = new THREE.Group();
    const paintColor = spec?.bodyColor || null;
    if (carBundles[validId]) {
      const realCar = instantiateVehicle3D(carBundles[validId], { paintColor, withHeadlights: false, withRoadLights: false });
      slot.add(realCar.group);
      parkedCarSlots.push({ slot, vId: validId, paintColor, upgraded: true });
    } else {
      parkedCarSlots.push({ slot, vId: validId, paintColor, upgraded: false });
    }
    return { group: slot, wheels: [] };
  }

  function buildAutohausShowroomCars(bp, plfWorld) {
    const ah = (bp?.specialBuildings || []).find((b) => b.id === 'autohaus');
    if (!ah) return;
    const seatY = Math.max(0, plfWorld.getGroundElevation(ah.wx, ah.wy));
    const baseX = ah.wx * TILE_SIZE;
    const baseZ = ah.wy * TILE_SIZE;

    // 1) Rotating turntable car inside the panoramic glass showroom (`porsche_gt3_rs`, scaled 0.84 to fit podium cleanly)
    showroomTurntable = new THREE.Group();
    showroomTurntable.name = 'Autohaus_Showroom_Turntable';
    showroomTurntable.position.set(baseX - 3.07, seatY + 0.38, baseZ - 0.84);
    scene.add(showroomTurntable);
    const ttSlot = new THREE.Group();
    ttSlot.scale.setScalar(0.84);
    showroomTurntable.add(ttSlot);
    if (carBundles.porsche_gt3_rs) {
      const inst = instantiateVehicle3D(carBundles.porsche_gt3_rs, { withHeadlights: false, withRoadLights: false, showShadow: false });
      ttSlot.add(inst.group);
      parkedCarSlots.push({ slot: ttSlot, vId: 'porsche_gt3_rs', paintColor: null, showShadow: false, upgraded: true });
    } else {
      parkedCarSlots.push({ slot: ttSlot, vId: 'porsche_gt3_rs', paintColor: null, showShadow: false, upgraded: false });
    }

    // 2) Two visual forecourt display cars well clear of showroom glass pillars and sidewalk edge
    const displayDefs = [
      { id: 'bmw_e36_m3', dx: -4.65, dz: 3.95, rotY: -0.46, paintColor: '#2563eb' },
      { id: 'lamborghini_diablo_sv', dx: 4.45, dz: 3.65, rotY: -2.68, paintColor: null },
    ];
    for (const d of displayDefs) {
      const slot = new THREE.Group();
      slot.name = `Autohaus_Forecourt_${d.id}`;
      slot.position.set(baseX + d.dx, seatY + 0.10, baseZ + d.dz);
      slot.rotation.y = d.rotY;
      scene.add(slot);
      if (carBundles[d.id]) {
        const inst = instantiateVehicle3D(carBundles[d.id], { paintColor: d.paintColor, withHeadlights: false, withRoadLights: true, showShadow: true });
        slot.add(inst.group);
        parkedCarSlots.push({ slot, vId: d.id, paintColor: d.paintColor, showShadow: true, upgraded: true });
      } else {
        parkedCarSlots.push({ slot, vId: d.id, paintColor: d.paintColor, showShadow: true, upgraded: false });
      }
    }
  }

  function upgradeParkedAndTrafficCars(loadedCarId) {
    const bundle = carBundles[loadedCarId];
    if (!bundle) return;
    for (const ps of parkedCarSlots) {
      if (!ps.upgraded && ps.vId === loadedCarId) {
        while (ps.slot.children.length > 0) ps.slot.remove(ps.slot.children[0]);
        const realCar = instantiateVehicle3D(bundle, {
          paintColor: ps.paintColor || null,
          withHeadlights: false,
          withRoadLights: ps.showShadow !== false,
          showShadow: ps.showShadow !== false,
        });
        ps.slot.add(realCar.group);
        ps.upgraded = true;
      }
    }
  }

  function buildWorldGeometry() {
    const plfWorld = getPlfWorld();
    const bp = plfWorld.blueprint;
    const roadGraph = plfWorld.roadGraph;

    // 1. Palworld Multi-Scale Terrain, Parks, Crescent Barranco Bay, Water Shader, Wind Grass & Quaternius Trees
    parksCtrl = buildParksAndCoast3D(bp, gltfLoader, plfWorld.spatialField);
    scene.add(parksCtrl.group);
    treeCount = parksCtrl.counts?.totalTrees || 0;

    // 2. Smooth Extruded 3D Spline Roads, Rounded Junctions, Arched Stone Bridges, S-Bahn + Live Train, [U] Portals & GPS Ribbon
    roadsCtrl = buildSplineRoadsAndRail3D(bp, roadGraph, gltfLoader);
    scene.add(roadsCtrl.group);

    // 3. Bespoke 3D Estates Assembler: ALL 41 Special Buildings, 10 Landmarks, 32 Haus-Coup + 30 Row Houses (ZERO wallpaper boxes!)
    estatesCtrl = buildLandmarksAndEstates3D(scene, bp, gltfLoader, plfWorld.spatialField);
    scene.add(estatesCtrl.group);
    buildingEntries.length = 0;
    for (const be of estatesCtrl.buildingEntries) buildingEntries.push(be);
    houseMeshCount = (bp.residentialHouses || []).length;
    blockHouseCount = (bp.rowHouses || []).length;
    buildAutohausShowroomCars(bp, plfWorld);

    // 3b. 3D Wayfinding & Landmark Signage (`wayfindingSignage3D.js`)
    signageCtrl = buildWayfindingSignage3D(scene, bp, roadGraph);
    if (signageCtrl?.group && !signageCtrl.group.parent) {
      scene.add(signageCtrl.group);
    }

    // 4. All 21 Articulated 3D Pokémon GLBs + Live 3D Palworld Companion Pokémon (ZERO 2D sprite billboards!)
    pokemon3DCtrl = createPokemon3DSystem(scene, gltfLoader, {
      getGroundElevation: (wx, wy) => plfWorld.getGroundElevation(wx, wy),
    });
    pokemon3DCtrl.preloadAll();

    // 5. Rotating Bottom-Right 3D-Chase Radar / Minimap HUD (`#plf-3d-minimap`)
    const hudHost = canvas2D.parentElement || document.body;
    radarCtrl = createRadarAndGpsMap3D(hudHost, {
      getBlueprint: () => bp,
      getState: () => deps.getState?.(),
      getGpsRoute: () => {
        const zd = zdGetter();
        const st = deps.getState?.();
        const ap = st?.players?.[st.activePlayerIndex ?? 0];
        if (!zd?.gpsEnabled || !zd?.gpsTargetId || !ap) return null;
        return plfWorld.getCachedGpsRoute(ap.wx ?? ap.x + 0.5, ap.wy ?? ap.y + 0.5, zd.gpsTargetId);
      },
      onOpenFullMap: () => zdGetter()?.toggleGpsOverlay?.(),
      getRegionLabel: (wx, wy) => plfWorld.getRegionAt(wx, wy),
    });

    propStats = {
      roads: roadsCtrl.stats,
      parks: parksCtrl.counts,
      estates: estatesCtrl.getStats(),
      signage: signageCtrl?.stats || null,
      overlapCount: plfWorld.getOverlapReport()?.overlapCount ?? 0,
    };
  }

  function rebuildPlayerActors() {
    for (let i = 0; i < 2; i++) {
      if (playerActors[i]) {
        scene.remove(playerActors[i].group);
        playerActors[i] = null;
      }
    }
  }

  function clearNpcPools() {
    while (pedPool.length > 0) {
      const p = pedPool.pop();
      pedGroup.remove(p.group);
    }
    while (rivalPool.length > 0) {
      const r = rivalPool.pop();
      rivalGroup.remove(r.group);
    }
    while (playgroundKidsPool.length > 0) {
      const k = playgroundKidsPool.pop();
      playgroundKidsGroup.remove(k.group);
    }
  }

  const pendingHeroLoads = new Set();

  function ensureHeroBundleLoaded(heroKey) {
    if (!heroKey || !HERO_MODEL_CONFIGS[heroKey]) return;
    if (heroBundles[heroKey] || pendingHeroLoads.has(heroKey)) return;
    pendingHeroLoads.add(heroKey);
    loadHeroRigBundle(gltfLoader, heroKey)
      .then((bundle) => {
        if (destroyed) return;
        heroBundles[heroKey] = bundle;
        glbLoaded[heroKey] = true;
        rebuildPlayerActors();
        syncStateSnapshot();
      })
      .catch(() => {
        glbLoaded[heroKey] = false;
      })
      .finally(() => {
        pendingHeroLoads.delete(heroKey);
      });
  }

  function loadHeroRigs() {
    for (const heroKey of Object.keys(HERO_MODEL_CONFIGS)) {
      ensureHeroBundleLoaded(heroKey);
    }
  }

  function loadNpcRigs() {
    for (const npcKey of Object.keys(NPC_MODEL_CONFIGS)) {
      loadHeroRigBundle(gltfLoader, npcKey)
        .then((bundle) => {
          if (destroyed) return;
          npcBundles[npcKey] = bundle;
          glbLoaded[npcKey] = true;
          clearNpcPools();
          syncStateSnapshot();
        })
        .catch(() => {
          glbLoaded[npcKey] = false;
        });
    }
  }

  function loadAll3DCars() {
    const allKeys = Object.keys(CAR_MODEL_CONFIGS);
    const state = deps.getState?.();
    const priority = new Set([
      'porsche_gt3_rs',
      'bmw_e36_m3',
      'lamborghini_diablo_sv',
      'vw_golf_gti',
      'renault_logan',
      'hyundai_pony',
      'fiat_punto_gt',
      'suzuki_carry',
      'mini_jcw',
      'vw_beetle',
    ]);
    for (const pl of state?.players || []) {
      const v = resolveValidVehicleId(pl?.hijackedVehicleId || pl?.vehicleId, null);
      if (v && v !== 'foot') priority.add(v);
    }
    const queue = [
      ...allKeys.filter((k) => priority.has(k)),
      ...allKeys.filter((k) => !priority.has(k)),
    ];
    let cursor = 0;
    const maxConcurrent = 3;

    const needsPlayerRebuild = (carKey) => {
      const st = deps.getState?.();
      for (const pl of st?.players || []) {
        const v = resolveValidVehicleId(pl?.hijackedVehicleId || pl?.vehicleId, 'foot');
        if (v === carKey) return true;
      }
      return false;
    };

    function pump() {
      if (destroyed) return;
      while (cursor < queue.length && activeCarLoads < maxConcurrent) {
        const carKey = queue[cursor++];
        activeCarLoads++;
        loadBlenderCarBundle(gltfLoader, carKey)
          .then((bundle) => {
            if (destroyed) return;
            carBundles[carKey] = bundle;
            glbLoaded[carKey] = true;
            upgradeParkedAndTrafficCars(carKey);
            if (needsPlayerRebuild(carKey)) rebuildPlayerActors();
            syncStateSnapshot();
          })
          .catch(() => {
            glbLoaded[carKey] = false;
          })
          .finally(() => {
            activeCarLoads--;
            pump();
          });
      }
    }
    let activeCarLoads = 0;
    pump();
  }

  function resolveDesiredHeroBundleKey(playerIdx, playerObj, activeBuildingId = null) {
    const isTobi = playerObj?.id === 'prollo' || (playerObj?.id !== 'mausi' && playerIdx === 0);
    const defaultKey = isTobi ? 'tobi' : 'anni';
    const rawKey = resolveHero3DModelKey(playerObj || { id: isTobi ? 'prollo' : 'mausi' }, activeBuildingId);
    const desiredKey = HERO_MODEL_CONFIGS[rawKey] ? rawKey : defaultKey;
    if (!heroBundles[desiredKey]) {
      ensureHeroBundleLoaded(desiredKey);
    }
    const activeKey = heroBundles[desiredKey] ? desiredKey : (heroBundles[defaultKey] ? defaultKey : null);
    return { isTobi, desiredKey, activeKey };
  }

  function createPlayerActor(playerIdx, playerObj, activeBuildingId = null) {
    const rawVid = playerObj?.hijackedVehicleId || playerObj?.vehicleId || 'foot';
    const vId = resolveValidVehicleId(rawVid, 'foot');
    const { isTobi, desiredKey, activeKey } = resolveDesiredHeroBundleKey(playerIdx, playerObj, activeBuildingId);

    const root = new THREE.Group();
    let wheels = [];
    let headlights = null;
    let heroInst = null;
    let loadedVeh = false;

    if (vId === 'foot') {
      if (activeKey && heroBundles[activeKey]) {
        heroInst = instantiateHeroInstance(heroBundles[activeKey], gradientMap);
        root.add(heroInst.wrapper);
      } else {
        root.add(
          buildProceduralCharacterMesh(isTobi ? 0x7c5b43 : 0x111827, isTobi ? 0xf59e0b : 0xec4899, !isTobi, gradientMap)
        );
      }
      root.add(createRoundedContactShadow(0.62, 0.30));
      const pRing = new THREE.Mesh(
        new THREE.RingGeometry(0.64, 0.80, 28).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: isTobi ? 0xf59e0b : 0xec4899, side: THREE.DoubleSide })
      );
      pRing.position.y = 0.07;
      root.add(pRing);
    } else if (carBundles[vId]) {
      const carObj = instantiateVehicle3D(carBundles[vId], { withHeadlights: true });
      root.add(carObj.group);
      wheels = carObj.wheels || [];
      headlights = carObj.headlightGroup || null;
      loadedVeh = true;
    } else {
      loadVehicleBundle(gltfLoader, vId)
        .then((bundle) => {
          if (destroyed) return;
          carBundles[vId] = bundle;
          glbLoaded[vId] = true;
          upgradeParkedAndTrafficCars(vId);
          rebuildPlayerActors();
        })
        .catch(() => {});
    }

    scene.add(root);
    return {
      group: root,
      currentKind:
        vId === 'foot'
          ? `foot_${activeKey || 'proc'}_want_${desiredKey}`
          : `${vId}_${loadedVeh ? 'blenderglb' : 'loading'}`,
      heroModelKey: vId === 'foot' ? (activeKey || desiredKey) : null,
      desiredHeroModelKey: desiredKey,
      vehicleId: vId,
      wheels,
      headlights,
      heroInst,
      spinAngle: 0,
    };
  }

  function createNpcActor(npcKey, fallbackRole = 'pedestrian', badgeInfo = null) {
    const group = new THREE.Group();
    let rigInst = null;
    let fallbackNpc = null;

    const isFemaleCitizen = npcKey === 'npc_citizen_f';
    const resolvedBundle = npcBundles[npcKey] || (isFemaleCitizen ? npcBundles.npc_citizen : null);

    if (resolvedBundle) {
      rigInst = instantiateHeroInstance(resolvedBundle, gradientMap, isFemaleCitizen ? 1.68 : null);
      if (isFemaleCitizen && rigInst.root) {
        applyPalworldCharacterShader(rigInst.root, '#f472b6');
      }
      group.add(rigInst.wrapper);
      group.add(createRoundedContactShadow(isFemaleCitizen ? 0.52 : 0.56, 0.25));
    } else {
      const paletteOverride = isFemaleCitizen
        ? { topColor: '#ec4899', bottomColor: '#1e3a8a', hairColor: '#b45309', heightScale: 0.95 }
        : {};
      fallbackNpc = createStylizedNpc3D(fallbackRole, paletteOverride, gradientMap);
      fallbackNpc.group.scale.setScalar(0.84);
      group.add(fallbackNpc.group);
    }

    let badge = null;
    let badgeBaseW = 1;
    let badgeBaseH = 1;
    if (badgeInfo) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.68, 0.88, 24).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: badgeInfo.colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
      );
      ring.position.y = 0.08;
      group.add(ring);

      badge = createCompactBadgeSprite(
        badgeInfo.label,
        badgeInfo.accentCss,
        'rgba(15,23,42,0.9)',
        '#fef08a'
      );
      badge.scale.multiplyScalar(0.42);
      badgeBaseW = badge.scale.x;
      badgeBaseH = badge.scale.y;
      badge.position.set(0, 2.22, 0);
      group.add(badge);
    }

    return {
      group,
      npcKey,
      rigInst,
      fallbackNpc,
      update(dt, tSec, speed, phase = 0) {
        if (badge && camera) {
          const dist = camera.position.distanceTo(group.position);
          const nearScale = mode === 'chase3d' ? Math.max(0.42, Math.min(1.0, dist / 24)) : 1.0;
          badge.scale.set(badgeBaseW * nearScale, badgeBaseH * nearScale, 1);
          badge.visible = dist < 95;
        }
        if (rigInst) {
          if (speed > 0.08) {
            rigInst.setAnimState('walk', Math.max(0.75, Math.min(1.25, speed / 1.45)));
          } else {
            rigInst.setAnimState('idle', 1.0);
          }
          if (rigInst.mixer) {
            rigInst.mixer.update(dt);
          } else {
            rigInst.updateProceduralMotion?.(tSec, speed, phase);
          }
        } else if (fallbackNpc) {
          fallbackNpc.animate(tSec, phase, speed);
        }
      },
    };
  }

  function spawnDriftSmoke(x, z, heading) {
    const dElev = Math.max(0, getPlfWorld().getGroundElevation(x / TILE_SIZE, z / TILE_SIZE));
    const mat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.68 });
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 5), mat);
    puff.position.set(
      x - Math.cos(heading) * 1.9 + (Math.random() - 0.5) * 0.8,
      dElev + 0.32,
      z - Math.sin(heading) * 1.9 + (Math.random() - 0.5) * 0.8
    );
    driftGroup.add(puff);
    driftPuffs.push({ mesh: puff, life: 0.55, maxLife: 0.55 });

    const skid = new THREE.Mesh(
      new THREE.PlaneGeometry(0.64, 0.22).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: SHADOW_HEX, transparent: true, opacity: 0.34 })
    );
    skid.position.set(x - Math.cos(heading) * 1.55, dElev + 0.08, z - Math.sin(heading) * 1.55);
    skid.rotation.y = -heading;
    driftGroup.add(skid);
    skidMarks.push(skid);
    if (skidMarks.length > 80) {
      const old = skidMarks.shift();
      driftGroup.remove(old);
      old.geometry.dispose();
      old.material.dispose();
    }
  }

  function updateGpsRibbon(zd, state) {
    if (!roadsCtrl) return;
    if (!zd?.gpsEnabled || !zd?.gpsTargetId) {
      roadsCtrl.updateGpsRoute(null);
      return;
    }
    const pl = state?.players?.[state.activePlayerIndex ?? 0];
    if (!pl) {
      roadsCtrl.updateGpsRoute(null);
      return;
    }
    const plfWorld = getPlfWorld();
    const route = plfWorld.getCachedGpsRoute(pl.wx ?? pl.x + 0.5, pl.wy ?? pl.y + 0.5, zd.gpsTargetId);
    roadsCtrl.updateGpsRoute(route?.points || null);
  }

  function stepChaseHeading(deltaRad) {
    const state = deps.getState?.();
    const zd = zdGetter();
    const idx = state?.activePlayerIndex ?? 0;
    const ap = state?.players?.[idx];
    if (!ap) return 0;
    const cur = ap.heading ?? 0;
    const next = ((cur + deltaRad + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    ap.heading = next;
    if (zd?.tokenVisuals?.[idx]) zd.tokenVisuals[idx].heading = next;
    chaseCamYaw = next;
    orbitYaw = 0;
    return next;
  }

  /**
   * Transforms raw WASD/Arrow/Gamepad input (rawRight, rawDown) into world (dx, dy) motion.
   * - In `chase3d`: Left/Right (`rawRight`) ONLY steers heading in exact 10° increments / smooth hold (NO sideways strafing!).
   *   Up (`rawDown < 0`) moves straight forward along `ap.heading`; Down (`rawDown > 0`) reverses cleanly without flipping heading 180°!
   * - In `tilt3d` / `top3d`: Camera-aligned direct directional movement.
   */
  function transformInputVector(rawRight, rawDown) {
    if (!rawRight && !rawDown) {
      lastRawBackward = false;
      return { dx: 0, dy: 0 };
    }
    const zd = zdGetter();
    if (!camera || mode === 'classic2d' || mapViewActive || zd?.fullOverviewActive || zd?.gpsOverlayOpen || !webglAvailable) {
      lastRawBackward = false;
      return { dx: rawRight, dy: rawDown };
    }

    const state = deps.getState?.();
    const ap = state?.players?.[state.activePlayerIndex ?? 0];

    if (mode === 'chase3d') {
      const h = ap?.heading ?? chaseCamYaw ?? 0;
      const fx = Math.cos(h);
      const fz = Math.sin(h);
      if (rawDown < 0) {
        lastRawBackward = false;
        return { dx: fx, dy: fz };
      }
      if (rawDown > 0) {
        lastRawBackward = true;
        return { dx: -fx * 0.68, dy: -fz * 0.68 };
      }
      // Left/Right alone rotates heading via keydown/pollOrbitInput without forced forward/sideways walking!
      lastRawBackward = false;
      return { dx: 0, dy: 0 };
    }

    lastRawBackward = false;
    const fx = -Math.sin(orbitYaw);
    const fz = -Math.cos(orbitYaw);
    const rightX = -fz;
    const rightZ = fx;
    const forwardAmt = -rawDown;
    const sideAmt = rawRight;
    return {
      dx: fx * forwardAmt + rightX * sideAmt,
      dy: fz * forwardAmt + rightZ * sideAmt,
    };
  }

  function pollOrbitInput(dt) {
    let yawVel = 0;
    if (orbitHeld.left) yawVel -= 2.15;
    if (orbitHeld.right) yawVel += 2.15;

    // Smooth continuous heading steering while holding Left/Right in chase3d (no discrete 10° snaps; natural reverse steering!)
    if (mode === 'chase3d' && !mapViewActive && !document.querySelector('#plf-modal-backdrop, #plf-dev-backdrop, #plf-3d-showcase-backdrop')) {
      const zd = zdGetter();
      const pk = zd?.pressedKeys;
      const heldLeft = chaseSteerHeld.left || !!(pk?.has('ArrowLeft') || pk?.has('KeyA'));
      const heldRight = chaseSteerHeld.right || !!(pk?.has('ArrowRight') || pk?.has('KeyD'));
      const heldForward = !!(pk?.has('ArrowUp') || pk?.has('KeyW'));
      const heldBackward = chaseSteerHeld.down || !!(pk?.has('ArrowDown') || pk?.has('KeyS'));
      const isReversing = lastRawBackward || (heldBackward && !heldForward);
      const rawSteer = (heldRight ? 1 : 0) - (heldLeft ? 1 : 0);
      const reverseSign = isReversing ? -1 : 1;
      const targetSteerVel = rawSteer * CHASE_MAX_STEER_RATE * reverseSign;
      const ramp = 1 - Math.exp(-(rawSteer !== 0 ? 15 : 22) * dt);
      chaseSteerVelSmooth += (targetSteerVel - chaseSteerVelSmooth) * ramp;
      if (Math.abs(chaseSteerVelSmooth) > 0.004) {
        stepChaseHeading(chaseSteerVelSmooth * dt);
      } else {
        chaseSteerVelSmooth = 0;
      }
      const state = deps.getState?.();
      const activeIdx = state?.activePlayerIndex ?? 0;
      const activeVis = zd?.tokenVisuals?.[activeIdx];
      if (activeVis && rawSteer !== 0) {
        const targetWheelSteer = rawSteer * 0.34;
        activeVis.steer = (activeVis.steer ?? 0) + (targetWheelSteer - (activeVis.steer ?? 0)) * (1 - Math.exp(-14 * dt));
      }
    } else {
      chaseSteerVelSmooth = 0;
    }

    // Gamepad Right-Stick 360° camera rotation
    if (typeof navigator !== 'undefined' && navigator.getGamepads) {
      try {
        const pads = navigator.getGamepads();
        for (let i = 0; i < pads.length; i++) {
          const gp = pads[i];
          if (!gp) continue;
          const rx = gp.axes?.[2] || 0;
          const ry = gp.axes?.[3] || 0;
          if (Math.abs(rx) > 0.18) yawVel += rx * 2.4;
          if (Math.abs(ry) > 0.22) {
            orbitPitch = Math.max(-0.32, Math.min(0.42, orbitPitch + ry * dt * 1.15));
          }
          break;
        }
      } catch {
        // Ignore gamepad errors
      }
    }

    if (yawVel !== 0) {
      orbitYaw = ((orbitYaw + yawVel * dt + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    }
  }

  function stepAndRender(nowMs) {
    if (destroyed) return;
    rafId = requestAnimationFrame(stepAndRender);
    if (!worldReady) return;
    if (document.querySelector('#plf-modal-backdrop, #plf-dev-backdrop, #plf-3d-showcase-backdrop')) {
      lastTime = nowMs;
      return;
    }

    const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastTime) / 1000));
    lastTime = nowMs;
    fpsSmooth = fpsSmooth * 0.92 + (1 / dt) * 0.08;

    const zd = zdGetter();
    if (!webglAvailable || mode === 'classic2d' || zd?.gpsOverlayOpen) {
      canvas3D.style.display = 'none';
      if (orbitHudEl) orbitHudEl.style.display = 'none';
      if (mapHudEl) mapHudEl.style.display = 'none';
      radarCtrl?.setVisible?.(false);
      return;
    }

    // Edge-sync legacy zd.fullOverviewActive into continuous 3D Map Mode
    const curFullOverview = Boolean(zd?.fullOverviewActive);
    if (!prevFullOverviewFlag && curFullOverview && mode !== 'classic2d' && !mapViewActive) {
      enterMapView3D();
    }
    prevFullOverviewFlag = Boolean(zd?.fullOverviewActive);

    canvas3D.style.display = 'block';
    if (orbitHudEl) orbitHudEl.style.display = (mapViewActive || zd?.fullOverviewActive) ? 'none' : 'flex';
    updateMapHud();
    const hasModal = Boolean(document.querySelector('#plf-modal-backdrop'));
    radarCtrl?.setVisible?.(mode !== 'classic2d' && webglAvailable && !mapViewActive && !zd?.fullOverviewActive && !hasModal);

    const state = deps.getState?.();
    const cd = deps.getWorldSim?.();
    if (!state || !zd) return;

    const tSec = nowMs * 0.001;
    pollOrbitInput(dt);

    // 1. Animate Palworld water shader, wind grass, spline S-Bahn train, GPS arrows, Ferris wheel/radar dishes & interactive props
    parksCtrl?.update?.(tSec);
    roadsCtrl?.update?.(tSec);
    estatesCtrl?.update?.(dt, tSec, cd, zd?.activeFlight || null, state, camera);
    if (showroomTurntable) {
      showroomTurntable.rotation.y += dt * 0.45;
    }

    // Distance-faded floating building pill badges
    for (const be of buildingEntries) {
      const isGps = zd.gpsEnabled && zd.gpsTargetId === be.id;
      const isHover = zd.hoveredTile && zd.hoveredTile.x === be.tileX && zd.hoveredTile.y === be.tileY;
      const distToCam = camera ? camera.position.distanceTo(be.group.position) : 60;
      const showAll = Boolean(mapViewActive || zd.fullOverviewActive) || mode === 'top3d' || isGps || isHover;
      const farEnd = mode === 'chase3d' ? 62 : 136;
      const farSpan = mode === 'chase3d' ? 20 : 44;
      const farFade = showAll ? 1 : Math.max(0, Math.min(1, (farEnd - distToCam) / farSpan));
      const nearFade = !showAll && (mode === 'chase3d' || mode === 'tilt3d') ? Math.max(0, Math.min(1, (distToCam - 18) / 16)) : 1;
      const alpha = 0.96 * farFade * nearFade;
      be.sprite.visible = alpha > 0.03;
      if (be.sprite.visible) {
        const mult = isGps || isHover ? 1.15 : distToCam < 28 ? 0.74 : 0.92;
        be.sprite.scale.set(be.baseWidth * mult, be.baseHeight * mult, 1);
        be.sprite.material.opacity = alpha;
      }
    }

    // 2. Sync Players (Tobi & Anni) — live 3D outfit switching, smooth walk locomotion & all 22 real 3D GLB vehicles
    const activeBuildingId = state.activeBuildingId || null;
    for (let i = 0; i < 2; i++) {
      const pl = state.players?.[i];
      const vis = zd.tokenVisuals?.[i];
      if (!pl || !vis) continue;
      const desiredKind = resolveValidVehicleId(pl.hijackedVehicleId || pl.vehicleId || 'foot', 'foot');
      const { desiredKey, activeKey } = resolveDesiredHeroBundleKey(i, pl, activeBuildingId);
      const expectedKey =
        desiredKind === 'foot'
          ? `foot_${activeKey || 'proc'}_want_${desiredKey}`
          : `${desiredKind}_${carBundles[desiredKind] ? 'blenderglb' : 'loading'}`;

      if (!playerActors[i] || playerActors[i].currentKind !== expectedKey) {
        if (playerActors[i]) scene.remove(playerActors[i].group);
        playerActors[i] = createPlayerActor(i, pl, activeBuildingId);
        syncStateSnapshot();
      }

      const actor = playerActors[i];
      let wx = (vis.x ?? pl.wx ?? pl.x + 0.5) * TILE_SIZE;
      let wz = (vis.y ?? pl.wy ?? pl.y + 0.5) * TILE_SIZE;
      if (i !== (state.activePlayerIndex ?? 0) && desiredKind === 'foot') {
        const activeVis = zd.tokenVisuals?.[state.activePlayerIndex ?? 0];
        if (activeVis && Math.hypot((activeVis.x ?? 0) - (vis.x ?? 0), (activeVis.y ?? 0) - (vis.y ?? 0)) < 0.25) {
          wx += 1.45;
          wz += 0.85;
        }
      }
      const heading = vis.heading ?? pl.heading ?? 0;
      const plfW = getPlfWorld();
      const bWx = wx / TILE_SIZE;
      const bWy = wz / TILE_SIZE;
      const pElev = Math.max(0.08, plfW.getGroundElevation(bWx, bWy));

      actor.group.position.set(wx, pElev, wz);
      actor.group.rotation.order = 'YZX';
      actor.group.rotation.y = -heading;

      const speed = Math.abs(vis.speed ?? (i === state.activePlayerIndex ? cd?.playerSpeed ?? 0 : 0));
      const steer = vis.steer ?? 0;

      if (desiredKind === 'foot') {
        actor.slopePitch = 0;
        actor.group.rotation.x = 0;
        actor.group.rotation.z = 0;
        // Walk-only smooth locomotion (supports both rigged bone clips and procedural motion on Tripo3D outfit meshes!)
        if (actor.heroInst) {
          if (speed > 0.08) {
            actor.heroInst.setAnimState('walk', Math.max(0.84, Math.min(1.24, speed / 1.52)));
          } else {
            actor.heroInst.setAnimState('idle', 1.0);
          }
          if (actor.heroInst.mixer) {
            actor.heroInst.mixer.update(dt);
          } else {
            actor.heroInst.updateProceduralMotion?.(tSec, speed, i * 1.37);
          }
        } else {
          actor.group.position.y = pElev + (speed > 0.08 ? Math.abs(Math.sin(tSec * 7.5 + i)) * 0.1 : 0);
        }
      } else {
        actor.spinAngle += speed * dt * 2.8;
        for (const w of actor.wheels) {
          w.spin.rotation.z = -actor.spinAngle;
          if (w.front) w.pivot.rotation.y = steer * 0.45;
        }
        const cosH = Math.cos(heading);
        const sinH = Math.sin(heading);
        const elevAhead = Math.max(0, plfW.getGroundElevation(bWx + cosH * 0.18, bWy + sinH * 0.18));
        const elevBehind = Math.max(0, plfW.getGroundElevation(bWx - cosH * 0.18, bWy - sinH * 0.18));
        const targetPitch = THREE.MathUtils.clamp(Math.atan2(elevAhead - elevBehind, 3.6), -0.26, 0.26);
        const pitchAlpha = snapCameraNextFrame || actor.slopePitch === undefined ? 1.0 : 1 - Math.exp(-14 * dt);
        actor.slopePitch = (actor.slopePitch ?? targetPitch) + (targetPitch - (actor.slopePitch ?? targetPitch)) * pitchAlpha;
        actor.group.rotation.x = steer * Math.min(1, speed * 0.15) * 0.05;
        actor.group.rotation.z = actor.slopePitch;

        if (i === state.activePlayerIndex && (cd?.isDrifting || (Math.abs(steer) > 0.25 && speed > 1.2))) {
          skidCooldown -= dt;
          if (skidCooldown <= 0) {
            skidCooldown = 0.06;
            spawnDriftSmoke(wx, wz, heading);
          }
        }
      }
    }

    // 3. Animate drift smoke puffs
    for (let i = driftPuffs.length - 1; i >= 0; i--) {
      const p = driftPuffs[i];
      p.life -= dt;
      p.mesh.position.y += dt * 1.4;
      p.mesh.scale.setScalar(1 + (1 - p.life / p.maxLife) * 1.5);
      p.mesh.material.opacity = Math.max(0, (p.life / p.maxLife) * 0.65);
      if (p.life <= 0) {
        driftGroup.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
        driftPuffs.splice(i, 1);
      }
    }

    // 4. Sync Traffic Cars — 100% real optimized 3D .glb vehicles with weighted spawns & body paint variants
    const cars = cd?.traffic || [];
    const maxCars = Math.min(cars.length, 24);
    for (let i = 0; i < maxCars; i++) {
      const c = cars[i];
      const desiredId = resolveValidVehicleId(c?.vehicleId || c?.vehicleIdForHijack, 'vw_golf_gti');
      const desiredPaint = c?.bodyColor || c?.color || null;
      const existing = trafficPool[i];
      if (!existing || existing.carId !== desiredId || existing.paintColor !== desiredPaint) {
        if (existing) {
          trafficGroup.remove(existing.group);
          disposeVehicleInstance(existing);
        }
        if (carBundles[desiredId]) {
          const carObj = instantiateVehicle3D(carBundles[desiredId], {
            paintColor: desiredPaint,
            withHeadlights: false,
            withRoadLights: true,
            showShadow: true,
            castShadow: false,
          });
          carObj.carId = desiredId;
          carObj.paintColor = desiredPaint;
          carObj.isPlaceholder = false;
          carObj.slopePitch = existing?.slopePitch;
          trafficGroup.add(carObj.group);
          trafficPool[i] = carObj;
        } else {
          // Hide cleanly until GLB finishes loading (never spawn procedural box cars!)
          const placeholder = {
            group: new THREE.Group(),
            wheels: [],
            carId: '__loading__',
            paintColor: null,
            isPlaceholder: true,
            isBlenderGlb: false,
          };
          placeholder.group.visible = false;
          trafficGroup.add(placeholder.group);
          trafficPool[i] = placeholder;
        }
      }
    }
    for (let i = 0; i < trafficPool.length; i++) {
      const tc = trafficPool[i];
      if (i >= maxCars || tc.isPlaceholder) {
        tc.group.visible = false;
        continue;
      }
      const c = cars[i];
      tc.group.visible = true;
      const cx = c.wx ?? c.x ?? 10;
      const cy = c.wy ?? c.y ?? 10;
      const cHeading = c.heading ?? c.angle ?? 0;
      const plfW = getPlfWorld();
      const celev = plfW.getGroundElevation(cx, cy);
      const cosH = Math.cos(cHeading);
      const sinH = Math.sin(cHeading);
      const elevAhead = Math.max(0, plfW.getGroundElevation(cx + cosH * 0.18, cy + sinH * 0.18));
      const elevBehind = Math.max(0, plfW.getGroundElevation(cx - cosH * 0.18, cy - sinH * 0.18));
      const targetPitch = THREE.MathUtils.clamp(Math.atan2(elevAhead - elevBehind, 3.6), -0.26, 0.26);
      const pitchAlpha = snapCameraNextFrame || tc.slopePitch === undefined ? 1.0 : 1 - Math.exp(-14 * dt);
      tc.slopePitch = (tc.slopePitch ?? targetPitch) + (targetPitch - (tc.slopePitch ?? targetPitch)) * pitchAlpha;
      const carY = celev > 0.22 ? celev + 0.08 : Math.max(0.08, celev);
      tc.group.position.set(cx * TILE_SIZE, carY, cy * TILE_SIZE);
      tc.group.rotation.order = 'YZX';
      tc.group.rotation.set(0, -cHeading, tc.slopePitch);
      const wheelSpin = (c.speed ?? 1.0) * 4.5;
      for (const w of tc.wheels) w.spin.rotation.z -= dt * wheelSpin;
    }

    // 5. Sync Roaming Pedestrians — Palworld 3D humans + 4 crossover gang icons strolling Munich!
    const peds = cd?.pedestrians || [];
    const maxPeds = Math.min(peds.length, 36);
    const pedArchetypes = [
      { key: 'npc_citizen', role: 'pedestrian' },
      { key: 'npc_oma', role: 'oma' },
      { key: 'npc_citizen_f', role: 'pedestrian' },
      { key: 'npc_dark_magician_girl', role: 'pedestrian' },
      { key: 'npc_polizei', role: 'polizei' },
      { key: 'npc_citizen', role: 'pedestrian' },
      { key: 'npc_yugi_muto', role: 'pedestrian' },
      { key: 'npc_oma', role: 'oma' },
      { key: 'npc_stewie_griffin', role: 'pedestrian' },
      { key: 'npc_bloods', role: 'bloods' },
      { key: 'npc_peter_griffin', role: 'pedestrian' },
      { key: 'npc_citizen_f', role: 'pedestrian' },
    ];
    const roleForArchetypeKey = (key, fallbackRole) => {
      if (key === 'npc_bloods') return 'bloods';
      if (key === 'npc_oma') return 'oma';
      if (key === 'npc_polizei') return 'polizei';
      if (key === 'npc_afd') return 'afd';
      if (key === 'npc_skinhead') return 'skinhead';
      return fallbackRole || 'pedestrian';
    };
    const resolveUniquePedKey = (pdItem, idx, prevKey) => {
      const fallbackArch = pedArchetypes[idx % pedArchetypes.length];
      let desiredKey = pdItem?.archetypeKey || fallbackArch.key;
      // Keep Donald Trump strictly as the unique street_trump rival in state.rivals!
      if (desiredKey === 'npc_trump') {
        desiredKey = idx % 2 === 0 ? 'npc_citizen_f' : 'npc_citizen';
      }
      const isCitizen = desiredKey === 'npc_citizen' || desiredKey === 'npc_citizen_f';
      if (!isCitizen && prevKey && desiredKey === prevKey) {
        desiredKey = idx % 2 === 0 ? 'npc_citizen' : 'npc_citizen_f';
      }
      return { key: desiredKey, role: roleForArchetypeKey(desiredKey, fallbackArch.role) };
    };
    while (pedPool.length < maxPeds) {
      const idx = pedPool.length;
      const prevKey = idx > 0 ? pedPool[idx - 1]?.requestedArchetypeKey : null;
      const { key: desiredKey, role: desiredRole } = resolveUniquePedKey(peds[idx], idx, prevKey);
      const npc = createNpcActor(desiredKey, desiredRole);
      npc.requestedArchetypeKey = desiredKey;
      pedGroup.add(npc.group);
      pedPool.push(npc);
    }
    let lastPedArchetypeKey = null;
    for (let i = 0; i < pedPool.length; i++) {
      let npc = pedPool[i];
      if (i >= maxPeds) {
        npc.group.visible = false;
        continue;
      }
      const pd = peds[i];
      const { key: desiredKey, role: desiredRole } = resolveUniquePedKey(pd, i, lastPedArchetypeKey);
      if (npc.requestedArchetypeKey !== desiredKey) {
        pedGroup.remove(npc.group);
        npc = createNpcActor(desiredKey, desiredRole);
        npc.requestedArchetypeKey = desiredKey;
        pedGroup.add(npc.group);
        pedPool[i] = npc;
      }
      lastPedArchetypeKey = desiredKey;
      npc.group.visible = true;
      const px = pd.wx ?? pd.x ?? 10;
      const py = pd.wy ?? pd.y ?? 10;
      const pelev = getPlfWorld().getGroundElevation(px, py);
      npc.group.position.set(px * TILE_SIZE, Math.max(0.06, pelev), py * TILE_SIZE);
      npc.group.rotation.y = -(pd.heading ?? pd.angle ?? 0);
      const animSpeed = pd.isPaused ? 0 : Math.max(0.25, (pd.speed ?? 0.38) * 3.1);
      npc.update(dt, tSec, animSpeed, i * 1.13);
    }

    // 5b. Sync Map Rivals & Roaming Street Gangs (`state.rivals` — 3–4 person Street Gang squads + forward sight cone!)
    const rivals = Array.isArray(state.rivals) ? state.rivals : [];
    const maxRivals = Math.min(rivals.length, 10);
    const resolveRivalSpec = (rv) => {
      const id = String(rv?.id || '');
      const fac = String(rv?.faction || '');
      if (id.includes('trump') || fac.includes('trump')) {
        return {
          key: 'npc_trump',
          henchKeys: ['npc_afd', 'npc_citizen', 'npc_bloods'],
          role: 'trump',
          colorHex: 0xf97316,
          accentCss: '#f97316',
          label: '🟧 Trump-Gang · 4er',
          isSquad: true,
        };
      }
      if (id.includes('afd') || fac.includes('afd')) {
        return {
          key: 'npc_afd',
          henchKeys: ['npc_afd', 'npc_skinhead', 'npc_afd'],
          role: 'afd',
          colorHex: 0x0284c7,
          accentCss: '#38bdf8',
          label: '🔵 Wutbürger · 4er',
          isSquad: true,
        };
      }
      if (id.includes('nazi') || fac.includes('nazi')) {
        return {
          key: 'npc_skinhead',
          henchKeys: ['npc_skinhead', 'npc_skinhead', 'npc_afd'],
          role: 'skinhead',
          colorHex: 0xb45309,
          accentCss: '#f59e0b',
          label: '🥾 Rowdy-Trupp · 4er',
          isSquad: true,
        };
      }
      if (id.includes('blood') || fac.includes('blood')) {
        return {
          key: 'npc_bloods',
          henchKeys: ['npc_bloods', 'npc_bloods', 'npc_skinhead'],
          role: 'bloods',
          colorHex: 0xef4444,
          accentCss: '#ef4444',
          label: '🟥 Bloods-Crew · 4er',
          isSquad: true,
        };
      }
      return {
        key: 'npc_polizei',
        henchKeys: [],
        role: 'polizei',
        colorHex: 0x38bdf8,
        accentCss: '#38bdf8',
        label: rv?.name || '🚓 Streife',
        isSquad: Boolean(rv?.isStreetGang),
      };
    };

    const createSquadOrRivalActor = (rv, spec) => {
      if (!spec.isSquad && !rv?.isStreetGang) {
        return createNpcActor(spec.key, spec.role, spec);
      }
      const squadGroup = new THREE.Group();
      const leader = createNpcActor(spec.key, spec.role, spec);
      squadGroup.add(leader.group);

      // 2–3 flanked gang members in tight street-brawler V-formation (-X behind leader in local space, +X forward!)
      const flankOffsets = [
        [-0.78, -0.62, 0.08],
        [-0.82, 0.64, -0.08],
        [-1.38, -0.06, 0.03],
      ];
      const henchKeys = spec.henchKeys?.length ? spec.henchKeys : [spec.key, spec.key];
      const members = [leader];
      const count = Math.min(3, henchKeys.length);
      for (let m = 0; m < count; m++) {
        const hk = henchKeys[m];
        // Keep Donald Trump unique as squad leader!
        const safeHk = hk === 'npc_trump' ? 'npc_afd' : hk;
        const hench = createNpcActor(safeHk, spec.role, null);
        const [ox, oz, yawJit] = flankOffsets[m];
        hench.group.position.set(ox, 0, oz);
        hench.group.rotation.y = yawJit;
        squadGroup.add(hench.group);
        members.push(hench);
      }

      // Visible forward line-of-sight aggro cone on the ground (+X forward, ±0.72 rad = ±41°, 23.5m range)
      const coneRangeM = 23.5;
      const coneHalfRad = 0.72;
      const coneGeo = new THREE.CircleGeometry(coneRangeM, 20, -coneHalfRad, coneHalfRad * 2);
      coneGeo.rotateX(-Math.PI / 2);
      const coneMat = new THREE.MeshBasicMaterial({
        color: spec.colorHex || 0xef4444,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const coneMesh = new THREE.Mesh(coneGeo, coneMat);
      coneMesh.position.y = 0.09;
      coneMesh.renderOrder = 2;
      squadGroup.add(coneMesh);

      return {
        group: squadGroup,
        coneMesh,
        coneMat,
        baseColorHex: spec.colorHex || 0xef4444,
        update(dtInner, tSecInner, speedInner, phaseInner = 0, rvState = null) {
          const onSafeCooldown =
            Boolean(rvState?.safePassUntil && Date.now() < rvState.safePassUntil) ||
            Boolean(rvState?.safePassMonth && rvState.safePassMonth > (state?.roundMonth || 1));
          coneMesh.visible = !onSafeCooldown;
          if (coneMesh.visible) {
            if (rvState?.isAlerted) {
              coneMat.color.setHex(0xff1e1e);
              coneMat.opacity = 0.28 + Math.sin(tSecInner * 12) * 0.08;
            } else {
              coneMat.color.setHex(spec.colorHex || 0xef4444);
              coneMat.opacity = 0.13 + Math.sin(tSecInner * 2.8 + phaseInner) * 0.03;
            }
          }
          for (let k = 0; k < members.length; k++) {
            members[k].update(dtInner, tSecInner, speedInner, phaseInner + k * 0.85);
          }
        },
      };
    };

    while (rivalPool.length < maxRivals) {
      const idx = rivalPool.length;
      const spec = resolveRivalSpec(rivals[idx]);
      const actor = createSquadOrRivalActor(rivals[idx], spec);
      actor.rivalId = rivals[idx]?.id;
      rivalGroup.add(actor.group);
      rivalPool.push(actor);
    }
    for (let i = 0; i < rivalPool.length; i++) {
      let actor = rivalPool[i];
      if (i >= maxRivals) {
        actor.group.visible = false;
        continue;
      }
      const rv = rivals[i];
      if (actor.rivalId !== rv?.id) {
        rivalGroup.remove(actor.group);
        const spec = resolveRivalSpec(rv);
        actor = createSquadOrRivalActor(rv, spec);
        actor.rivalId = rv?.id;
        rivalGroup.add(actor.group);
        rivalPool[i] = actor;
      }
      actor.group.visible = true;
      const rx = rv.wx ?? (rv.x ?? 10) + 0.5;
      const ry = rv.wy ?? (rv.y ?? 10) + 0.5;
      const relev = getPlfWorld().getGroundElevation(rx, ry);
      actor.group.position.set(rx * TILE_SIZE, Math.max(0.06, relev), ry * TILE_SIZE);
      actor.group.rotation.y = -(rv.heading ?? 0);
      const rvAnimSpeed = rv.isMoving === false ? 0 : rv.isAlerted ? 1.35 : 0.85;
      actor.update(dt, tSec, rvAnimSpeed, i * 1.7, rv);
    }

    // 5c. Animated Running Child NPCs on all 3 Playgrounds (`spielplatz_westpark`, `spielplatz_bogenhausen`, `spielplatz_sued`)
    if (playgroundKidsPool.length === 0) {
      const bp = getPlfWorld().blueprint;
      const playgrounds = (bp?.specialBuildings || []).filter((b) => String(b.id || '').startsWith('spielplatz_'));
      const kidColors = ['#f59e0b', '#38bdf8', '#f43f5e', '#22c55e', '#a855f7', '#fb923c'];
      playgrounds.forEach((pg, pIdx) => {
        for (let kIdx = 0; kIdx < 2; kIdx++) {
          const kidGroup = new THREE.Group();
          const tint = kidColors[(pIdx * 2 + kIdx) % kidColors.length];
          let rigInst = null;
          let fallbackNpc = null;
          if (npcBundles.npc_citizen) {
            rigInst = instantiateHeroInstance(npcBundles.npc_citizen, gradientMap, 1.14);
            if (rigInst.root) applyPalworldCharacterShader(rigInst.root, tint);
            kidGroup.add(rigInst.wrapper);
            kidGroup.add(createRoundedContactShadow(0.36, 0.24));
          } else {
            fallbackNpc = createStylizedNpc3D(
              'pedestrian',
              { topColor: tint, bottomColor: '#1d4ed8', hairColor: '#78350f', heightScale: 0.65 },
              gradientMap
            );
            fallbackNpc.group.scale.setScalar(0.62);
            kidGroup.add(fallbackNpc.group);
          }
          playgroundKidsGroup.add(kidGroup);
          // Center playful loop slightly toward playground forecourt (doorX/doorY blended with cx/cy)
          const centerWx = pg.wx * 0.45 + pg.doorX * 0.55 + (kIdx === 0 ? -0.18 : 0.22);
          const centerWy = pg.wy * 0.45 + pg.doorY * 0.55 + (kIdx === 0 ? 0.14 : -0.16);
          playgroundKidsPool.push({
            group: kidGroup,
            rigInst,
            fallbackNpc,
            centerWx,
            centerWy,
            radiusA: 0.34 + kIdx * 0.09,
            radiusB: 0.24 + kIdx * 0.07,
            angularSpeed: (kIdx === 0 ? 1 : -1) * (1.55 + pIdx * 0.15),
            phase: pIdx * 2.1 + kIdx * 3.14,
          });
        }
      });
      syncStateSnapshot();
    }
    for (let k = 0; k < playgroundKidsPool.length; k++) {
      const kid = playgroundKidsPool[k];
      const ang = tSec * kid.angularSpeed + kid.phase;
      // Figure-8 / oval joyful playground sprint trajectory + exact tangent heading (zero Moonwalk!)
      const kx = kid.centerWx + Math.cos(ang) * kid.radiusA;
      const ky = kid.centerWy + Math.sin(ang * 2) * (kid.radiusB * 0.55) + Math.sin(ang) * (kid.radiusB * 0.45);
      const dkx = -Math.sin(ang) * kid.radiusA * kid.angularSpeed;
      const dky = (Math.cos(ang * 2) * 2 * (kid.radiusB * 0.55) + Math.cos(ang) * (kid.radiusB * 0.45)) * kid.angularSpeed;
      const kidHeading = Math.atan2(dky, dkx);
      const kelev = getPlfWorld().getGroundElevation(kx, ky);
      const bounce = Math.abs(Math.sin(tSec * 9.5 + kid.phase)) * 0.06;
      kid.group.position.set(kx * TILE_SIZE, Math.max(0.06, kelev) + bounce, ky * TILE_SIZE);
      kid.group.rotation.y = -kidHeading;
      if (kid.rigInst?.mixer) {
        kid.rigInst.setAnimState('run', 1.28);
        kid.rigInst.mixer.update(dt);
      } else if (kid.fallbackNpc) {
        kid.fallbackNpc.animate(tSec, kid.phase, 1.45);
      }
    }

    // 6. Real Articulated 3D Pokémon (ALL 21 GLBs) + Live 3D Palworld Companion Pokémon behind Tobi/Anni!
    const activeIdx = state.activePlayerIndex ?? 0;
    const ap = state.players?.[activeIdx];
    const vis = zd.tokenVisuals?.[activeIdx];
    if (pokemon3DCtrl) {
      pokemon3DCtrl.update(
        dt,
        tSec,
        state,
        ap,
        vis,
        (wx, wy) => getPlfWorld().getGroundElevation(wx, wy)
      );
    }

    updateGpsRibbon(zd, state);

    // 7. 360° Orbitable Hill-Aware Camera Modes (tilt3d, chase3d, top3d)
    const focusX = (vis?.x ?? ap?.wx ?? 8.38) * TILE_SIZE;
    const focusZ = (vis?.y ?? ap?.wy ?? 6.21) * TILE_SIZE;
    const heading = vis?.heading ?? ap?.heading ?? 0;
    const focusElev = Math.max(0, getPlfWorld().getGroundElevation(focusX / TILE_SIZE, focusZ / TILE_SIZE));

    const camAlpha = snapCameraNextFrame ? 1.0 : (isPointerOrbiting ? 0.55 : 1 - Math.exp(-12.5 * dt));
    if (mapViewActive) {
      chaseCamYaw = null;
      const altitude = THREE.MathUtils.clamp(51.5 / mapZoom, 28, 335);
      const horiz = altitude * 0.37;
      camTarget.lerp(new THREE.Vector3(mapPanX, 0, mapPanZ), camAlpha);
      camDesiredPos.set(
        mapPanX + Math.sin(orbitYaw) * horiz,
        altitude,
        mapPanZ + Math.cos(orbitYaw) * horiz
      );
      if (camera.far < 1400) {
        camera.far = 1400;
        camera.updateProjectionMatrix();
      }
      if (scene.fog) {
        scene.fog.near = 750;
        scene.fog.far = 1800;
      }
    } else if (zd.fullOverviewActive) {
      chaseCamYaw = null;
      camTarget.lerp(new THREE.Vector3(WORLD_W * 0.5, 0, WORLD_H * 0.5), camAlpha);
      camDesiredPos.set(WORLD_W * 0.5, 224, WORLD_H * 0.5 + 86);
    } else if (mode === 'chase3d') {
      if (chaseCamYaw === null) chaseCamYaw = heading;
      const dYaw = ((heading - chaseCamYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const activeVehId = resolveValidVehicleId(ap?.hijackedVehicleId || ap?.vehicleId || 'foot', 'foot');
      const onFoot = activeVehId === 'foot';
      const isLargeVeh = !onFoot && (VEHICLE_REGISTRY[activeVehId]?.targetLength || 0) > 5.0;
      if (!isPointerOrbiting && Math.abs(orbitYaw) < 0.04) {
        chaseCamYaw += dYaw * Math.min(1, dt * (onFoot ? 11.5 : 9.5));
      }
      const effYaw = chaseCamYaw + orbitYaw;
      const dist = onFoot ? 7.6 : (isLargeVeh ? 14.2 : 12.6);
      const height = Math.max(1.8, (onFoot ? 3.35 : (isLargeVeh ? 5.7 : 5.2)) + orbitPitch * 7.5);
      const ahead = onFoot ? 2.2 : 4.4;
      camTarget.lerp(
        new THREE.Vector3(
          focusX + Math.cos(effYaw) * ahead,
          focusElev + (onFoot ? 1.25 : 1.12),
          focusZ + Math.sin(effYaw) * ahead
        ),
        camAlpha
      );
      camDesiredPos.set(
        focusX - Math.cos(effYaw) * dist,
        focusElev + height,
        focusZ - Math.sin(effYaw) * dist
      );
      const camGroundY = Math.max(
        0,
        getPlfWorld().getGroundElevation(camDesiredPos.x / TILE_SIZE, camDesiredPos.z / TILE_SIZE)
      );
      camDesiredPos.y = Math.max(camDesiredPos.y, camGroundY + 1.85);
    } else if (mode === 'top3d') {
      chaseCamYaw = null;
      camTarget.lerp(new THREE.Vector3(focusX, focusElev + 0.5, focusZ), camAlpha);
      const radius = 66 / Math.max(0.45, Math.min(2.2, zd.camScale || 1));
      const elev = Math.max(0.95, Math.min(1.42, 1.28 + orbitPitch * 0.5));
      const horiz = Math.cos(elev) * radius;
      camDesiredPos.set(
        focusX + Math.sin(orbitYaw) * horiz,
        focusElev + Math.sin(elev) * radius,
        focusZ + Math.cos(orbitYaw) * horiz
      );
    } else {
      chaseCamYaw = null;
      // tilt3d — lush 360° rotatable Palworld diorama camera
      camTarget.lerp(new THREE.Vector3(focusX, focusElev + 0.9, focusZ), camAlpha);
      const scaleInv = 1 / Math.max(0.42, Math.min(2.4, zd.camScale || 1));
      const radius = 43 * scaleInv + 7.5;
      const elev = Math.max(0.34, Math.min(1.22, 0.77 + orbitPitch));
      const horiz = Math.cos(elev) * radius;
      camDesiredPos.set(
        focusX + Math.sin(orbitYaw) * horiz,
        focusElev + Math.sin(elev) * radius,
        focusZ + Math.cos(orbitYaw) * horiz
      );
    }

    camera.position.lerp(camDesiredPos, camAlpha);
    camera.lookAt(camTarget);
    snapCameraNextFrame = false;

    signageCtrl?.update?.(tSec, camera, mode);
    atmosphereCtrl?.update?.(tSec, camTarget, mapViewActive ? 999 : camera.position.y);
    if (mapViewActive && scene.fog) {
      scene.fog.near = 680;
      scene.fog.far = 1650;
    }

    // 8. Update Rotating Bottom-Right 3D-Chase Radar / Minimap HUD
    if (radarCtrl) {
      const otherIdx = activeIdx === 0 ? 1 : 0;
      const partner = state.players?.[otherIdx];
      const partnerVis = zd.tokenVisuals?.[otherIdx];
      const pWx = vis?.x ?? ap?.wx ?? 8.38;
      const pWy = vis?.y ?? ap?.wy ?? 6.21;
      const partWx = partnerVis?.x ?? partner?.wx ?? null;
      const partWy = partnerVis?.y ?? partner?.wy ?? null;
      const camYawForRadar = mode === 'chase3d' ? (chaseCamYaw ?? heading) + orbitYaw : -orbitYaw - Math.PI * 0.5;
      radarCtrl.update(dt, tSec, {
        mode,
        state,
        playerPos: { wx: pWx, wy: pWy },
        partner: partWx !== null && partWy !== null ? { wx: partWx, wy: partWy } : null,
        heading: camYawForRadar,
        cameraYaw: camYawForRadar,
        wildPokemon: state.wildPokemonSpawns || [],
        rivals: state.rivals || [],
      });
    }

    if (honeyPostCtrl) {
      honeyPostCtrl.renderFrame(atmosphereCtrl?.skyDome || null);
    } else {
      renderer.render(scene, camera);
    }
    syncStateSnapshot();
  }

  function teleport(wx, wy, heading = 0, modeOverride = null, vehicleOverride = null) {
    const state = deps.getState?.();
    const zd = zdGetter();
    const idx = state?.activePlayerIndex ?? 0;
    const pl = state?.players?.[idx];
    if (pl) {
      pl.wx = Number(wx);
      pl.wy = Number(wy);
      pl.x = Math.floor(pl.wx);
      pl.y = Math.floor(pl.wy);
      pl.heading = Number(heading) || 0;
      if (vehicleOverride) pl.vehicleId = vehicleOverride;
    }
    if (zd?.tokenVisuals?.[idx]) {
      zd.tokenVisuals[idx].x = Number(wx);
      zd.tokenVisuals[idx].y = Number(wy);
      zd.tokenVisuals[idx].heading = Number(heading) || 0;
      zd.tokenVisuals[idx].speed = 0;
    }
    if (modeOverride && CAMERA_MODES.includes(modeOverride)) setMode(modeOverride);
    chaseCamYaw = Number(heading) || 0;
    const tpElev = Math.max(0, getPlfWorld().getGroundElevation(Number(wx), Number(wy)));
    camTarget.set(Number(wx) * TILE_SIZE, tpElev + 1.0, Number(wy) * TILE_SIZE);
    snapCameraNextFrame = true;
    deps.getWorldSim?.();
    syncStateSnapshot();
  }

  function syncStateSnapshot() {
    const activeIdx = deps.getState?.()?.activePlayerIndex ?? 0;
    const activeActor = playerActors[activeIdx];
    const carLoadedMap = {};
    for (const k of Object.keys(CAR_MODEL_CONFIGS)) carLoadedMap[k] = Boolean(carBundles[k]);
    const npcLoadedMap = {};
    for (const k of Object.keys(NPC_MODEL_CONFIGS)) npcLoadedMap[k] = Boolean(npcBundles[k]);
    const pokeStats = pokemon3DCtrl?.getStats?.() || {};
    const estStats = estatesCtrl?.getStats?.() || {};
    const radarState = radarCtrl?.getState?.() || {};

    const pbrStats = getPalworldPbrStats?.() || { texturedMaterials: 0, uvGeneratedMeshes: 0 };
    const roadStats = roadsCtrl?.stats || propStats?.roads || {};
    const parkCounts = parksCtrl?.counts || propStats?.parks || {};
    if (signageCtrl?.stats) {
      propStats.signage = signageCtrl.stats;
    }

    const honeyGfx = getHoneyGraphicsState();

    const snapshot = {
      version: '4.0.0',
      mode,
      webglAvailable,
      orbitYaw,
      orbitPitch,
      mapViewActive,
      mapZoom: Number(mapZoom.toFixed(3)),
      mapPanX: Number(mapPanX.toFixed(2)),
      mapPanZ: Number(mapPanZ.toFixed(2)),
      honeyGraphics: honeyGfx,
      graphicsPreset: honeyGfx.preset,
      cloudsVisible: Boolean(atmosphereCtrl?.cloudsGroup?.visible),
      glbLoaded: { ...glbLoaded },
      carGlbLoaded: carLoadedMap,
      npcGlbLoaded: npcLoadedMap,
      totalCarGlbsLoaded: Object.values(carLoadedMap).filter(Boolean).length,
      totalNpcGlbsLoaded: Object.values(npcLoadedMap).filter(Boolean).length,
      specialBuildingGlbsLoaded: estStats.specialBuildingGlbsLoaded ?? 0,
      specialBuildingTotal: estStats.specialBuildingTotal ?? 43,
      landmarkGlbsLoaded: estStats.landmarkGlbsLoaded ?? 0,
      landmarkTotal: estStats.landmarkTotal ?? 10,
      houseInstanceCount: estStats.houseInstanceCount ?? 0,
      rowHouseInstanceCount: estStats.rowHouseInstanceCount ?? 0,
      foundationPlinthCount: estStats.foundationPlinthCount ?? 0,
      flatWallpaperBoxCount: 0,
      overlapCount: getPlfWorld().getOverlapReport()?.overlapCount ?? 0,
      pokemonGlbsLoaded: pokeStats.loadedCount ?? 0,
      pokemonGlbTotal: pokeStats.totalPokemonGlbs ?? 23,
      spriteBillboardsCount: pokeStats.spriteBillboardsCount ?? 0,
      companionActive: Boolean(pokeStats.companionActive),
      companionId: pokeStats.companionId ?? null,
      minimapVisible: Boolean(radarState.visible),
      heroAnim: activeActor?.heroInst?.getAnimState?.() || null,
      activeHeroModelKey: activeActor?.heroModelKey || null,
      activeHeroModelKeys: [playerActors[0]?.heroModelKey || null, playerActors[1]?.heroModelKey || null],
      playgroundKidCount: playgroundKidsPool.length,
      buildingMeshCount: buildingEntries.length,
      houseMeshCount,
      blockHouseCount,
      treeCount,
      pbrStats,
      pbrTexturedMaterialCount: pbrStats.texturedMaterials ?? 0,
      apronMeshCount: roadStats.apronMeshCount ?? 0,
      sbahnPlatformDepthM: roadStats.sbahnPlatformDepthM ?? 0,
      quaySegmentCount: parkCounts.quaySegments ?? 0,
      embankmentSegmentCount: parkCounts.embankmentSegments ?? 0,
      grassTuftCount: parkCounts.grassTufts ?? 0,
      wildflowerCount: parkCounts.wildflowers ?? 0,
      streetFurnitureLoaded: parkCounts.getStreetFurnitureLoaded?.() ?? 0,
      naturePropsLoaded: parkCounts.getNaturePropsLoaded?.() ?? 0,
      maxTerrainElevationM: parkCounts.maxTerrainElevationM ?? 0,
      barrierStats: getPlfWorld().spatialField?.getBarrierStats?.() || null,
      propStats,
      fps: Math.round(fpsSmooth),
      setMode,
      cycleMode,
      rotateCamera,
      resetCamera,
      toggleMapView3D,
      enterMapView3D,
      exitMapView3D,
      setMapZoom,
      panMapBy,
      centerMapOnPlayer,
      teleport,
      rebuildPlayerActors,
      transformInputVector,
      getGraphicsState: getHoneyGraphicsState,
      getHoneyState: getHoneyGraphicsState,
      setGraphicsPreset: (p) => {
        const res = setHoneyGraphicsPreset(p);
        updateHoneyHudBtn();
        syncStateSnapshot();
        return res;
      },
      setHoneyPreset: (p) => {
        const res = setHoneyGraphicsPreset(p);
        updateHoneyHudBtn();
        syncStateSnapshot();
        return res;
      },
      cycleGraphicsPreset: () => {
        const res = cycleHoneyGraphicsPreset();
        updateHoneyHudBtn();
        syncStateSnapshot();
        return res;
      },
      setGraphicsParams: (partial) => {
        const res = setHoneyGraphicsParams(partial);
        syncStateSnapshot();
        return res;
      },
      setHoneyParams: (partial) => {
        const res = setHoneyGraphicsParams(partial);
        syncStateSnapshot();
        return res;
      },
      getDebugState: () => window.__PLF_3D_STATE__,
      scene,
      stepHeading10Deg: (dir = 1) => stepChaseHeading(dir * CHASE_STEP_RAD),
      isBackingUp: () => mode === 'chase3d' && lastRawBackward,
      openShowcase: () => openV3ModelShowcaseModal(),
      getWorldSim: () => deps.getWorldSim?.() || null,
    };
    window.__PLF_3D_STATE__ = snapshot;
    window._plf3D = snapshot;
  }

  function applyModeVisibility() {
    if (!canvas3D) return;
    if (mode === 'classic2d' || !webglAvailable) {
      canvas3D.style.display = 'none';
      if (orbitHudEl) orbitHudEl.style.display = 'none';
      if (mapHudEl) mapHudEl.style.display = 'none';
      radarCtrl?.setVisible?.(false);
      canvas2D.style.opacity = '1';
    } else {
      canvas3D.style.display = 'block';
      if (orbitHudEl) orbitHudEl.style.display = mapViewActive ? 'none' : 'flex';
      updateMapHud();
      radarCtrl?.setVisible?.(!mapViewActive);
      canvas2D.style.opacity = '1';
    }
  }

  function updateHudButton() {
    const btn = document.querySelector('#btn-3d-cam');
    if (btn) {
      btn.textContent = CAMERA_MODE_META[mode]?.label || '🧊 3D-Ansicht [B]';
      btn.title = `Kamerawinkel wechseln: ${CAMERA_MODE_META[mode]?.short || mode} [B] · 360° Drehen: [Q/R] oder Maus ziehen`;
    }
  }

  function setMode(nextMode) {
    if (!CAMERA_MODES.includes(nextMode)) return mode;
    if (!webglAvailable && nextMode !== 'classic2d') return 'classic2d';
    mode = nextMode;
    snapCameraNextFrame = true;
    try {
      window.sessionStorage?.setItem('plf_3d_mode', mode);
    } catch {
      // Ignore
    }
    applyModeVisibility();
    updateHudButton();
    syncStateSnapshot();
    return mode;
  }

  function cycleMode() {
    if (!webglAvailable) return 'classic2d';
    const idx = CAMERA_MODES.indexOf(mode);
    return setMode(CAMERA_MODES[(idx + 1) % CAMERA_MODES.length]);
  }

  function resize() {
    if (!renderer || !camera || !canvas3D) return;
    const rect = canvas2D.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width || 960));
    const h = Math.max(240, Math.round(rect.height || 540));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    honeyPostCtrl?.setSize?.(w, h);
  }

  function raycastGroundMeters(ev) {
    if (!canvas3D || !camera) return null;
    const rect = canvas3D.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hit = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(groundPlane, hit)) return null;
    return { x: hit.x, z: hit.z };
  }

  function raycastGroundTile(ev) {
    const hit = raycastGroundMeters(ev);
    if (!hit) return null;
    const wx = hit.x / TILE_SIZE;
    const wy = hit.z / TILE_SIZE;
    const tx = Math.floor(wx);
    const ty = Math.floor(wy);
    if (tx < 0 || tx >= MAP_DIMENSIONS.width || ty < 0 || ty >= MAP_DIMENSIONS.height) return null;
    return { tx, ty, wx, wy };
  }

  const onResize = () => resize();
  const onContextMenu = (ev) => {
    if (mode !== 'classic2d') ev.preventDefault();
  };
  const onPointerDown = (ev) => {
    if (mode === 'classic2d' || document.querySelector('#plf-modal-backdrop')) return;
    if (ev.button === 0 || ev.button === 1 || ev.button === 2) {
      pointerDownX = ev.clientX;
      pointerDownY = ev.clientY;
      pointerLastX = ev.clientX;
      pointerLastY = ev.clientY;
      pointerDragDist = 0;

      if (mapViewActive && !ev.altKey) {
        isMapPanning = true;
        isPointerOrbiting = false;
        mapGrabWorld = raycastGroundMeters(ev);
        if (ev.button === 1 || ev.button === 2) ev.preventDefault();
        canvas3D.style.cursor = 'grabbing';
        return;
      }

      isPointerOrbiting = true;
      isMapPanning = false;
      mapGrabWorld = null;
      if (ev.button === 1 || ev.button === 2) {
        ev.preventDefault();
        canvas3D.style.cursor = 'grabbing';
      }
    }
  };
  const onPointerMove = (ev) => {
    const zd = zdGetter();
    if (!zd || mode === 'classic2d') return;
    if (isMapPanning && mapViewActive && !ev.altKey) {
      pointerLastX = ev.clientX;
      pointerLastY = ev.clientY;
      pointerDragDist = Math.hypot(ev.clientX - pointerDownX, ev.clientY - pointerDownY);
      const cur = raycastGroundMeters(ev);
      if (cur && mapGrabWorld) {
        const dxM = mapGrabWorld.x - cur.x;
        const dzM = mapGrabWorld.z - cur.z;
        if (Math.abs(dxM) > 1e-4 || Math.abs(dzM) > 1e-4) {
          mapPanX += dxM;
          mapPanZ += dzM;
          clampMapPan();
          // Immediately align camera pose so subsequent raycasts track 1:1 with zero lerp lag
          const altitude = THREE.MathUtils.clamp(51.5 / mapZoom, 28, 234);
          const horiz = altitude * 0.37;
          camTarget.set(mapPanX, 0, mapPanZ);
          camDesiredPos.set(
            mapPanX + Math.sin(orbitYaw) * horiz,
            altitude,
            mapPanZ + Math.cos(orbitYaw) * horiz
          );
          camera.position.copy(camDesiredPos);
          camera.lookAt(camTarget);
          camera.updateMatrixWorld(true);
          const reHit = raycastGroundMeters(ev);
          if (reHit) mapGrabWorld = reHit;
          syncStateSnapshot();
        }
      } else if (cur) {
        mapGrabWorld = cur;
      }
      return;
    }
    if (isPointerOrbiting) {
      const dx = ev.clientX - pointerLastX;
      const dy = ev.clientY - pointerLastY;
      pointerLastX = ev.clientX;
      pointerLastY = ev.clientY;
      pointerDragDist = Math.hypot(ev.clientX - pointerDownX, ev.clientY - pointerDownY);
      if (pointerDragDist > 5 || ev.buttons === 2 || ev.buttons === 4 || ev.altKey) {
        canvas3D.style.cursor = 'grabbing';
        rotateCamera(-dx * 0.0075, dy * 0.0042);
        return;
      }
    }
    const res = raycastGroundTile(ev);
    if (res) zd.hoveredTile = { x: res.tx, y: res.ty };
  };
  const onPointerUp = () => {
    if (!isPointerOrbiting && !isMapPanning) return;
    if (pointerDragDist > 6) {
      suppressNextClickUntil = performance.now() + 120;
    }
    isPointerOrbiting = false;
    isMapPanning = false;
    mapGrabWorld = null;
    pointerDragDist = 0;
    if (canvas3D) canvas3D.style.cursor = 'grab';
  };
  const onDblClick = (ev) => {
    if (!mapViewActive || mode === 'classic2d' || document.querySelector('#plf-modal-backdrop')) return;
    ev.preventDefault();
    if (mapZoom > 0.95) {
      exitMapView3D();
      return;
    }
    const hit = raycastGroundMeters(ev);
    setMapZoom(mapZoom * 1.45, hit);
  };
  const onClick = (ev) => {
    if (performance.now() < suppressNextClickUntil || ev.altKey) return;
    const zd = zdGetter();
    if (!zd || mode === 'classic2d' || document.querySelector('#plf-modal-backdrop')) return;
    const res = raycastGroundTile(ev);
    if (!res) return;

    const rect = canvas3D.getBoundingClientRect();
    pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const bHits = raycaster.intersectObjects(
      buildingEntries.map((be) => be.group),
      true
    );
    if (bHits.length > 0) {
      let cur = bHits[0].object;
      while (cur && !cur.userData?.buildingId) cur = cur.parent;
      if (cur?.userData?.buildingId) {
        const state = deps.getState?.();
        const pl = state?.players?.[state.activePlayerIndex];
        const dx = cur.userData.doorX ?? (cur.userData.tileX + 0.5);
        const dy = cur.userData.doorY ?? (cur.userData.tileY + 0.5);
        const dist = pl ? Math.hypot((pl.wx ?? pl.x + 0.5) - dx, (pl.wy ?? pl.y + 0.5) - dy) : 99;
        if (dist <= 0.85) {
          zd.emitEnterBuilding?.(cur.userData.buildingId);
          return;
        }
        zd.setGpsTarget?.(cur.userData.buildingId);
        zd.emitTileClick?.(Math.floor(dx), Math.floor(dy));
        return;
      }
    }

    if (deps.tryPokemonClick?.(res.wx, res.wy)) return;
    if (deps.tryResidentialClick?.(res.tx, res.ty)) return;
    zd.emitTileClick?.(res.tx, res.ty);
  };
  const onWheel = (ev) => {
    const zd = zdGetter();
    if (!zd || mode === 'classic2d') return;
    ev.preventDefault();
    if (mapViewActive) {
      const hit = raycastGroundMeters(ev);
      const zoomingIn = ev.deltaY < 0;
      setMapZoom(zoomingIn ? mapZoom * 1.18 : mapZoom / 1.18, zoomingIn ? hit : null);
      return;
    }
    if (ev.deltaY < 0) zd.zoomIn?.();
    else zd.zoomOut?.();
  };
  const isOrbitLeftKey = (ev) =>
    ev.code === 'KeyQ' ||
    ev.code === 'BracketLeft' ||
    ev.code === 'PageUp' ||
    ev.code === 'Numpad7' ||
    (ev.shiftKey && ev.code === 'ArrowLeft');
  const isOrbitRightKey = (ev) =>
    ev.code === 'KeyR' ||
    ev.code === 'BracketRight' ||
    ev.code === 'PageDown' ||
    ev.code === 'Numpad9' ||
    (ev.shiftKey && ev.code === 'ArrowRight');

  const onKeyDownCapture = (ev) => {
    if (!mapViewActive || mode === 'classic2d' || !webglAvailable) return;
    const tag = (ev.target?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (document.querySelector('#plf-modal-backdrop, #plf-dev-backdrop, #plf-3d-showcase-backdrop')) return;

    if (ev.key === '+' || ev.key === '=' || ev.code === 'NumpadAdd') {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      setMapZoom(mapZoom * 1.18);
      return;
    }
    if (ev.key === '-' || ev.key === '_' || ev.code === 'NumpadSubtract') {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      setMapZoom(mapZoom / 1.18);
      return;
    }
    if (!ev.shiftKey && !ev.ctrlKey && !ev.altKey) {
      let rawRight = 0;
      let rawDown = 0;
      if (ev.code === 'ArrowLeft' || ev.code === 'KeyA') rawRight -= 1;
      else if (ev.code === 'ArrowRight' || ev.code === 'KeyD') rawRight += 1;
      else if (ev.code === 'ArrowUp' || ev.code === 'KeyW') rawDown -= 1;
      else if (ev.code === 'ArrowDown' || ev.code === 'KeyS') rawDown += 1;
      if (rawRight !== 0 || rawDown !== 0) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        const panStep = 22 / Math.max(MAP_ZOOM_MIN, mapZoom);
        const cosY = Math.cos(orbitYaw);
        const sinY = Math.sin(orbitYaw);
        panMapBy(
          (rawRight * cosY + rawDown * sinY) * panStep,
          (-rawRight * sinY + rawDown * cosY) * panStep
        );
        return;
      }
    }
    if (ev.code === 'KeyC' || ev.code === 'Digit0') {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      centerMapOnPlayer();
      return;
    }
    if (ev.code === 'KeyV' || ev.code === 'Escape') {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      exitMapView3D();
    }
  };

  const onKeyDown = (ev) => {
    const tag = (ev.target?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (document.querySelector('#plf-modal-backdrop, #plf-dev-backdrop, #plf-3d-showcase-backdrop')) return;
    if (!ev.repeat && (ev.key === 'b' || ev.key === 'B')) {
      ev.preventDefault();
      cycleMode();
      return;
    }
    if (!ev.repeat && (ev.key === 'h' || ev.key === 'H')) {
      ev.preventDefault();
      cycleHoneyGraphicsPreset();
      updateHoneyHudBtn();
      syncStateSnapshot();
      return;
    }
    if (mode === 'classic2d') return;
    if (mode === 'chase3d' && !mapViewActive && !ev.shiftKey && !ev.ctrlKey && !ev.altKey) {
      if (ev.code === 'ArrowDown' || ev.code === 'KeyS') {
        chaseSteerHeld.down = true;
      }
      if (ev.code === 'ArrowLeft' || ev.code === 'KeyA') {
        chaseSteerHeld.left = true;
        return;
      }
      if (ev.code === 'ArrowRight' || ev.code === 'KeyD') {
        chaseSteerHeld.right = true;
        return;
      }
    }
    if (isOrbitLeftKey(ev)) {
      ev.preventDefault();
      if (!ev.repeat) rotateCamera(-0.24);
      orbitHeld.left = true;
    } else if (isOrbitRightKey(ev)) {
      ev.preventDefault();
      if (!ev.repeat) rotateCamera(0.24);
      orbitHeld.right = true;
    } else if (!ev.repeat && (ev.code === 'KeyC' || ev.code === 'Digit0')) {
      if (mapViewActive) centerMapOnPlayer();
      else resetCamera();
    }
  };
  const onKeyUp = (ev) => {
    if (ev.code === 'ArrowLeft' || ev.code === 'KeyA') chaseSteerHeld.left = false;
    if (ev.code === 'ArrowRight' || ev.code === 'KeyD') chaseSteerHeld.right = false;
    if (ev.code === 'ArrowDown' || ev.code === 'KeyS') chaseSteerHeld.down = false;
    if (ev.code === 'KeyQ' || ev.code === 'BracketLeft' || ev.code === 'PageUp' || ev.code === 'Numpad7' || ev.code === 'ArrowLeft') {
      orbitHeld.left = false;
    }
    if (ev.code === 'KeyR' || ev.code === 'BracketRight' || ev.code === 'PageDown' || ev.code === 'Numpad9' || ev.code === 'ArrowRight') {
      orbitHeld.right = false;
    }
  };
  const onBlur = () => {
    orbitHeld.left = false;
    orbitHeld.right = false;
    chaseSteerHeld.left = false;
    chaseSteerHeld.right = false;
    chaseSteerHeld.down = false;
    chaseSteerVelSmooth = 0;
    isPointerOrbiting = false;
    isMapPanning = false;
    mapGrabWorld = null;
  };

  function bindEvents() {
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDownCapture, true);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('blur', onBlur);
    canvas3D.addEventListener('contextmenu', onContextMenu);
    canvas3D.addEventListener('pointerdown', onPointerDown);
    canvas3D.addEventListener('pointermove', onPointerMove);
    canvas3D.addEventListener('click', onClick);
    canvas3D.addEventListener('dblclick', onDblClick);
    canvas3D.addEventListener('wheel', onWheel, { passive: false });
  }

  function start() {
    if (destroyed) return;
    if (!initThree()) {
      syncStateSnapshot();
      return;
    }
    syncStateSnapshot();
    lastTime = performance.now();
    rafId = requestAnimationFrame(stepAndRender);
  }

  function destroy() {
    destroyed = true;
    if (buildTimerId !== null) {
      clearTimeout(buildTimerId);
      buildTimerId = null;
    }
    if (rafId !== null) cancelAnimationFrame(rafId);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('keydown', onKeyDownCapture, true);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('blur', onBlur);
    canvas3D?.removeEventListener('contextmenu', onContextMenu);
    canvas3D?.removeEventListener('pointerdown', onPointerDown);
    canvas3D?.removeEventListener('pointermove', onPointerMove);
    canvas3D?.removeEventListener('click', onClick);
    canvas3D?.removeEventListener('dblclick', onDblClick);
    canvas3D?.removeEventListener('wheel', onWheel);
    canvas3D?.remove();
    orbitHudEl?.remove();
    mapHudEl?.remove();
    unsubHoneyHud?.();
    honeyPostCtrl?.dispose?.();
    radarCtrl?.dispose?.();
    pokemon3DCtrl?.dispose?.();
    signageCtrl?.dispose?.();
    estatesCtrl?.dispose?.();
    roadsCtrl?.dispose?.();
    parksCtrl?.dispose?.();
    waterCtrl?.dispose?.();
    foliageCtrl?.dispose?.();
    streetPropsCtrl?.dispose?.();
    livingTownsCtrl?.dispose?.();
    atmosphereCtrl?.dispose?.();
    envRT?.dispose?.();
    envRT = null;
    renderer?.dispose();
  }

  return {
    start,
    destroy,
    setMode,
    cycleMode,
    rotateCamera,
    resetCamera,
    toggleMapView3D,
    enterMapView3D,
    exitMapView3D,
    setMapZoom,
    panMapBy,
    centerMapOnPlayer,
    resize,
    transformInputVector,
    stepHeading10Deg: (dir = 1) => stepChaseHeading(dir * CHASE_STEP_RAD),
    isBackingUp: () => mode === 'chase3d' && lastRawBackward,
    getMode: () => mode,
  };
}

/**
 * Interactive 360° Palworld 3D Turntable Showcase Modal:
 * - Outline-free Palworld-shaded Tobi, Anni, Trump, Polizei & Oma (idle / walk / run toggle)
 * - 3D Mustang Fastback & Porsche 911 GT3 RS
 */
export function openV3ModelShowcaseModal() {
  const existing = document.querySelector('#plf-3d-showcase-backdrop');
  if (existing) existing.remove();

  const backdrop = document.createElement('div');
  backdrop.id = 'plf-3d-showcase-backdrop';
  backdrop.className = 'modal-backdrop';
  backdrop.style.cssText =
    'position:fixed;inset:0;z-index:10050;background:rgba(9,13,22,0.84);display:flex;align-items:center;justify-content:center;padding:16px;';

  const keys = Object.keys(SHOWCASE_ITEMS);
  let activeKey = 'anni';
  let activeAnimName = 'idle';

  backdrop.innerHTML = `
    <div style="width:min(880px,96vw);background:linear-gradient(180deg,#0f172a,#1e293b);border:4px solid #090d16;box-shadow:8px 8px 0 #090d16;border-radius:16px;overflow:hidden;color:#f8fafc;font-family:'Space Grotesk',sans-serif;">
      <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 18px;background:linear-gradient(90deg,#1e1b4b,#0f172a);border-bottom:3px solid #38bdf8;">
        <div>
          <div style="font-size:20px;font-weight:900;color:#fde047;white-space:nowrap;">🧊 V3.3 · PALWORLD 3D-MODELLE SHOWCASE</div>
          <div id="plf-3d-sub" style="font-size:12.5px;color:#cbd5e1;">Ziehen zum Drehen · Animierte 3D-Figuren &amp; 3D-Fahrzeuge</div>
        </div>
        <button type="button" id="plf-3d-close" class="btn btn-amber" style="font-weight:900;">✖ Schließen [ESC]</button>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 16px;background:#090d16;flex-wrap:wrap;">
        <div style="display:flex;gap:6px;flex-wrap:wrap;" id="plf-3d-tabs">
          ${keys
            .map(
              (k) =>
                `<button type="button" data-model-key="${k}" class="btn" style="padding:5px 10px;font-size:12px;font-weight:800;border:2px solid ${SHOWCASE_ITEMS[k].accent};">${SHOWCASE_ITEMS[k].label}</button>`
            )
            .join('')}
        </div>
        <div id="plf-3d-anims" style="display:flex;gap:6px;">
          <button type="button" data-anim="idle" class="btn" style="padding:4px 10px;font-size:12px;font-weight:800;">Idle</button>
          <button type="button" data-anim="walk" class="btn" style="padding:4px 10px;font-size:12px;font-weight:800;">Walk</button>
          <button type="button" data-anim="run" class="btn" style="padding:4px 10px;font-size:12px;font-weight:800;">Run</button>
        </div>
      </div>
      <div style="position:relative;height:420px;background:radial-gradient(circle at 50% 44%, #1d4ed8 0%, #0f172a 78%);">
        <canvas id="plf-3d-showcase-canvas" style="width:100%;height:100%;display:block;cursor:grab;"></canvas>
        <div id="plf-3d-status" style="position:absolute;bottom:10px;left:14px;background:rgba(9,13,22,0.88);border:2px solid #38bdf8;border-radius:8px;padding:4px 10px;font-size:12px;font-weight:800;color:#bae6fd;">Lade 3D-Modell…</div>
      </div>
    </div>
  `;
  document.body.appendChild(backdrop);

  const canvas = backdrop.querySelector('#plf-3d-showcase-canvas');
  const statusEl = backdrop.querySelector('#plf-3d-status');
  const subEl = backdrop.querySelector('#plf-3d-sub');
  const animBar = backdrop.querySelector('#plf-3d-anims');
  const closeBtn = backdrop.querySelector('#plf-3d-close');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setSize(canvas.clientWidth || 820, canvas.clientHeight || 420, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, (canvas.clientWidth || 820) / (canvas.clientHeight || 420), 0.1, 100);
  camera.position.set(0, 2.5, 8.2);
  camera.lookAt(0, 1.85, 0);

  const gMap = createToonGradientTexture();
  scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x94a3b8, 1.35));
  const key = new THREE.DirectionalLight(0xfff5e0, 1.9);
  key.position.set(6, 10, 8);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xbae6fd, 0.65);
  rim.position.set(-7, 5, -6);
  scene.add(rim);

  const stage = new THREE.Mesh(
    new THREE.CylinderGeometry(3.8, 4.1, 0.35, 36),
    new THREE.MeshToonMaterial({ color: 0x1e293b, gradientMap: gMap })
  );
  stage.position.y = -0.18;
  scene.add(stage);

  const neonRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.85, 0.08, 8, 48).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  neonRing.position.y = 0.02;
  scene.add(neonRing);

  const turntable = new THREE.Group();
  scene.add(turntable);

  const loader = new GLTFLoader();
  const cache = {};
  let currentHeroInst = null;
  let currentCarObj = null;
  let dragging = false;
  let lastX = 0;
  let rotY = 0.36;
  let closed = false;
  let raf = 0;
  let lastTs = performance.now();

  function syncAnimButtons() {
    backdrop.querySelectorAll('[data-anim]').forEach((b) => {
      const sel = b.getAttribute('data-anim') === activeAnimName;
      b.style.background = sel ? '#fde047' : '#1e293b';
      b.style.color = sel ? '#090d16' : '#f8fafc';
    });
  }

  function loadAndShow(keyName) {
    activeKey = keyName;
    const item = SHOWCASE_ITEMS[keyName];
    subEl.textContent = item.subtitle;
    neonRing.material.color.set(item.accent);
    animBar.style.display = item.kind === 'hero' ? 'flex' : 'none';
    backdrop.querySelectorAll('[data-model-key]').forEach((b) => {
      const sel = b.getAttribute('data-model-key') === keyName;
      b.style.background = sel ? item.accent : '#1e293b';
      b.style.color = sel ? '#090d16' : '#f8fafc';
    });
    while (turntable.children.length > 0) turntable.remove(turntable.children[0]);
    currentHeroInst = null;
    currentCarObj = null;

    if (item.kind === 'car') {
      camera.position.set(0, 2.5, 8.8);
      camera.lookAt(0, 0.95, 0);
      if (cache[keyName]) {
        currentCarObj = cache[keyName];
        turntable.add(currentCarObj.group);
        statusEl.textContent = `✅ ${item.label} · Echtes 3D-GLB-Modell`;
        return;
      }
      statusEl.textContent = `⏳ Lade 3D-Auto ${item.label}…`;
      loadBlenderCarBundle(loader, item.key)
        .then((bundle) => {
          if (closed) return;
          const carObj = instantiateBlenderCar(bundle, { withHeadlights: false });
          carObj.group.scale.setScalar(1.26);
          carObj.group.rotation.y = -Math.PI / 2;
          cache[keyName] = carObj;
          if (activeKey === keyName) {
            currentCarObj = carObj;
            turntable.add(carObj.group);
            statusEl.textContent = `✅ ${item.label} · Echtes 3D-GLB-Modell`;
          }
        })
        .catch((err) => {
          if (closed) return;
          console.warn('[ModelShowcase] Failed to load vehicle GLB:', item.key, err);
          if (activeKey === keyName) {
            statusEl.textContent = `⚠️ Fehler beim Laden von ${item.label}`;
          }
        });
      return;
    }

    camera.position.set(0, 2.45, 7.9);
    camera.lookAt(0, 1.95, 0);
    if (cache[keyName]) {
      currentHeroInst = cache[keyName];
      currentHeroInst.setAnimState(activeAnimName, 1.0);
      turntable.add(currentHeroInst.wrapper);
      statusEl.textContent = `✅ ${item.label} · Palworld-3D + Rig aktiv`;
      syncAnimButtons();
      return;
    }
    statusEl.textContent = `⏳ Lade animiertes Palworld-Rig für ${item.label}…`;
    loadHeroRigBundle(loader, item.key)
      .then((bundle) => {
        if (closed) return;
        const inst = instantiateHeroInstance(bundle, gMap, 3.85);
        inst.wrapper.rotation.y = -Math.PI / 2;
        cache[keyName] = inst;
        if (activeKey === keyName) {
          currentHeroInst = inst;
          currentHeroInst.setAnimState(activeAnimName, 1.0);
          turntable.add(inst.wrapper);
          statusEl.textContent = `✅ ${item.label} · Palworld-3D + ${inst.rigged ? 'Knochen-Rig aktiv' : 'Statisch'}`;
          syncAnimButtons();
        }
      })
      .catch(() => {
        if (!closed) statusEl.textContent = `⚠️ ${item.label} konnte nicht geladen werden`;
      });
  }

  function renderLoop(now) {
    if (closed) return;
    raf = requestAnimationFrame(renderLoop);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    if (!dragging) rotY += 0.0065;
    turntable.rotation.y = rotY;
    if (currentHeroInst?.mixer) currentHeroInst.mixer.update(dt);
    if (currentCarObj?.wheels) {
      for (const w of currentCarObj.wheels) w.spin.rotation.z -= dt * 2.4;
    }
    renderer.render(scene, camera);
  }

  const onDown = (e) => { dragging = true; lastX = e.clientX; canvas.style.cursor = 'grabbing'; };
  const onMove = (e) => { if (!dragging) return; rotY += (e.clientX - lastX) * 0.012; lastX = e.clientX; };
  const onUp = () => { dragging = false; canvas.style.cursor = 'grab'; };
  const onKey = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };

  function close() {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(raf);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('keydown', onKey, true);
    renderer.dispose();
    backdrop.remove();
  }

  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('keydown', onKey, true);
  closeBtn.addEventListener('click', close);
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
  backdrop.querySelectorAll('[data-model-key]').forEach((btn) => {
    btn.addEventListener('click', () => loadAndShow(btn.getAttribute('data-model-key')));
  });
  backdrop.querySelectorAll('[data-anim]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeAnimName = btn.getAttribute('data-anim');
      currentHeroInst?.setAnimState(activeAnimName, 1.0);
      syncAnimButtons();
    });
  });

  loadAndShow(activeKey);
  syncAnimButtons();
  raf = requestAnimationFrame(renderLoop);
  return { close, showModel: loadAndShow };
}
