// Project Love Fighter v3.2.0 — GTA-San-Andreas × Neo-Retro Pop-Art 3D Overworld Engine
// - Sharp 3D asphalt roads, beveled concrete sidewalks & ornate stone Isar bridges (roadNetwork3D.js)
// - Recessed 3D emerald river & turquoise ocean with animated GLSL waves & foam (water3D.js)
// - Unified prop layout synced with 2D-Klassik (worldPropsLayout.js)
// - Instanced wind-swaying 3D grass tufts, willows, palms, utility poles + wires & cliffs (foliage3D.js, streetProps3D.js)
// - Golden-afternoon sky dome, drifting cel clouds & texel-snapped PCFSoftShadowMap sun (atmosphere3D.js)
// - Option D Hybrid 3D Models:
//     * Blender 4.0 hard-surface ford_mustang.glb & vw_eos.glb (spinning/steering Wheel_FL/FR/RL/RR)
//     * Tripo3D V3.2 outline-free rigged heroes (muscular Tobi, shorter-bob Anni: idle/walk/run)
// - Articulated stylized 3D pedestrians & roaming street gangs (npcCharacters3D.js)

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { FROZEN_MAP_GRID, MAP_DIMENSIONS } from './mapDataV2.js';
import { buildClean3DGroundCanvas } from './groundTexture3D.js';
import { createPopArtCar3D } from './popArtCars3D.js';
import { buildWorldPropsLayout } from './worldPropsLayout.js';
import { buildRoadNetwork3D } from './roadNetwork3D.js';
import { buildWater3D } from './water3D.js';
import { buildFoliage3D } from './foliage3D.js';
import { buildStreetProps3D } from './streetProps3D.js';
import { buildAtmosphere3D } from './atmosphere3D.js';
import { createStylizedNpc3D } from './npcCharacters3D.js';
import {
  createPopArtFacadeTextures,
  createLandmark3D,
  createCityIconicExtras3D,
  createResidentialHouse3D,
  createCompactBadgeSprite,
} from './cityArchitecture3D.js';

const TILE_SIZE = 10;
const WORLD_W = MAP_DIMENSIONS.width * TILE_SIZE;
const WORLD_H = MAP_DIMENSIONS.height * TILE_SIZE;
const INK_HEX = 0x090d16;

export const CAMERA_MODES = ['tilt3d', 'chase3d', 'top3d', 'classic2d'];

export const CAMERA_MODE_META = {
  tilt3d: { label: '🧊 3D-Schräg [B]', short: '3D-Schrägblick' },
  chase3d: { label: '🏎️ 3D-Chase [B]', short: '3D-Verfolger' },
  top3d: { label: '🦅 3D-Vogel [B]', short: '3D-Vogelblick' },
  classic2d: { label: '🎨 2D-Klassik [B]', short: '2D-Pop-Art' },
};

const CAR_MODEL_CONFIGS = {
  ford_mustang: { url: './assets/models/ford_mustang.glb', targetLength: 4.15 },
  vw_eos: { url: './assets/models/vw_eos.glb', targetLength: 3.92 },
};

const HERO_MODEL_CONFIGS = {
  tobi: {
    baseUrl: './assets/models/tobi_idle.glb',
    staticFallback: './assets/models/tobi.glb',
    clips: {
      idle: './assets/models/tobi_idle.glb',
      walk: './assets/models/tobi_walk.glb',
      run: './assets/models/tobi_run.glb',
    },
    label: 'Tobi (3D V3.2 Animiert)',
    subtitle: 'Muskulös · Schnauzer · Unterarm- & Handrücken-Tattoo · Idle / Walk / Run',
    accent: '#f59e0b',
    targetHeight: 2.38,
    // V3.2 Tripo3D rig faces pure +X (0.000 rad); measureSkeletonYawToPlusX averages both feet
    forwardOffsetY: 0,
    outlineThickness: 0.011,
  },
  anni: {
    baseUrl: './assets/models/anni_idle.glb',
    staticFallback: './assets/models/anni.glb',
    clips: {
      idle: './assets/models/anni_idle.glb',
      walk: './assets/models/anni_walk.glb',
      run: './assets/models/anni_run.glb',
    },
    label: 'Anni (3D V3.2 Animiert)',
    subtitle: 'Kurzer Bob · Pink-Cap · Sport-BH & Cargo-Jeansrock (1,75 m / 58 kg)',
    accent: '#ec4899',
    targetHeight: 2.26,
    // V3.2 Tripo3D rig faces pure +X (0.000 rad); measureSkeletonYawToPlusX averages both feet
    forwardOffsetY: 0,
    outlineThickness: 0.010,
  },
};

const SHOWCASE_ITEMS = {
  tobi: { kind: 'hero', key: 'tobi', label: 'Tobi (3D V3.2)', subtitle: HERO_MODEL_CONFIGS.tobi.subtitle, accent: '#f59e0b' },
  anni: { kind: 'hero', key: 'anni', label: 'Anni (3D V3.2)', subtitle: HERO_MODEL_CONFIGS.anni.subtitle, accent: '#ec4899' },
  ford_mustang: {
    kind: 'car',
    key: 'ford_mustang',
    label: 'Ford Mustang GT (Blender)',
    subtitle: 'Blender 4.0 Hard-Surface Fastback · Amber-Stripes, Quad-Exhaust & 10-Speichen-Felgen',
    accent: '#38bdf8',
    spec: { bodyColor: '#111827', accentColor: '#f59e0b' },
  },
  vw_eos: {
    kind: 'car',
    key: 'vw_eos',
    label: 'VW Eos Cabrio (Blender)',
    subtitle: 'Blender 4.0 Open-Top Cabrio · Chrom-A-Säulen, Tan-Leder & Rosa Schaltknauf',
    accent: '#a78bfa',
    spec: { bodyColor: '#6f88a3', accentColor: '#ec4899' },
  },
};

const POKEMON_BIOME_RING = {
  water: 0x0ea5e9,
  beach: 0xf59e0b,
  forest: 0x22c55e,
  night: 0xa855f7,
  street: 0xef4444,
  park: 0x4ade80,
};

function createToonGradientTexture() {
  // Smooth warm 4-band GTA/Pop-Art cel ramp (prevents harsh muddy shadows on skin!)
  const data = new Uint8Array([
    146, 146, 158, 255,
    188, 188, 198, 255,
    226, 226, 232, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Clean vibrance & gentle warm brightness lift (NO harsh levels=7 RGB rounding / skin blotches!).
 */
function enhanceTextureToCleanPopArt(srcTex) {
  try {
    const img = srcTex?.image;
    if (!img || typeof document === 'undefined') return srcTex;
    const w = Math.min(1024, img.width || img.naturalWidth || 512);
    const h = Math.min(1024, img.height || img.naturalHeight || 512);
    if (w < 8 || h < 8) return srcTex;

    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    const id = ctx.getImageData(0, 0, w, h);
    const d = id.data;

    for (let i = 0; i < d.length; i += 4) {
      let r = d[i] / 255;
      let g = d[i + 1] / 255;
      let b = d[i + 2] / 255;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const sat = 1.18;
      r = Math.max(0, Math.min(1, lum + (r - lum) * sat));
      g = Math.max(0, Math.min(1, lum + (g - lum) * sat));
      b = Math.max(0, Math.min(1, lum + (b - lum) * sat));
      // Gentle bright sRGB lift
      r = Math.pow(r, 0.96);
      g = Math.pow(g, 0.96);
      b = Math.pow(b, 0.96);
      d[i] = Math.round(r * 255);
      d[i + 1] = Math.round(g * 255);
      d[i + 2] = Math.round(b * 255);
    }
    ctx.putImageData(id, 0, 0);

    const out = new THREE.CanvasTexture(c);
    out.colorSpace = THREE.SRGBColorSpace;
    out.flipY = srcTex.flipY;
    out.wrapS = srcTex.wrapS;
    out.wrapT = srcTex.wrapT;
    out.anisotropy = 4;
    out.needsUpdate = true;
    return out;
  } catch {
    return srcTex;
  }
}

/**
 * Creates a crisp inverted-hull comic ink outline material compatible with SkinnedMesh bones.
 */
function createInvertedHullOutlineMaterial(thickness = 0.025) {
  const mat = new THREE.MeshBasicMaterial({
    color: INK_HEX,
    side: THREE.BackSide,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uOutlineThickness = { value: thickness };
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      '#include <common>\nuniform float uOutlineThickness;'
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\ntransformed += normalize(objectNormal) * uOutlineThickness;'
    );
  };
  mat.customProgramCacheKey = () => `plf_ink_hull_${thickness.toFixed(4)}`;
  return mat;
}

/**
 * Converts a loaded hero GLTF scene into clean vibrant cel-shaded Pop-Art MeshToonMaterial + subtle comic ink hull.
 */
function stylizeHeroRigAsPopArt(root, gradientMap, outlineThickness = 0.011) {
  const outlineMat = createInvertedHullOutlineMaterial(outlineThickness);
  const hullPairs = [];

  root.traverse((obj) => {
    if (!obj.isMesh || obj.userData?.isInkHull) return;
    obj.castShadow = true;
    obj.receiveShadow = true;

    const srcMat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    const rawTex = srcMat?.map || null;
    const popTex = rawTex ? enhanceTextureToCleanPopArt(rawTex) : null;
    if (popTex) popTex.colorSpace = THREE.SRGBColorSpace;

    obj.material = new THREE.MeshToonMaterial({
      color: popTex ? 0xffffff : (srcMat?.color?.clone?.() || new THREE.Color(0xf8fafc)),
      map: popTex || undefined,
      gradientMap,
    });

    hullPairs.push(obj);
  });

  for (const mesh of hullPairs) {
    try {
      let hull;
      if (mesh.isSkinnedMesh && mesh.skeleton) {
        hull = new THREE.SkinnedMesh(mesh.geometry, outlineMat);
        hull.bind(mesh.skeleton, mesh.bindMatrix);
      } else {
        hull = new THREE.Mesh(mesh.geometry, outlineMat);
      }
      hull.position.copy(mesh.position);
      hull.quaternion.copy(mesh.quaternion);
      hull.scale.copy(mesh.scale);
      hull.frustumCulled = false;
      hull.userData.isInkHull = true;
      hull.renderOrder = -1;
      mesh.parent?.add(hull);
    } catch {
      // Ignore outline failure on degenerate geometries
    }
  }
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
    // Rotation around Y by +theta transforms (x, z) -> (x*cos + z*sin, -x*sin + z*cos).
    // Setting -fx*sin + fz*cos = 0 yields theta = atan2(fz, fx).
    return Math.atan2(fz, fx);
  } catch {
    return fallbackYaw;
  }
}

const heroBundlePromiseCache = new Map();
const carBundlePromiseCache = new Map();

/**
 * Loads a Blender 4.0 sculpted car GLB and prepares it for instant cloning with spinning/steering wheels.
 */
function loadBlenderCarBundle(loader, carId) {
  const cfg = CAR_MODEL_CONFIGS[carId];
  if (!cfg) return Promise.reject(new Error(`Unknown Blender car ${carId}`));
  if (carBundlePromiseCache.has(carId)) return carBundlePromiseCache.get(carId);
  const p = new Promise((resolve, reject) => {
    loader.load(
      cfg.url,
      (gltf) => resolve({ baseScene: gltf.scene, cfg, carId }),
      undefined,
      (err) => {
        carBundlePromiseCache.delete(carId);
        reject(err);
      }
    );
  });
  carBundlePromiseCache.set(carId, p);
  return p;
}

function instantiateBlenderCar(bundle, { withHeadlights = true } = {}) {
  const { baseScene, cfg } = bundle;
  const wrapper = new THREE.Group();
  const root = baseScene.clone(true);

  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    // Keep sleek metallic PBR car materials crisp & glossy under golden-afternoon lighting!
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
      if (m && m.isMeshStandardMaterial) {
        m.envMapIntensity = 1.15;
      }
    });
  });

  // Scale uniformly to exact world length & sit tires precisely at y = 0
  root.updateMatrixWorld(true);
  const box0 = new THREE.Box3().setFromObject(root);
  const size0 = new THREE.Vector3();
  const center0 = new THREE.Vector3();
  box0.getSize(size0);
  box0.getCenter(center0);
  const scale = cfg.targetLength / Math.max(0.5, size0.x);
  root.scale.setScalar(scale);
  root.position.set(-center0.x * scale, -box0.min.y * scale, -center0.z * scale);
  wrapper.add(root);

  // Bind named wheel axle nodes (Wheel_FL, Wheel_FR, Wheel_RL, Wheel_RR) for real spin & front steer!
  const wheels = [];
  for (const wName of ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR']) {
    const node = root.getObjectByName(wName);
    if (!node || !node.parent) continue;
    const isFront = wName === 'Wheel_FL' || wName === 'Wheel_FR';
    const pivot = new THREE.Group();
    pivot.name = `${wName}_SteerPivot`;
    pivot.position.copy(node.position);
    const spin = new THREE.Group();
    spin.name = `${wName}_Spin`;
    node.position.set(0, 0, 0);
    node.parent.add(pivot);
    pivot.add(spin);
    spin.add(node);
    wheels.push({ pivot, spin, front: isFront });
  }

  let headlightGroup = null;
  if (withHeadlights) {
    headlightGroup = new THREE.Group();
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (const side of [-0.55, 0.55]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.65, 3.6, 12, 1, true), beamMat);
      cone.rotation.z = Math.PI / 2;
      cone.position.set(cfg.targetLength * 0.5 + 1.75, 0.45, side);
      headlightGroup.add(cone);
    }
    wrapper.add(headlightGroup);
  }

  return { group: wrapper, wheels, headlightGroup, isBlenderGlb: true };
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
    try {
      const edges = new THREE.EdgesGeometry(m.geometry, 30);
      m.add(new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: INK_HEX, opacity: 0.72, transparent: true })));
    } catch {
      // Ignore
    }
    g.add(m);
    return m;
  };

  // True human scale (~2.1 units tall with TILE_SIZE=10)
  const legH = tallSlim ? 0.92 : 0.84;
  const legW = tallSlim ? 0.19 : 0.24;
  const torsoH = tallSlim ? 0.68 : 0.76;
  const torsoW = tallSlim ? 0.48 : 0.62;

  addBox(legW, legH, legW, tallSlim ? skinMat : bottomMat, 0, legH * 0.5, -0.15);
  addBox(legW, legH, legW, tallSlim ? skinMat : bottomMat, 0, legH * 0.5, 0.15);

  if (tallSlim) {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.34, 0.34, 10), bottomMat);
    skirt.position.y = legH + 0.04;
    g.add(skirt);
  }

  addBox(0.32, torsoH, torsoW, topMat, 0, legH + torsoH * 0.5 + (tallSlim ? 0.08 : 0), 0);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), skinMat);
  head.position.y = legH + torsoH + 0.34 + (tallSlim ? 0.06 : 0);
  g.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hair.position.copy(head.position);
  g.add(hair);

  if (tallSlim) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.31, 0.12, 10), capMat);
    cap.position.set(0, head.position.y + 0.18, 0);
    g.add(cap);
  }
  return g;
}

/**
 * Loads a rigged hero with idle/walk/run AnimationClips and normalizes its height/floor/forward orientation.
 */
function loadHeroRigBundle(loader, heroKey) {
  const cfg = HERO_MODEL_CONFIGS[heroKey];
  if (!cfg) return Promise.reject(new Error(`Unknown hero ${heroKey}`));
  if (heroBundlePromiseCache.has(heroKey)) return heroBundlePromiseCache.get(heroKey);

  const loadOne = (url) =>
    new Promise((resolve, reject) => {
      loader.load(url, resolve, undefined, reject);
    });

  const p = Promise.all([
    loadOne(cfg.clips.idle),
    loadOne(cfg.clips.walk).catch(() => null),
    loadOne(cfg.clips.run).catch(() => null),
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
      }
      return { baseScene: idleGltf.scene, clips, cfg, rigged: true };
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
      heroBundlePromiseCache.delete(heroKey);
      throw err;
    });

  heroBundlePromiseCache.set(heroKey, p);
  return p;
}

/**
 * Instantiates a fresh animated hero instance from a loaded rig bundle using SkeletonUtils.clone.
 */
function instantiateHeroInstance(bundle, gradientMap, heightOverride = null) {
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

  // Compute outline thickness in local unscaled space so ink stroke matches world proportions
  const localThickness = Math.max(0.008, (cfg.outlineThickness || 0.025) / scale);
  stylizeHeroRigAsPopArt(root, gradientMap, localThickness);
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
    if (!mixer || !actions[nextName]) return;
    if (nextName === activeAnim) {
      actions[nextName].timeScale = speedScale;
      return;
    }
    const prev = actions[activeAnim];
    const next = actions[nextName];
    next.reset();
    next.setEffectiveTimeScale(speedScale);
    next.setEffectiveWeight(1);
    next.play();
    if (prev) prev.crossFadeTo(next, 0.2, false);
    activeAnim = nextName;
  };

  return { wrapper, root, mixer, actions, setAnimState, getAnimState: () => activeAnim, rigged };
}

function createRoundedContactShadow(radius = 0.9, opacity = 0.34) {
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 20).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: INK_HEX, transparent: true, opacity, depthWrite: false })
  );
  m.position.y = 0.08;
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
  let renderer = null;
  let scene = null;
  let camera = null;
  let groundTexture = null;
  let gradientMap = null;
  let facadeTextures = null;
  let rafId = null;
  let lastTime = performance.now();
  let fpsSmooth = 60;

  const gltfLoader = new GLTFLoader();
  const texLoader = new THREE.TextureLoader();
  const heroBundles = { tobi: null, anni: null };
  const carBundles = { ford_mustang: null, vw_eos: null };
  const glbLoaded = { tobi: false, anni: false, ford_mustang: false, vw_eos: false };
  const pokemonTexCache = new Map();

  let atmosphereCtrl = null;
  let waterCtrl = null;
  let foliageCtrl = null;
  let streetPropsCtrl = null;
  let propStats = {};

  const playerActors = [null, null];
  const buildingEntries = [];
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
  const pokeGroup = new THREE.Group();
  const driftGroup = new THREE.Group();
  const trafficPool = [];
  const pedPool = [];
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
    'position:absolute;inset:0;width:100%;height:100%;display:block;z-index:2;border-radius:inherit;cursor:pointer;';
  wrap.appendChild(canvas3D);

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
    renderer.toneMappingExposure = 1.04;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.4, 720);
    gradientMap = createToonGradientTexture();
    facadeTextures = createPopArtFacadeTextures();

    // Golden-afternoon GTA-style sky dome, drifting cel clouds & texel-snapped PCFSoftShadowMap sun!
    atmosphereCtrl = buildAtmosphere3D(scene, renderer);

    resize();
    bindEvents();
    applyModeVisibility();
    updateHudButton();
    buildTimerId = setTimeout(() => {
      buildTimerId = null;
      if (destroyed) return;
      buildWorldGeometry();
      scene.add(trafficGroup, pedGroup, pokeGroup, driftGroup);
      worldReady = true;
      syncStateSnapshot();
      loadHeroRigs();
      loadBlenderCars();
    }, 16);
    return true;
  }

  function buildWorldGeometry() {
    const buildings = deps.getBuildings?.() || [];
    const houses = deps.getResidentialHouses?.() || [];

    // 1. High-resolution terrain ground surface (organic grass, sand, plaza pads; roads & water layered sharply in 3D!)
    try {
      const cleanCanvas = buildClean3DGroundCanvas(FROZEN_MAP_GRID, { tilePx: 56, buildings });
      groundTexture = new THREE.CanvasTexture(cleanCanvas);
      groundTexture.colorSpace = THREE.SRGBColorSpace;
      groundTexture.anisotropy = 8;
      groundTexture.needsUpdate = true;
    } catch {
      groundTexture = null;
    }

    const groundGeo = new THREE.PlaneGeometry(WORLD_W, WORLD_H, 1, 1);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = groundTexture
      ? new THREE.MeshStandardMaterial({ map: groundTexture, roughness: 0.96, metalness: 0.0 })
      : new THREE.MeshToonMaterial({ color: 0x5b9f4b, gradientMap });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.set(WORLD_W * 0.5, -0.02, WORLD_H * 0.5);
    ground.receiveShadow = true;
    scene.add(ground);

    // Subtle cutout water recess plane? Mask water tiles slightly lower by placing continuous water3D at y=-0.26
    // and lifting land road/sidewalk slabs above y=0.055; ALSO place recessed water surface right at y=-0.004?
    // Wait: ground plane covers '~' tiles at y=-0.02, so water3D at y=-0.26 would be occluded beneath ground!
    // Solution: render ground with alpha cutouts on water tiles OR raise ground mesh as tiled land patches!
    // Let's cut out water tile pixels transparently on the groundTexture canvas (fast single pass) so recessed y=-0.26 water shines through with TRUE 3D depth!
    if (groundTexture?.image) {
      const gc = groundTexture.image;
      const gctx = gc.getContext('2d');
      const tw = gc.width / MAP_DIMENSIONS.width;
      const th = gc.height / MAP_DIMENSIONS.height;
      for (let ry = 0; ry < FROZEN_MAP_GRID.length; ry++) {
        const row = FROZEN_MAP_GRID[ry];
        for (let rx = 0; rx < row.length; rx++) {
          if (row[rx] === '~' || row[rx] === '=') {
            gctx.clearRect(Math.floor(rx * tw) - 1, Math.floor(ry * th) - 1, Math.ceil(tw) + 2, Math.ceil(th) + 2);
          }
        }
      }
      groundTexture.needsUpdate = true;
      groundMat.alphaTest = 0.4;
      groundMat.transparent = false;
      groundMat.needsUpdate = true;
    }

    // 2. Recessed 3D Water Basin (Isar River emerald + Algarve Ocean turquoise w/ animated GLSL waves & white shoreline foam!)
    waterCtrl = buildWater3D(FROZEN_MAP_GRID, gradientMap);
    scene.add(waterCtrl.group);

    // 3. Sharp 3D Road Network, Raised Beveled Sidewalks & Ornate Stone Isar Bridges!
    const roadRes = buildRoadNetwork3D(FROZEN_MAP_GRID, gradientMap);
    scene.add(roadRes.group);

    // 4. Named 3D Landmarks with bespoke architecture & compact uncut pill badges
    const occupiedTiles = new Set();
    for (const b of buildings) {
      occupiedTiles.add(`${b.tileX},${b.tileY}`);
      const bGroup = createLandmark3D(b, facadeTextures, gradientMap);
      bGroup.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      bGroup.position.set((b.tileX + 0.5) * TILE_SIZE, 0, (b.tileY + 0.5) * TILE_SIZE);
      bGroup.userData.buildingId = b.id;
      bGroup.userData.tileX = b.tileX;
      bGroup.userData.tileY = b.tileY;
      scene.add(bGroup);
      collectAnimatedProps(bGroup);

      const labelText = b.shortName || b.name || b.id;
      const badge = createCompactBadgeSprite(
        labelText,
        b.accentColor || '#fbbf24',
        'rgba(9,13,22,0.9)',
        '#f8fafc'
      );
      badge.position.set(0, (bGroup.userData.labelHeight || 9.2) + 0.8, 0);
      bGroup.add(badge);

      buildingEntries.push({
        id: b.id,
        group: bGroup,
        sprite: badge,
        tileX: b.tileX,
        tileY: b.tileY,
        baseWidth: badge.userData?.baseWidth || badge.scale.x,
        baseHeight: badge.userData?.baseHeight || badge.scale.y,
      });
    }

    // 5. Enterable 3D Residential Houses
    for (const h of houses) {
      if (occupiedTiles.has(`${h.tileX},${h.tileY}`)) continue;
      occupiedTiles.add(`${h.tileX},${h.tileY}`);
      const hm = createResidentialHouse3D(h, facadeTextures, gradientMap);
      hm.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      hm.position.set((h.tileX + 0.5) * TILE_SIZE, 0, (h.tileY + 0.5) * TILE_SIZE);
      scene.add(hm);
      houseMeshCount++;
    }

    // 6. Bespoke Iconic 3D Extras (Frauenkirche, Olympiaturm, Siegestor, Altbau blocks, trees, Algarve pier)
    const extras = createCityIconicExtras3D(FROZEN_MAP_GRID, facadeTextures, gradientMap, occupiedTiles);
    if (extras?.group) {
      extras.group.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = false; // keep frame rate blazing fast across 84 Altbau fillers
          o.receiveShadow = true;
        }
      });
      scene.add(extras.group);
      collectAnimatedProps(extras.group);
      blockHouseCount = extras.blockHouseCount || 0;
      treeCount = extras.treeCount || 0;
    }

    // 7. Unified GTA-Pop-Art Prop Layout (synced 1:1 with drawWorldProps2D in 2D-Klassik!)
    const layout = buildWorldPropsLayout(FROZEN_MAP_GRID, buildings, houses);

    // 8. Instanced 3D Foliage (2,116 grass tufts w/ wind sway, flowering bushes, weeping willows, Algarve palms & agaves!)
    foliageCtrl = buildFoliage3D(layout, FROZEN_MAP_GRID, gradientMap);
    scene.add(foliageCtrl.group);
    treeCount += (foliageCtrl.counts?.willows || 0) + (foliageCtrl.counts?.palms || 0);

    // 9. Instanced Street Props (utility poles + sagging power lines, streetlights, bridge lanterns, traffic lights,
    //    hedges, garden fences, coastal guardrails, ochre Algarve cliffs/arch, parked cars & street furniture!)
    streetPropsCtrl = buildStreetProps3D(layout, gradientMap, (vId, spec) =>
      createPopArtCar3D(vId || 'vw_golf_3', spec || { bodyColor: '#ef4444' }, gradientMap, { withHeadlights: false })
    );
    scene.add(streetPropsCtrl.group);

    propStats = {
      roads: roadRes.stats,
      foliage: foliageCtrl.counts,
      props: streetPropsCtrl.counts,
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

  function loadHeroRigs() {
    for (const heroKey of ['tobi', 'anni']) {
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
        });
    }
  }

  function loadBlenderCars() {
    for (const carKey of Object.keys(CAR_MODEL_CONFIGS)) {
      loadBlenderCarBundle(gltfLoader, carKey)
        .then((bundle) => {
          if (destroyed) return;
          carBundles[carKey] = bundle;
          glbLoaded[carKey] = true;
          rebuildPlayerActors();
          syncStateSnapshot();
        })
        .catch(() => {
          // Keep procedural Pop-Art fallback active if GLB missing
          glbLoaded[carKey] = true;
        });
    }
  }

  function createPlayerActor(playerIdx, playerObj) {
    const vId = playerObj?.vehicleId || 'foot';
    const isTobi = playerObj?.id === 'prollo' || (playerObj?.id !== 'mausi' && playerIdx === 0);
    const charKey = isTobi ? 'tobi' : 'anni';

    const root = new THREE.Group();
    let wheels = [];
    let headlights = null;
    let heroInst = null;
    let isGlb = false;

    if (vId === 'foot') {
      if (heroBundles[charKey]) {
        heroInst = instantiateHeroInstance(heroBundles[charKey], gradientMap);
        root.add(heroInst.wrapper);
        isGlb = true;
      } else {
        root.add(
          buildProceduralCharacterMesh(isTobi ? 0x7c5b43 : 0x111827, isTobi ? 0xf59e0b : 0xec4899, !isTobi, gradientMap)
        );
      }
      root.add(createRoundedContactShadow(0.75, 0.34));
      const pRing = new THREE.Mesh(
        new THREE.RingGeometry(0.78, 0.98, 28).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: isTobi ? 0xf59e0b : 0xec4899, side: THREE.DoubleSide })
      );
      pRing.position.y = 0.09;
      root.add(pRing);
    } else if (carBundles[vId]) {
      const carObj = instantiateBlenderCar(carBundles[vId], { withHeadlights: true });
      root.add(carObj.group);
      wheels = carObj.wheels || [];
      headlights = carObj.headlightGroup || null;
      isGlb = true;
    } else {
      const vehicles = deps.getVehicles?.() || {};
      const vSpec = vehicles[vId] || {};
      const carObj = createPopArtCar3D(vId, vSpec, gradientMap, { withHeadlights: true });
      root.add(carObj.group);
      wheels = carObj.wheels || [];
      headlights = carObj.headlightGroup || null;
      isGlb = true;
    }

    scene.add(root);
    return {
      group: root,
      currentKind: `${vId}_${vId === 'foot' ? (heroInst ? 'rig' : 'proc') : (carBundles[vId] ? 'blenderglb' : 'popcar')}`,
      wheels,
      headlights,
      heroInst,
      spinAngle: 0,
    };
  }

  function spawnDriftSmoke(x, z, heading) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.72 });
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 5), mat);
    puff.position.set(
      x - Math.cos(heading) * 1.7 + (Math.random() - 0.5) * 0.75,
      0.32,
      z - Math.sin(heading) * 1.7 + (Math.random() - 0.5) * 0.75
    );
    driftGroup.add(puff);
    driftPuffs.push({ mesh: puff, life: 0.55, maxLife: 0.55 });

    const skid = new THREE.Mesh(
      new THREE.PlaneGeometry(0.62, 0.22).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: INK_HEX, transparent: true, opacity: 0.42 })
    );
    skid.position.set(x - Math.cos(heading) * 1.4, 0.08, z - Math.sin(heading) * 1.4);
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
    const key = zd?.gpsEnabled && zd?.gpsTargetId ? `${zd.gpsTargetId}_${state?.activePlayerIndex}` : '';
    if (key === lastGpsKey) return;
    lastGpsKey = key;

    if (gpsRibbonMesh) {
      scene.remove(gpsRibbonMesh);
      gpsRibbonMesh.geometry.dispose();
      gpsRibbonMesh.material.dispose();
      gpsRibbonMesh = null;
    }
    if (!zd?.gpsEnabled || !zd?.gpsTargetId) return;
    const b = buildingEntries.find((e) => e.id === zd.gpsTargetId);
    const pl = state?.players?.[state.activePlayerIndex];
    if (!b || !pl) return;

    const p0 = new THREE.Vector3((pl.wx ?? pl.x + 0.5) * TILE_SIZE, 0.35, (pl.wy ?? pl.y + 0.5) * TILE_SIZE);
    const p1 = new THREE.Vector3((b.tileX + 0.5) * TILE_SIZE, 0.35, (b.tileY + 0.5) * TILE_SIZE);
    const curve = new THREE.LineCurve3(p0, p1);
    const tubeGeo = new THREE.TubeGeometry(curve, 12, 0.26, 5, false);
    const tubeMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.85 });
    gpsRibbonMesh = new THREE.Mesh(tubeGeo, tubeMat);
    scene.add(gpsRibbonMesh);
  }

  /**
   * Transforms raw WASD/Arrow screen input (rawRight, rawDown) into world (x, y) motion
   * aligned with the active 3D camera view.
   * - In classic2d / tilt3d / top3d / fullOverview: fixed world screen-space (rawRight, rawDown).
   * - In chase3d: W/Up moves strictly forward into the camera view; A/D steer/strafe left/right.
   */
  function transformInputVector(rawRight, rawDown) {
    if (!rawRight && !rawDown) {
      lastRawBackward = false;
      return { dx: 0, dy: 0 };
    }
    const zd = zdGetter();
    if (!camera || mode !== 'chase3d' || zd?.fullOverviewActive || zd?.gpsOverlayOpen || !webglAvailable) {
      lastRawBackward = false;
      return { dx: rawRight, dy: rawDown };
    }

    lastRawBackward = rawDown > 0 && rawRight === 0;

    const fwd = new THREE.Vector3();
    camera.getWorldDirection(fwd);
    fwd.y = 0;
    if (fwd.lengthSq() < 1e-4) return { dx: rawRight, dy: rawDown };
    fwd.normalize();

    // Right vector in XZ plane: fwd × up(0,1,0) = (-fwd.z, 0, fwd.x)
    const rightX = -fwd.z;
    const rightZ = fwd.x;

    let forwardAmt;
    let sideAmt;
    if (rawDown < 0) {
      forwardAmt = 1;
      sideAmt = rawRight * 0.65;
    } else if (rawDown === 0 && rawRight !== 0) {
      forwardAmt = 0.72;
      sideAmt = rawRight * 0.7;
    } else {
      forwardAmt = -1;
      sideAmt = rawRight * 0.55;
    }

    const dx = fwd.x * forwardAmt + rightX * sideAmt;
    const dy = fwd.z * forwardAmt + rightZ * sideAmt;
    return { dx, dy };
  }

  function stepAndRender(nowMs) {
    if (destroyed) return;
    rafId = requestAnimationFrame(stepAndRender);
    if (!worldReady) return;
    if (document.querySelector('#plf-dev-backdrop, #plf-3d-showcase-backdrop')) return;

    const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastTime) / 1000));
    lastTime = nowMs;
    fpsSmooth = fpsSmooth * 0.92 + (1 / dt) * 0.08;

    const zd = zdGetter();
    if (!webglAvailable || mode === 'classic2d' || zd?.gpsOverlayOpen) {
      canvas3D.style.display = 'none';
      return;
    }
    canvas3D.style.display = 'block';

    const state = deps.getState?.();
    const cd = deps.getWorldSim?.();
    if (!state || !zd) return;

    const tSec = nowMs * 0.001;

    // 1. Animate recessed 3D water waves/foam, wind-swaying foliage, Ferris wheel, radar dishes & beach buoys
    waterCtrl?.update?.(tSec);
    foliageCtrl?.update?.(tSec);
    for (let i = 0; i < spinWheels.length; i++) {
      const sw = spinWheels[i];
      const axis = sw.userData?.spinAxis || 'z';
      sw.rotation[axis] += dt * (sw.userData?.spinSpeed || 0.55);
    }
    for (let i = 0; i < spinDishes.length; i++) {
      spinDishes[i].rotation.y += dt * (spinDishes[i].userData?.spinSpeed || 0.85);
    }
    for (let i = 0; i < bobbers.length; i++) {
      const b = bobbers[i];
      b.position.y =
        b.userData.bobBaseY +
        Math.sin(tSec * (b.userData.bobSpeed || 2.0) + (b.userData.bobPhase || 0)) * (b.userData.bobAmp || 0.14);
    }

    // Keep compact pill badges crisp and fade distant horizon labels cleanly
    for (const be of buildingEntries) {
      const isGps = zd.gpsEnabled && zd.gpsTargetId === be.id;
      const isHover = zd.hoveredTile && zd.hoveredTile.x === be.tileX && zd.hoveredTile.y === be.tileY;
      const distToCam = camera ? camera.position.distanceTo(be.group.position) : 60;
      const showAll = Boolean(zd.fullOverviewActive) || mode === 'top3d' || isGps || isHover;
      const farFade = showAll ? 1 : Math.max(0, Math.min(1, (128 - distToCam) / 42));
      const nearFade = !showAll && (mode === 'chase3d' || mode === 'tilt3d') ? Math.max(0, Math.min(1, (distToCam - 20) / 18)) : 1;
      const alpha = 0.96 * farFade * nearFade;
      be.sprite.visible = alpha > 0.03;
      if (be.sprite.visible) {
        const mult = isGps || isHover ? 1.16 : distToCam < 28 ? 0.72 : 0.92;
        be.sprite.scale.set(be.baseWidth * mult, be.baseHeight * mult, 1);
        be.sprite.material.opacity = alpha;
      }
    }

    // 2. Sync Players (Tobi & Anni) — animated rigged Pop-Art heroes OR Blender/Pop-Art vehicles
    for (let i = 0; i < 2; i++) {
      const pl = state.players?.[i];
      const vis = zd.tokenVisuals?.[i];
      if (!pl || !vis) continue;
      const desiredKind = pl.vehicleId || 'foot';
      const charKey = pl.id === 'prollo' || (pl.id !== 'mausi' && i === 0) ? 'tobi' : 'anni';
      const expectedKey =
        desiredKind === 'foot'
          ? `foot_${heroBundles[charKey] ? 'rig' : 'proc'}`
          : `${desiredKind}_${carBundles[desiredKind] ? 'blenderglb' : 'popcar'}`;

      if (!playerActors[i] || playerActors[i].currentKind !== expectedKey) {
        if (playerActors[i]) scene.remove(playerActors[i].group);
        playerActors[i] = createPlayerActor(i, pl);
      }

      const actor = playerActors[i];
      let wx = (vis.x ?? pl.wx ?? pl.x + 0.5) * TILE_SIZE;
      let wz = (vis.y ?? pl.wy ?? pl.y + 0.5) * TILE_SIZE;
      if (i !== (state.activePlayerIndex ?? 0) && desiredKind === 'foot') {
        const activeVis = zd.tokenVisuals?.[state.activePlayerIndex ?? 0];
        if (activeVis && Math.hypot((activeVis.x ?? 0) - (vis.x ?? 0), (activeVis.y ?? 0) - (vis.y ?? 0)) < 0.25) {
          wx += 1.65;
          wz += 0.95;
        }
      }
      const heading = vis.heading ?? pl.heading ?? 0;

      actor.group.position.set(wx, 0, wz);
      actor.group.rotation.y = -heading;

      const speed = Math.abs(vis.speed ?? (i === state.activePlayerIndex ? cd?.playerSpeed ?? 0 : 0));
      const steer = vis.steer ?? 0;

      if (desiredKind === 'foot') {
        if (actor.heroInst?.mixer) {
          if (speed > 2.8) {
            actor.heroInst.setAnimState('run', Math.max(0.85, Math.min(1.6, speed / 3.4)));
          } else if (speed > 0.14) {
            actor.heroInst.setAnimState('walk', Math.max(0.8, Math.min(1.5, speed / 1.9)));
          } else {
            actor.heroInst.setAnimState('idle', 1.0);
          }
          actor.heroInst.mixer.update(dt);
        } else {
          actor.group.position.y = speed > 0.1 ? Math.abs(Math.sin(tSec * 10 + i)) * 0.18 : 0;
        }
      } else {
        actor.spinAngle += speed * dt * 2.8;
        for (const w of actor.wheels) {
          w.spin.rotation.z = -actor.spinAngle;
          if (w.front) w.pivot.rotation.y = steer * 0.45;
        }
        actor.group.rotation.x = steer * Math.min(1, speed * 0.15) * 0.06;

        if (i === state.activePlayerIndex && (cd?.isDrifting || (Math.abs(steer) > 0.25 && speed > 1.2))) {
          skidCooldown -= dt;
          if (skidCooldown <= 0) {
            skidCooldown = 0.06;
            spawnDriftSmoke(wx, wz, heading);
          }
        }
      }
    }

    // 3. Animate drift puffs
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

    // 4. Sync Traffic Cars (cel-shaded Pop-Art sedans/hatchbacks/polizei)
    const cars = cd?.traffic || [];
    const maxCars = Math.min(cars.length, 24);
    while (trafficPool.length < maxCars) {
      const palette = ['#ef4444', '#facc15', '#3b82f6', '#10b981', '#f97316', '#f8fafc', '#a855f7'];
      const vIds = ['vw_golf_3', 'fiat_panda', 'opel_corsa_b', 'bmw_e36', 'mazda_mx5', 'police'];
      const idx = trafficPool.length;
      const carObj = createPopArtCar3D(
        vIds[idx % vIds.length],
        { bodyColor: palette[idx % palette.length], accentColor: '#090d16' },
        gradientMap,
        { withHeadlights: false }
      );
      carObj.group.scale.setScalar(0.92);
      trafficGroup.add(carObj.group);
      trafficPool.push(carObj);
    }
    for (let i = 0; i < trafficPool.length; i++) {
      const tc = trafficPool[i];
      if (i >= maxCars) {
        tc.group.visible = false;
        continue;
      }
      const c = cars[i];
      tc.group.visible = true;
      tc.group.position.set(c.x * TILE_SIZE, 0, c.y * TILE_SIZE);
      tc.group.rotation.y = -(c.heading ?? c.angle ?? 0);
      for (const w of tc.wheels) w.spin.rotation.z -= dt * 5.0;
    }

    // 5. Sync Pedestrians — Welle 4 articulated stylized 3D NPCs (swinging arms & legs!)
    const peds = cd?.pedestrians || [];
    const maxPeds = Math.min(peds.length, 28);
    const pedRoles = ['pedestrian', 'pedestrian', 'oma', 'polizei', 'bloods', 'pedestrian', 'pedestrian', 'trump'];
    while (pedPool.length < maxPeds) {
      const idx = pedPool.length;
      const role = pedRoles[idx % pedRoles.length];
      const topCol = [0xec4899, 0x38bdf8, 0xf59e0b, 0xa855f7, 0x22c55e][idx % 5];
      const npc = createStylizedNpc3D(role, { shirt: topCol, top: topCol }, gradientMap);
      npc.group.scale.setScalar(0.95);
      pedGroup.add(npc.group);
      pedPool.push(npc);
    }
    for (let i = 0; i < pedPool.length; i++) {
      const npc = pedPool[i];
      if (i >= maxPeds) {
        npc.group.visible = false;
        continue;
      }
      const pd = peds[i];
      npc.group.visible = true;
      npc.group.position.set(pd.x * TILE_SIZE, 0, pd.y * TILE_SIZE);
      npc.group.rotation.y = -(pd.heading ?? pd.angle ?? 0);
      npc.animate(tSec, i * 1.13, pd.speed ?? 1.4);
    }

    // 6. Sync Wild Pokémon spawns — high-res transparent Pop-Art sprite billboards (NO yellow spheres!)
    const pokes = state.wildPokemonSpawns || [];
    const maxPokes = Math.min(pokes.length, 16);
    while (pokePool.length < maxPokes) {
      const pg = new THREE.Group();
      const shadow = createRoundedContactShadow(0.95, 0.32);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide, transparent: true, opacity: 0.72 });
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.24, 24).rotateX(-Math.PI / 2), ringMat);
      ring.position.y = 0.09;
      const spriteMat = new THREE.SpriteMaterial({ transparent: true, depthWrite: false });
      const sprite = new THREE.Sprite(spriteMat);
      sprite.scale.set(2.85, 2.85, 1);
      sprite.position.y = 1.48;
      sprite.renderOrder = 12;
      pg.add(shadow, ring, sprite);
      pg.userData = { sprite, spriteMat, ringMat, lastPokeId: null };
      pokeGroup.add(pg);
      pokePool.push(pg);
    }
    for (let i = 0; i < pokePool.length; i++) {
      const pg = pokePool[i];
      if (i >= maxPokes) {
        pg.visible = false;
        continue;
      }
      const pk = pokes[i];
      pg.visible = true;
      pg.position.set(pk.wx * TILE_SIZE, 0, pk.wy * TILE_SIZE);
      pg.userData.sprite.position.y = 1.48 + Math.abs(Math.sin(tSec * 4.2 + i)) * 0.32;
      if (pg.userData.lastPokeId !== pk.pokeId) {
        const tex = getPokemonTexture(pk.pokeId);
        if (tex) {
          pg.userData.spriteMat.map = tex;
          pg.userData.spriteMat.needsUpdate = true;
        }
        pg.userData.ringMat.color.setHex(POKEMON_BIOME_RING[pk.biome] || 0x4ade80);
        pg.userData.lastPokeId = pk.pokeId;
      }
    }

    updateGpsRibbon(zd, state);

    // 7. Camera Mode Update (tightened for true miniature-city hero proportions)
    const activeIdx = state.activePlayerIndex ?? 0;
    const ap = state.players?.[activeIdx];
    const vis = zd.tokenVisuals?.[activeIdx];
    const focusX = (vis?.x ?? ap?.wx ?? 9.5) * TILE_SIZE;
    const focusZ = (vis?.y ?? ap?.wy ?? 7.5) * TILE_SIZE;
    const heading = vis?.heading ?? ap?.heading ?? 0;

    if (zd.fullOverviewActive) {
      chaseCamYaw = null;
      camTarget.lerp(new THREE.Vector3(WORLD_W * 0.5, 0, WORLD_H * 0.5), 0.14);
      camDesiredPos.set(WORLD_W * 0.5, 222, WORLD_H * 0.5 + 88);
    } else if (mode === 'chase3d') {
      if (chaseCamYaw === null) chaseCamYaw = heading;
      const dYaw = ((heading - chaseCamYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      if (!lastRawBackward) {
        chaseCamYaw += dYaw * Math.min(1, dt * 6.8);
      }
      const onFoot = !ap?.vehicleId || ap.vehicleId === 'foot';
      const dist = onFoot ? 9.8 : 14.2;
      const height = onFoot ? 4.4 : 6.1;
      const ahead = onFoot ? 4.0 : 5.2;
      camTarget.lerp(
        new THREE.Vector3(focusX + Math.cos(chaseCamYaw) * ahead, onFoot ? 1.55 : 1.15, focusZ + Math.sin(chaseCamYaw) * ahead),
        0.18
      );
      camDesiredPos.set(
        focusX - Math.cos(chaseCamYaw) * dist,
        height,
        focusZ - Math.sin(chaseCamYaw) * dist
      );
    } else if (mode === 'top3d') {
      chaseCamYaw = null;
      camTarget.lerp(new THREE.Vector3(focusX, 0, focusZ), 0.15);
      const zoomDist = 66 / Math.max(0.45, Math.min(2.2, zd.camScale || 1));
      camDesiredPos.set(focusX, zoomDist, focusZ + 12);
    } else {
      chaseCamYaw = null;
      // tilt3d — lush isometric Neo-Retro diorama matching the approved city mockup
      camTarget.lerp(new THREE.Vector3(focusX, 0, focusZ), 0.14);
      const scaleInv = 1 / Math.max(0.42, Math.min(2.4, zd.camScale || 1));
      camDesiredPos.set(focusX + 4, 34 * scaleInv + 7, focusZ + 32 * scaleInv + 6);
    }

    camera.position.lerp(camDesiredPos, 0.14);
    camera.lookAt(camTarget);

    atmosphereCtrl?.update?.(tSec, camTarget);

    renderer.render(scene, camera);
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
    camTarget.set(Number(wx) * TILE_SIZE, 0, Number(wy) * TILE_SIZE);
    deps.getWorldSim?.();
    syncStateSnapshot();
  }

  function syncStateSnapshot() {
    const activeIdx = deps.getState?.()?.activePlayerIndex ?? 0;
    const activeActor = playerActors[activeIdx];
    const snapshot = {
      mode,
      webglAvailable,
      glbLoaded: { ...glbLoaded },
      carGlbLoaded: { ford_mustang: Boolean(carBundles.ford_mustang), vw_eos: Boolean(carBundles.vw_eos) },
      heroAnim: activeActor?.heroInst?.getAnimState?.() || null,
      buildingMeshCount: buildingEntries.length,
      houseMeshCount,
      blockHouseCount,
      treeCount,
      propStats,
      fps: Math.round(fpsSmooth),
      setMode,
      cycleMode,
      teleport,
      transformInputVector,
      openShowcase: () => openV3ModelShowcaseModal(),
    };
    window.__PLF_3D_STATE__ = snapshot;
    window._plf3D = snapshot;
  }

  function applyModeVisibility() {
    if (!canvas3D) return;
    if (mode === 'classic2d' || !webglAvailable) {
      canvas3D.style.display = 'none';
      canvas2D.style.opacity = '1';
    } else {
      canvas3D.style.display = 'block';
      canvas2D.style.opacity = '1';
    }
  }

  function updateHudButton() {
    const btn = document.querySelector('#btn-3d-cam');
    if (btn) {
      btn.textContent = CAMERA_MODE_META[mode]?.label || '🧊 3D-Ansicht [B]';
      btn.title = `Kamerawinkel wechseln: ${CAMERA_MODE_META[mode]?.short || mode} [B]`;
    }
  }

  function setMode(nextMode) {
    if (!CAMERA_MODES.includes(nextMode)) return mode;
    if (!webglAvailable && nextMode !== 'classic2d') return 'classic2d';
    mode = nextMode;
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
  }

  function raycastGroundTile(ev) {
    const rect = canvas3D.getBoundingClientRect();
    pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hit = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(groundPlane, hit)) return null;
    const wx = hit.x / TILE_SIZE;
    const wy = hit.z / TILE_SIZE;
    const tx = Math.floor(wx);
    const ty = Math.floor(wy);
    if (tx < 0 || tx >= MAP_DIMENSIONS.width || ty < 0 || ty >= MAP_DIMENSIONS.height) return null;
    return { tx, ty, wx, wy };
  }

  const onResize = () => resize();
  const onPointerMove = (ev) => {
    const zd = zdGetter();
    if (!zd || mode === 'classic2d') return;
    const res = raycastGroundTile(ev);
    if (res) zd.hoveredTile = { x: res.tx, y: res.ty };
  };
  const onClick = (ev) => {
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
        const dist = pl ? Math.hypot((pl.wx ?? pl.x) - cur.userData.tileX, (pl.wy ?? pl.y) - cur.userData.tileY) : 99;
        if (dist <= 3.8) {
          zd.emitEnterBuilding?.(cur.userData.buildingId);
          return;
        }
        zd.emitTileClick?.(cur.userData.tileX, cur.userData.tileY);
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
    if (ev.deltaY < 0) zd.zoomIn?.();
    else zd.zoomOut?.();
  };
  const onKeyDown = (ev) => {
    if (ev.repeat) return;
    const tag = (ev.target?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (document.querySelector('#plf-modal-backdrop')) return;
    if (ev.key === 'b' || ev.key === 'B') {
      ev.preventDefault();
      cycleMode();
    }
  };

  function bindEvents() {
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    canvas3D.addEventListener('pointermove', onPointerMove);
    canvas3D.addEventListener('click', onClick);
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
    window.removeEventListener('keydown', onKeyDown);
    canvas3D?.removeEventListener('pointermove', onPointerMove);
    canvas3D?.removeEventListener('click', onClick);
    canvas3D?.removeEventListener('wheel', onWheel);
    canvas3D?.remove();
    waterCtrl?.dispose?.();
    foliageCtrl?.dispose?.();
    streetPropsCtrl?.dispose?.();
    atmosphereCtrl?.dispose?.();
    renderer?.dispose();
  }

  return { start, destroy, setMode, cycleMode, resize, transformInputVector, getMode: () => mode };
}

/**
 * Interactive 360° Turntable Modal:
 * - Animated cartoon cel-shaded Tobi & Anni (idle / walk / run live toggle!)
 * - Blender 4.0 Hard-Surface Ford Mustang GT & VW Eos Cabrio (with Pop-Art fallback)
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
    <div style="width:min(840px,96vw);background:linear-gradient(180deg,#0f172a,#1e293b);border:4px solid #090d16;box-shadow:8px 8px 0 #090d16;border-radius:16px;overflow:hidden;color:#f8fafc;font-family:'Space Grotesk',sans-serif;">
      <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 18px;background:linear-gradient(90deg,#1e1b4b,#0f172a);border-bottom:3px solid #38bdf8;">
        <div>
          <div style="font-size:20px;font-weight:900;color:#fde047;white-space:nowrap;">🧊 V3.2 · 3D-MODELLE SHOWCASE</div>
          <div id="plf-3d-sub" style="font-size:12.5px;color:#cbd5e1;">Ziehen zum Drehen · Animierte Helden &amp; Pop-Art-Autos</div>
        </div>
        <button type="button" id="plf-3d-close" class="btn btn-amber" style="font-weight:900;">✖ Schließen [ESC]</button>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 16px;background:#090d16;flex-wrap:wrap;">
        <div style="display:flex;gap:8px;flex-wrap:wrap;" id="plf-3d-tabs">
          ${keys
            .map(
              (k) =>
                `<button type="button" data-model-key="${k}" class="btn" style="font-weight:800;border:2px solid ${SHOWCASE_ITEMS[k].accent};">${SHOWCASE_ITEMS[k].label}</button>`
            )
            .join('')}
        </div>
        <div id="plf-3d-anims" style="display:flex;gap:6px;">
          <button type="button" data-anim="idle" class="btn" style="padding:4px 10px;font-size:12px;font-weight:800;">Idle</button>
          <button type="button" data-anim="walk" class="btn" style="padding:4px 10px;font-size:12px;font-weight:800;">Walk</button>
          <button type="button" data-anim="run" class="btn" style="padding:4px 10px;font-size:12px;font-weight:800;">Run</button>
        </div>
      </div>
      <div style="position:relative;height:410px;background:radial-gradient(circle at 50% 44%, #1e3a8a 0%, #090d16 78%);">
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
  renderer.setSize(canvas.clientWidth || 780, canvas.clientHeight || 410, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, (canvas.clientWidth || 780) / (canvas.clientHeight || 410), 0.1, 100);
  camera.position.set(0, 2.8, 8.6);
  camera.lookAt(0, 1.8, 0);

  const gMap = createToonGradientTexture();
  scene.add(new THREE.HemisphereLight(0xfffbeb, 0x1e293b, 1.55));
  const key = new THREE.DirectionalLight(0xffffff, 1.75);
  key.position.set(6, 10, 8);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xec4899, 0.72);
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
  let rotY = 0.42;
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
      camera.position.set(0, 2.7, 8.8);
      camera.lookAt(0, 1.0, 0);
      if (cache[keyName]) {
        currentCarObj = cache[keyName];
        turntable.add(currentCarObj.group);
        statusEl.textContent = `✅ ${item.label} · ${currentCarObj.isBlenderGlb ? 'Blender 4.0 Hard-Surface 3D' : 'Cel-Shaded Pop-Art 3D'}`;
        return;
      }
      statusEl.textContent = `⏳ Lade Blender 3D-Auto ${item.label}…`;
      loadBlenderCarBundle(loader, item.key)
        .then((bundle) => {
          if (closed) return;
          const carObj = instantiateBlenderCar(bundle, { withHeadlights: false });
          carObj.group.scale.setScalar(1.38);
          // Front is +X; rotate -PI/2 so front grille & headlights face viewer on +Z (3/4 front hero angle!)
          carObj.group.rotation.y = -Math.PI / 2;
          cache[keyName] = carObj;
          if (activeKey === keyName) {
            currentCarObj = carObj;
            turntable.add(carObj.group);
            statusEl.textContent = `✅ ${item.label} · Blender 4.0 Hard-Surface 3D`;
          }
        })
        .catch(() => {
          if (closed) return;
          const carObj = createPopArtCar3D(item.key, item.spec, gMap, { withHeadlights: false });
          carObj.group.scale.setScalar(1.42);
          carObj.group.rotation.y = -Math.PI / 2;
          cache[keyName] = carObj;
          if (activeKey === keyName) {
            currentCarObj = carObj;
            turntable.add(carObj.group);
            statusEl.textContent = `✅ ${item.label} · Cel-Shaded Pop-Art 3D`;
          }
        });
      return;
    }

    camera.position.set(0, 2.7, 8.4);
    camera.lookAt(0, 1.95, 0);
    if (cache[keyName]) {
      currentHeroInst = cache[keyName];
      currentHeroInst.setAnimState(activeAnimName, 1.0);
      turntable.add(currentHeroInst.wrapper);
      statusEl.textContent = `✅ ${item.label} · Cel-Shaded + Rig aktiv`;
      syncAnimButtons();
      return;
    }
    statusEl.textContent = `⏳ Lade animiertes Rig für ${item.label}…`;
    loadHeroRigBundle(loader, item.key)
      .then((bundle) => {
        if (closed) return;
        const inst = instantiateHeroInstance(bundle, gMap, 3.9);
        // Hero forward is +X; rotate -PI/2 so hero faces viewer on +Z (3/4 front with rotY=0.42)
        inst.wrapper.rotation.y = -Math.PI / 2;
        cache[keyName] = inst;
        if (activeKey === keyName) {
          currentHeroInst = inst;
          currentHeroInst.setAnimState(activeAnimName, 1.0);
          turntable.add(inst.wrapper);
          statusEl.textContent = `✅ ${item.label} · Cel-Shaded + ${inst.rigged ? 'Idle/Walk/Run Rig' : 'Statisch'}`;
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
    if (!dragging) rotY += 0.007;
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
