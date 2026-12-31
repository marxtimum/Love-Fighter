// Project Love Fighter v3.5.0 — 3D Palworld-Toon Pokémon & Live Companion System
// Replaces all 2D wild Pokémon THREE.Sprite billboards with real articulated Blender 4.0 GLBs
// and renders the active player's lead Pokémon as a faithful live 3D companion on foot.

import * as THREE from 'three';

export const POKEMON_IDS = [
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

const BIOME_RING_COLORS = {
  park: 0x4ade80,
  forest: 0x22c55e,
  water: 0x38bdf8,
  beach: 0xfacc15,
  street: 0xfb923c,
  night: 0xa855f7,
};

const HOVER_SPECIES = new Set(['mew', 'gengar', 'abra']);
const GLIDE_SPECIES = new Set(['dratini', 'lapras']);
const QUADRUPED_SPECIES = new Set(['bisasam', 'fukano', 'evoli', 'vulpix', 'flegmon']);
const HEAVY_SPECIES = new Set(['relaxo']);
const PART_NAMES = [
  'Body',
  'Head',
  'Arm_L',
  'Arm_R',
  'Leg_L',
  'Leg_R',
  'Tail',
  'Ear_L',
  'Ear_R',
  'Flame',
  'Bulb',
  'Shell',
  'HairTuft',
  'SkullMask',
  'Bone',
  'Spikes',
  'Neck',
];

// Scale boost so charming 0.85–1.2m creatures read clearly in the sunlit overworld (cars are ~4.5m, heroes ~1.8m)
const DEFAULT_WILD_SCALE = 1.18;
const DEFAULT_COMPANION_SCALE = 1.0;

function extractPokemonId(entry) {
  if (!entry) return null;
  if (typeof entry === 'string') return POKEMON_IDS.includes(entry) ? entry : null;
  const candidate = entry.pokeId || entry.id || entry.speciesId || null;
  return typeof candidate === 'string' && POKEMON_IDS.includes(candidate) ? candidate : null;
}

function getLeadPokemonId(activePlayer) {
  if (!activePlayer || typeof activePlayer !== 'object') return null;
  // Support repo's authoritative array field `activePokemon`, plus defensive fallbacks
  const candidates = [
    Array.isArray(activePlayer.activePokemon) ? activePlayer.activePokemon[0] : activePlayer.activePokemon,
    Array.isArray(activePlayer.pokemonTeam) ? activePlayer.pokemonTeam[0] : null,
    activePlayer.activePokemonId,
    Array.isArray(activePlayer.pokemonBox) ? activePlayer.pokemonBox[0] : null,
  ];
  for (const c of candidates) {
    const id = extractPokemonId(c);
    if (id) return id;
  }
  return null;
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + diff * Math.max(0, Math.min(1, t));
}

function upgradePlushMaterial(mat) {
  if (!mat || !mat.isMeshStandardMaterial) return mat;
  if (mat.userData.__plfUpgraded) return mat;

  const nm = (mat.name || '').toLowerCase();
  const isEye = nm.includes('eye') || nm.includes('catchlight');
  const isMetallic = (mat.metalness ?? 0) > 0.35;
  const isEmissive = (mat.emissiveIntensity ?? 0) > 0.35;

  if (mat.map) {
    mat.map.colorSpace = THREE.SRGBColorSpace;
    mat.color = new THREE.Color(0xb8c0cc);
    mat.emissive = new THREE.Color(0xfff9ee);
    mat.emissiveMap = mat.map;
    mat.emissiveIntensity = 0.48;
    mat.roughness = 0.82;
    mat.metalness = 0.02;
    mat.userData.__plfUpgraded = true;
    return mat;
  }

  if (!isEye && !isMetallic && !isEmissive) {
    // Soft Palworld-toon matte plush roughness
    mat.roughness = Math.max(0.58, Math.min(0.76, Number.isFinite(mat.roughness) ? mat.roughness : 0.68));
    if (mat.color) {
      // Gentle brightness lift so creatures never read muddy in sunlit shadow pockets
      const hsl = { h: 0, s: 0, l: 0 };
      mat.color.getHSL(hsl);
      mat.color.setHSL(hsl.h, Math.min(0.95, hsl.s * 1.06), Math.min(0.92, hsl.l * 1.04));
    }
    // Soft warm Fresnel rim-light matching the golden daylight sky
    const prevKey = typeof mat.customProgramCacheKey === 'function' ? mat.customProgramCacheKey() : '';
    mat.customProgramCacheKey = () => `${prevKey}|plf-poke-fresnel-v1`;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uRimColor = { value: new THREE.Color(0xfff4d6) };
      shader.uniforms.uRimStrength = { value: 0.24 };
      shader.fragmentShader =
        `uniform vec3 uRimColor;\nuniform float uRimStrength;\n` + shader.fragmentShader;
      if (shader.fragmentShader.includes('#include <emissivemap_fragment>')) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          {
            vec3 rimViewDir = normalize(vViewPosition);
            float rimDot = 1.0 - max(dot(rimViewDir, normalize(normal)), 0.0);
            float rimAmt = pow(clamp(rimDot, 0.0, 1.0), 2.75) * uRimStrength;
            totalEmissiveRadiance += uRimColor * rimAmt;
          }`
        );
      }
    };
    mat.needsUpdate = true;
  } else if (nm.includes('catchlight')) {
    mat.roughness = 0.04;
    mat.emissiveIntensity = Math.max(0.45, mat.emissiveIntensity || 0);
  } else if (nm.includes('eye')) {
    mat.roughness = Math.min(0.14, mat.roughness ?? 0.1);
  }

  mat.userData.__plfUpgraded = true;
  return mat;
}

function createSoftShadowTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0.0, 'rgba(15, 23, 42, 0.46)');
  g.addColorStop(0.55, 'rgba(15, 23, 42, 0.22)');
  g.addColorStop(1.0, 'rgba(15, 23, 42, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function captureArticulation(root) {
  const parts = {};
  root.traverse((obj) => {
    if (!obj.name) return;
    if (PART_NAMES.includes(obj.name) && !parts[obj.name]) {
      parts[obj.name] = {
        node: obj,
        baseRotX: obj.rotation.x,
        baseRotY: obj.rotation.y,
        baseRotZ: obj.rotation.z,
        basePosX: obj.position.x,
        basePosY: obj.position.y,
        basePosZ: obj.position.z,
        baseScaleX: obj.scale.x,
        baseScaleY: obj.scale.y,
        baseScaleZ: obj.scale.z,
      };
    }
  });
  return parts;
}

function animatePokemonParts(parts, pokeId, tSec, moveAmt, phaseSeed = 0) {
  if (!parts) return;
  const clampedMove = Math.max(0, Math.min(1.25, moveAmt));
  const isHover = HOVER_SPECIES.has(pokeId);
  const isGlide = GLIDE_SPECIES.has(pokeId);
  const isQuad = QUADRUPED_SPECIES.has(pokeId);
  const isHeavy = HEAVY_SPECIES.has(pokeId);

  const strideFreq = isHeavy ? 4.4 : isGlide ? 3.8 : 7.6;
  const cycle = tSec * strideFreq + phaseSeed;
  const idle = tSec * 2.4 + phaseSeed * 0.7;

  // Body breathing / hop / hover
  const body = parts.Body;
  if (body) {
    if (isHover) {
      const hoverY = 0.22 + Math.sin(tSec * 2.8 + phaseSeed) * 0.11;
      body.node.position.y = body.basePosY + hoverY;
      body.node.rotation.x = body.baseRotX + 0.12 * clampedMove + Math.sin(idle) * 0.04;
      body.node.rotation.z = body.baseRotZ + Math.sin(idle * 0.7) * 0.05;
    } else if (isGlide) {
      const glideY = Math.sin(tSec * 3.1 + phaseSeed) * 0.05;
      body.node.position.y = body.basePosY + glideY;
      body.node.rotation.y = body.baseRotY + Math.sin(cycle) * (0.09 + 0.12 * clampedMove);
      body.node.rotation.z = body.baseRotZ + Math.cos(cycle) * 0.04 * clampedMove;
    } else {
      const hopAmp = isHeavy ? 0.045 : 0.11;
      const hop = Math.abs(Math.sin(cycle)) * hopAmp * clampedMove;
      const waddle = Math.sin(cycle) * (isHeavy ? 0.08 : 0.065) * clampedMove;
      body.node.position.y = body.basePosY + hop;
      body.node.rotation.z = body.baseRotZ + waddle;
      body.node.rotation.x = body.baseRotX + 0.06 * clampedMove + Math.sin(idle) * 0.025;
      // Gentle breathing squash & stretch
      const breathe = 1.0 + Math.sin(idle) * 0.024;
      body.node.scale.set(body.baseScaleX, body.baseScaleY * breathe, body.baseScaleZ);
    }
  }

  // Head cheerful bob & look sway
  const head = parts.Head;
  if (head) {
    head.node.rotation.x = head.baseRotX + Math.sin(idle * 1.1) * 0.05 + Math.sin(cycle * 2) * 0.03 * clampedMove;
    head.node.rotation.y = head.baseRotY + Math.sin(idle * 0.55) * 0.09;
    head.node.rotation.z = head.baseRotZ + Math.cos(idle * 0.8) * 0.04;
  }

  // Articulated limb swing (opposite phases, quadrupeds use diagonal gait)
  const legAmp = (isQuad ? 0.42 : 0.48) * clampedMove;
  const armAmp = (isQuad ? 0.42 : 0.36) * clampedMove;
  const swing = Math.sin(cycle);

  if (parts.Leg_L) {
    parts.Leg_L.node.rotation.x = parts.Leg_L.baseRotX + swing * legAmp;
  }
  if (parts.Leg_R) {
    parts.Leg_R.node.rotation.x = parts.Leg_R.baseRotX - swing * legAmp;
  }
  if (parts.Arm_L) {
    const dir = isQuad ? -swing : -swing;
    const extra = pokeId === 'enton' ? Math.sin(idle * 2.0) * 0.06 : 0;
    parts.Arm_L.node.rotation.x = parts.Arm_L.baseRotX + dir * armAmp + extra;
  }
  if (parts.Arm_R) {
    const dir = isQuad ? swing : swing;
    const extra = pokeId === 'tragosso' ? Math.sin(idle * 1.5) * 0.09 : 0;
    parts.Arm_R.node.rotation.x = parts.Arm_R.baseRotX + dir * armAmp + extra;
  }

  // Ears bounce playfully
  if (parts.Ear_L) {
    const bounce = Math.sin(cycle * 2.0) * 0.11 * clampedMove + Math.sin(idle * 1.3) * 0.04;
    parts.Ear_L.node.rotation.z = parts.Ear_L.baseRotZ + bounce;
  }
  if (parts.Ear_R) {
    const bounce = Math.sin(cycle * 2.0 + 0.4) * 0.11 * clampedMove + Math.sin(idle * 1.3 + 0.3) * 0.04;
    parts.Ear_R.node.rotation.z = parts.Ear_R.baseRotZ - bounce;
  }

  // Tail joyful wag
  if (parts.Tail) {
    const wagAmp = 0.22 + 0.26 * clampedMove;
    const wagSpeed = isHover ? 3.2 : 5.4;
    parts.Tail.node.rotation.y = parts.Tail.baseRotY + Math.sin(tSec * wagSpeed + phaseSeed) * wagAmp;
    parts.Tail.node.rotation.x = parts.Tail.baseRotX + Math.cos(tSec * wagSpeed * 0.5 + phaseSeed) * 0.06;
  }

  // Glumanda live flickering flame
  if (parts.Flame) {
    const flick = 0.92 + Math.sin(tSec * 15.0 + phaseSeed) * 0.14 + Math.cos(tSec * 23.0) * 0.07;
    parts.Flame.node.scale.set(
      parts.Flame.baseScaleX * (0.94 + (flick - 0.92) * 0.5),
      parts.Flame.baseScaleY * flick,
      parts.Flame.baseScaleZ * (0.94 + (flick - 0.92) * 0.5)
    );
  }

  // Bisasam bulb soft pulse
  if (parts.Bulb) {
    const pulse = 1.0 + Math.sin(idle) * 0.03;
    parts.Bulb.node.scale.set(
      parts.Bulb.baseScaleX * pulse,
      parts.Bulb.baseScaleY * (1.0 + Math.sin(idle + 0.8) * 0.025),
      parts.Bulb.baseScaleZ * pulse
    );
  }

  // Lapras graceful neck sway
  if (parts.Neck) {
    parts.Neck.node.rotation.x = parts.Neck.baseRotX + Math.sin(idle * 0.9) * 0.06;
    parts.Neck.node.rotation.z = parts.Neck.baseRotZ + Math.cos(idle * 0.7) * 0.04;
  }

  // Tragosso bone club wiggle
  if (parts.Bone) {
    parts.Bone.node.rotation.z = parts.Bone.baseRotZ + Math.sin(cycle) * 0.18 * clampedMove;
  }

  // HairTuft soft breeze
  if (parts.HairTuft) {
    parts.HairTuft.node.rotation.z = parts.HairTuft.baseRotZ + Math.sin(idle * 1.4) * 0.05;
  }
}

export function createPokemon3DSystem(scene, gltfLoader, options = {}) {
  const tileSize = Number(options.tileSize) || 10;
  const baseUrl = (options.baseUrl || './assets/models/pokemon').replace(/\/+$/, '');
  const maxWild = Math.max(1, Number(options.maxWild) || 20);
  const wildScale = Number(options.wildScale) || DEFAULT_WILD_SCALE;
  const companionScale = Number(options.companionScale) || DEFAULT_COMPANION_SCALE;

  const rootGroup = new THREE.Group();
  rootGroup.name = 'Pokemon3DSystem';
  const wildGroup = new THREE.Group();
  wildGroup.name = 'WildPokemon3DGroup';
  rootGroup.add(wildGroup);
  scene.add(rootGroup);

  const shadowTex = createSoftShadowTexture();
  const sharedShadowGeo = new THREE.PlaneGeometry(1.75, 1.75);
  sharedShadowGeo.rotateX(-Math.PI / 2);
  const sharedRingGeo = new THREE.RingGeometry(0.76, 0.94, 28);
  sharedRingGeo.rotateX(-Math.PI / 2);
  const sharedCompRingGeo = new THREE.RingGeometry(0.58, 0.70, 28);
  sharedCompRingGeo.rotateX(-Math.PI / 2);

  // Cache of loaded templates: pokeId -> THREE.Group
  const templates = new Map();
  const loadingPromises = new Map();

  // Wild spawn visual pool: spawnKey -> { wrapper, modelRoot, parts, pokeId, ringMat, shadow, prevX, prevZ, yaw, patrolSeed, ready }
  const wildEntries = new Map();

  // Live companion state
  const companionGroup = new THREE.Group();
  companionGroup.name = 'CompanionPokemon3D';
  companionGroup.visible = false;
  const companionShadowMat = new THREE.MeshBasicMaterial({
    ...(shadowTex ? { map: shadowTex } : {}),
    color: shadowTex ? 0xffffff : 0x0f172a,
    transparent: true,
    opacity: shadowTex ? 0.85 : 0.28,
    depthWrite: false,
  });
  const companionShadow = new THREE.Mesh(sharedShadowGeo, companionShadowMat);
  companionShadow.position.y = 0.04;
  companionShadow.scale.setScalar(0.88);
  const companionRingMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.52,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const companionRing = new THREE.Mesh(sharedCompRingGeo, companionRingMat);
  companionRing.position.y = 0.055;
  companionGroup.add(companionShadow, companionRing);
  rootGroup.add(companionGroup);

  let companionModel = null;
  let companionParts = null;
  let companionPokeId = null;
  let companionPosX = 0;
  let companionPosZ = 0;
  let companionYaw = 0;
  let companionInitialized = false;
  let companionSpeedSmoothed = 0;
  let wildActiveCount = 0;
  let companionActive = false;
  let disposed = false;
  let preloadPromise = null;

  function loadPokemon(pokeId) {
    if (disposed || !POKEMON_IDS.includes(pokeId)) return Promise.resolve(null);
    if (templates.has(pokeId)) return Promise.resolve(templates.get(pokeId));
    if (loadingPromises.has(pokeId)) return loadingPromises.get(pokeId);

    const url = `${baseUrl}/${pokeId}.glb`;
    const p = new Promise((resolve) => {
      if (!gltfLoader || typeof gltfLoader.load !== 'function') {
        resolve(null);
        return;
      }
      gltfLoader.load(
        url,
        (gltf) => {
          if (disposed) {
            resolve(null);
            return;
          }
          const model = gltf?.scene;
          if (!model) {
            resolve(null);
            return;
          }
          model.traverse((node) => {
            if (node.isMesh) {
              node.castShadow = true;
              node.receiveShadow = true;
              if (Array.isArray(node.material)) {
                node.material = node.material.map(upgradePlushMaterial);
              } else {
                node.material = upgradePlushMaterial(node.material);
              }
            }
          });
          let finalRoot = model;
          const existingParts = captureArticulation(model);
          if (Object.keys(existingParts).length === 0) {
            // Single-mesh Tripo3D Pokemon (+X forward, centered at origin): align +X -> +Z, ground at y=0, normalize height, wrap in Body node
            model.rotation.set(0, -Math.PI * 0.5, 0);
            model.updateMatrixWorld(true);
            const box = new THREE.Box3().setFromObject(model);
            const sz = new THREE.Vector3();
            const ctr = new THREE.Vector3();
            box.getSize(sz);
            box.getCenter(ctr);
            const targetH = pokeId === 'brian_griffin' ? 1.02 : 0.96;
            const sc = targetH / Math.max(0.05, sz.y);
            model.scale.setScalar(sc);
            model.position.set(-ctr.x * sc, -box.min.y * sc, -ctr.z * sc);

            const bodyNode = new THREE.Group();
            bodyNode.name = 'Body';
            bodyNode.add(model);
            const rootWrap = new THREE.Group();
            rootWrap.add(bodyNode);
            finalRoot = rootWrap;
          }
          finalRoot.name = `PokemonGLB_${pokeId}`;
          templates.set(pokeId, finalRoot);
          resolve(finalRoot);
        },
        undefined,
        () => {
          // Graceful miss (leaves slot unloaded without crashing scene)
          resolve(null);
        }
      );
    }).finally(() => {
      loadingPromises.delete(pokeId);
    });

    loadingPromises.set(pokeId, p);
    return p;
  }

  function preloadAll() {
    if (preloadPromise) return preloadPromise;
    // Progressive batch loader (6 concurrent GLB fetches loads all 21 Pokémon rapidly)
    const queue = [...POKEMON_IDS];
    const concurrency = 6;
    const workers = [];
    for (let w = 0; w < concurrency; w++) {
      workers.push(
        (async () => {
          while (!disposed && queue.length > 0) {
            const nextId = queue.shift();
            await loadPokemon(nextId);
          }
        })()
      );
    }
    preloadPromise = Promise.all(workers).then(() => getStats());
    return preloadPromise;
  }

  function attachClone(entry, pokeId, scaleMult) {
    const tpl = templates.get(pokeId);
    if (!tpl) {
      loadPokemon(pokeId);
      return false;
    }
    if (entry.modelRoot) {
      entry.wrapper.remove(entry.modelRoot);
    }
    const clone = tpl.clone(true);
    clone.scale.setScalar(scaleMult);
    entry.wrapper.add(clone);
    entry.modelRoot = clone;
    entry.parts = captureArticulation(clone);
    entry.modelPokeId = pokeId;
    return true;
  }

  function createWildEntry(key, seedIndex) {
    const wrapper = new THREE.Group();
    wrapper.name = `WildPoke_${key}`;
    const shadowMat = new THREE.MeshBasicMaterial({
      ...(shadowTex ? { map: shadowTex } : {}),
      color: shadowTex ? 0xffffff : 0x0f172a,
      transparent: true,
      opacity: shadowTex ? 0.85 : 0.28,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(sharedShadowGeo, shadowMat);
    shadow.position.y = 0.04;

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(sharedRingGeo, ringMat);
    ring.position.y = 0.06;

    wrapper.add(shadow, ring);
    wildGroup.add(wrapper);

    return {
      key,
      wrapper,
      shadow,
      shadowMat,
      ring,
      ringMat,
      modelRoot: null,
      parts: null,
      modelPokeId: null,
      prevX: null,
      prevZ: null,
      yaw: 0,
      patrolSeed: seedIndex * 1.97 + 0.5,
      seenFrame: -1,
    };
  }

  function sampleElevation(getElevationFn, wx, wz) {
    if (typeof getElevationFn !== 'function') return 0;
    try {
      const y = getElevationFn(wx, wz);
      return Number.isFinite(y) ? y : 0;
    } catch {
      return 0;
    }
  }

  let frameCounter = 0;

  function updateWildSpawns(dt, tSec, state, getElevationFn) {
    const spawns = Array.isArray(state?.wildPokemonSpawns) ? state.wildPokemonSpawns : [];
    const count = Math.min(spawns.length, maxWild);
    let activeNow = 0;

    for (let i = 0; i < count; i++) {
      const sp = spawns[i];
      if (!sp || !sp.pokeId || !Number.isFinite(sp.wx) || !Number.isFinite(sp.wy)) continue;

      const key = sp.id != null ? String(sp.id) : `slot_${i}`;
      let entry = wildEntries.get(key);
      if (!entry) {
        entry = createWildEntry(key, i);
        wildEntries.set(key, entry);
      }
      entry.seenFrame = frameCounter;
      entry.wrapper.visible = true;
      activeNow++;

      // Ensure real 3D GLB model is mounted (zero 2D sprites ever!)
      if (entry.modelPokeId !== sp.pokeId) {
        attachClone(entry, sp.pokeId, wildScale);
        entry.ringMat.color.setHex(BIOME_RING_COLORS[sp.biome] || 0x4ade80);
      }

      // Organic local patrol loop around habitat tile center (stays cleanly off-road near authoritative spawn)
      const pPhase = tSec * 0.72 + entry.patrolSeed;
      const offX = Math.cos(pPhase) * 1.15;
      const offZ = Math.sin(pPhase * 1.8) * 0.78;
      const worldX = sp.wx * tileSize + offX;
      const worldZ = sp.wy * tileSize + offZ;
      const groundY = sampleElevation(getElevationFn, worldX, worldZ);

      let moveAmt = 0.72;
      if (entry.prevX !== null && entry.prevZ !== null) {
        const vx = worldX - entry.prevX;
        const vz = worldZ - entry.prevZ;
        const dist = Math.hypot(vx, vz);
        if (dist > 0.0025) {
          // Blender -Y forward -> exported Three.js +Z forward => atan2(vx, vz)
          const targetYaw = Math.atan2(vx, vz);
          entry.yaw = lerpAngle(entry.yaw, targetYaw, Math.min(1, dt * 7.5));
          moveAmt = Math.min(1.15, (dist / Math.max(dt, 0.008)) * 0.35 + 0.45);
        } else if (Number.isFinite(sp.heading)) {
          const fallbackYaw = Math.PI * 0.5 - sp.heading;
          entry.yaw = lerpAngle(entry.yaw, fallbackYaw, Math.min(1, dt * 3.0));
          moveAmt = 0.15;
        }
      } else if (Number.isFinite(sp.heading)) {
        entry.yaw = Math.PI * 0.5 - sp.heading;
      }

      entry.prevX = worldX;
      entry.prevZ = worldZ;

      entry.wrapper.position.set(worldX, groundY, worldZ);
      if (entry.modelRoot) {
        entry.modelRoot.rotation.y = entry.yaw;
      }

      // Soft pulsing biome ring + shadow scale tuned for hop/hover
      const ringPulse = 0.96 + Math.sin(tSec * 2.5 + entry.patrolSeed) * 0.05;
      entry.ring.scale.setScalar(ringPulse);
      const isHover = HOVER_SPECIES.has(sp.pokeId);
      entry.shadow.scale.setScalar(
        isHover ? 0.78 + Math.sin(tSec * 2.8 + entry.patrolSeed) * 0.06 : 0.92
      );

      animatePokemonParts(entry.parts, sp.pokeId, tSec, moveAmt, entry.patrolSeed);
    }

    // Hide stale entries that were caught or despawned
    for (const entry of wildEntries.values()) {
      if (entry.seenFrame !== frameCounter) {
        entry.wrapper.visible = false;
      }
    }
    wildActiveCount = activeNow;
  }

  function updateCompanion(dt, tSec, activePlayer, activePlayerVis, getElevationFn) {
    const onFoot = !activePlayer?.vehicleId || activePlayer.vehicleId === 'foot';
    const leadId = getLeadPokemonId(activePlayer);

    if (!onFoot || !leadId) {
      companionGroup.visible = false;
      companionActive = false;
      companionInitialized = false;
      return;
    }

    // Mount / swap companion GLB
    if (companionPokeId !== leadId) {
      const tpl = templates.get(leadId);
      if (!tpl) {
        loadPokemon(leadId);
        companionGroup.visible = false;
        companionActive = false;
        return;
      }
      if (companionModel) {
        companionGroup.remove(companionModel);
      }
      companionModel = tpl.clone(true);
      companionModel.scale.setScalar(companionScale);
      companionGroup.add(companionModel);
      companionParts = captureArticulation(companionModel);
      companionPokeId = leadId;
    }

    const px = (activePlayerVis?.x ?? activePlayer?.wx ?? 9.5) * tileSize;
    const pz = (activePlayerVis?.y ?? activePlayer?.wy ?? 7.5) * tileSize;
    const pHeading = activePlayerVis?.heading ?? activePlayer?.heading ?? 0;

    // Follow slot ~1.65 m behind-right of Tobi/Anni
    const fwdX = Math.cos(pHeading);
    const fwdZ = Math.sin(pHeading);
    const rightX = -fwdZ;
    const rightZ = fwdX;
    const targetX = px - fwdX * 1.48 + rightX * 0.85;
    const targetZ = pz - fwdZ * 1.48 + rightZ * 0.85;

    if (!companionInitialized || Math.hypot(targetX - companionPosX, targetZ - companionPosZ) > 22) {
      companionPosX = targetX;
      companionPosZ = targetZ;
      companionYaw = Math.PI * 0.5 - pHeading;
      companionInitialized = true;
    }

    const followAlpha = 1 - Math.exp(-5.8 * Math.max(dt, 0.001));
    const dx = targetX - companionPosX;
    const dz = targetZ - companionPosZ;
    const dist = Math.hypot(dx, dz);

    companionPosX += dx * followAlpha;
    companionPosZ += dz * followAlpha;

    const rawSpeed = dist > 0.04 ? Math.min(1.2, dist * 0.85) : 0;
    companionSpeedSmoothed += (rawSpeed - companionSpeedSmoothed) * Math.min(1, dt * 8.0);

    // Face velocity while trotting; face player's heading happily when stopped
    if (dist > 0.22) {
      const moveYaw = Math.atan2(dx, dz);
      companionYaw = lerpAngle(companionYaw, moveYaw, Math.min(1, dt * 8.5));
    } else {
      const idleYaw = Math.PI * 0.5 - pHeading;
      companionYaw = lerpAngle(companionYaw, idleYaw, Math.min(1, dt * 4.5));
    }

    const groundY = sampleElevation(getElevationFn, companionPosX, companionPosZ);
    companionGroup.position.set(companionPosX, groundY, companionPosZ);
    if (companionModel) {
      companionModel.rotation.y = companionYaw;
    }
    companionRing.scale.setScalar(0.95 + Math.sin(tSec * 3.0) * 0.05);
    animatePokemonParts(companionParts, leadId, tSec, companionSpeedSmoothed, 3.14);

    companionGroup.visible = true;
    companionActive = true;
  }

  function update(dt, tSec, state, activePlayer, activePlayerVis, getElevationFn) {
    if (disposed) return;
    frameCounter++;
    const safeDt = Math.min(0.05, Math.max(0.001, Number(dt) || 0.016));
    const safeT = Number.isFinite(tSec) ? tSec : 0;

    updateWildSpawns(safeDt, safeT, state, getElevationFn);
    updateCompanion(safeDt, safeT, activePlayer, activePlayerVis, getElevationFn);
  }

  function getStats() {
    const loadedIds = Array.from(templates.keys()).sort();
    return {
      totalPokemonGlbs: POKEMON_IDS.length,
      loadedCount: loadedIds.length,
      loadedIds,
      wildActiveCount,
      companionActive,
      companionId: companionActive ? companionPokeId : null,
      spriteBillboardsCount: 0,
    };
  }

  function dispose() {
    disposed = true;
    for (const entry of wildEntries.values()) {
      entry.shadowMat?.dispose();
      entry.ringMat?.dispose();
      wildGroup.remove(entry.wrapper);
    }
    wildEntries.clear();
    companionShadowMat?.dispose();
    companionRingMat?.dispose();
    sharedShadowGeo.dispose();
    sharedRingGeo.dispose();
    sharedCompRingGeo.dispose();
    shadowTex?.dispose();
    scene.remove(rootGroup);
    templates.clear();
    loadingPromises.clear();
  }

  return {
    preloadAll,
    update,
    getStats,
    dispose,
  };
}
