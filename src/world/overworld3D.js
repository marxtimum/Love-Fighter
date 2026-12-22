// Project Love Fighter v3.0.0 — Phase 1: Three.js Neo-Retro Pop-Art 3D Overworld Engine
// Syncs live with the 38x24 game simulation (Ld / cd / $), renders real Tripo3D .glb pilot models
// (Tobi, Anni, Ford Mustang, VW Eos) with 3D spinning wheels, drift marks/smoke & headlights,
// and offers 4 instant switchable camera modes: tilt3d | chase3d | top3d | classic2d.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FROZEN_MAP_GRID, MAP_DIMENSIONS } from './mapDataV2.js';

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

const PILOT_MODEL_CONFIGS = {
  tobi: {
    url: './assets/models/tobi.glb',
    label: 'Tobi (3D)',
    subtitle: 'Tanktop, Tattoo am rechten Handrücken, Cargo & Sneaker',
    accent: '#f59e0b',
    targetHeight: 4.8,
    rotateY: Math.PI,
  },
  anni: {
    url: './assets/models/anni.glb',
    label: 'Anni (3D)',
    subtitle: 'Neuer Standard-Look: Sport-BH & Cargo-Jeansrock (1,75 m / 58 kg)',
    accent: '#ec4899',
    targetHeight: 4.65,
    rotateY: Math.PI,
  },
  ford_mustang: {
    url: './assets/models/ford_mustang.glb',
    label: 'Ford Mustang GT (3D)',
    subtitle: 'Tobis Muscle-Car mit 3D-Felgen, Scheinwerfern & Drift-Effekten',
    accent: '#38bdf8',
    targetLength: 8.6,
    rotateY: 0,
  },
  vw_eos: {
    url: './assets/models/vw_eos.glb',
    label: 'VW Eos Cabrio (3D)',
    subtitle: 'Annis Coupé-Cabrio in Stahlgrau-Metallic',
    accent: '#a78bfa',
    targetLength: 8.2,
    rotateY: 0,
  },
};

function createToonGradientTexture() {
  const data = new Uint8Array([
    82, 82, 92, 255,
    145, 145, 158, 255,
    212, 212, 220, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function addInkEdges(mesh, thresholdAngle = 28) {
  try {
    const edges = new THREE.EdgesGeometry(mesh.geometry, thresholdAngle);
    const lineMat = new THREE.LineBasicMaterial({ color: INK_HEX, transparent: true, opacity: 0.72 });
    const lines = new THREE.LineSegments(edges, lineMat);
    mesh.add(lines);
  } catch {
    // Ignore edge generation failures on non-standard buffer geometries
  }
}

function makeToonMat(colorHex, gradientMap, opts = {}) {
  return new THREE.MeshToonMaterial({
    color: colorHex,
    gradientMap,
    ...opts,
  });
}

function createTextSprite(text, borderColor = '#fbbf24', bgColor = 'rgba(9,13,22,0.88)', textColor = '#f8fafc') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 56;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Pill background with hard comic drop shadow
  ctx.fillStyle = '#090d16';
  roundRect(ctx, 10, 10, 240, 40, 12);
  ctx.fill();

  ctx.fillStyle = bgColor;
  roundRect(ctx, 6, 6, 240, 40, 12);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = borderColor;
  ctx.stroke();

  ctx.font = '800 21px "Space Grotesk", "Arial", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textColor;
  const clipped = text.length > 20 ? text.slice(0, 19) + '…' : text;
  ctx.fillText(clipped, 126, 27);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(15.5, 3.4, 1);
  sprite.renderOrder = 25;
  return sprite;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function buildProceduralCarMesh(bodyColorHex, accentColorHex, gradientMap, withLights = true) {
  const group = new THREE.Group();
  const bodyMat = makeToonMat(bodyColorHex, gradientMap);
  const cabinMat = makeToonMat(0x1e293b, gradientMap);
  const glassMat = new THREE.MeshToonMaterial({ color: 0x38bdf8, gradientMap, transparent: true, opacity: 0.78 });
  const accentMat = makeToonMat(accentColorHex, gradientMap);

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(7.4, 1.5, 3.6), bodyMat);
  chassis.position.y = 1.25;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  addInkEdges(chassis);
  group.add(chassis);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(7.45, 0.22, 0.75), accentMat);
  stripe.position.y = 2.02;
  group.add(stripe);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.2, 3.1), cabinMat);
  cabin.position.set(-0.4, 2.45, 0);
  cabin.castShadow = true;
  addInkEdges(cabin);
  group.add(cabin);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.85, 2.95), glassMat);
  windshield.position.set(-0.4, 2.38, 0);
  group.add(windshield);

  const wheels = [];
  const wheelGeo = new THREE.CylinderGeometry(0.75, 0.75, 0.56, 12);
  wheelGeo.rotateX(Math.PI / 2);
  const tireMat = makeToonMat(0x0f172a, gradientMap);
  const rimGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.6, 8);
  rimGeo.rotateX(Math.PI / 2);
  const rimMat = makeToonMat(0xe2e8f0, gradientMap);

  const wheelCoords = [
    { x: 2.3, z: 1.85, front: true },
    { x: 2.3, z: -1.85, front: true },
    { x: -2.2, z: 1.85, front: false },
    { x: -2.2, z: -1.85, front: false },
  ];
  for (const wc of wheelCoords) {
    const pivot = new THREE.Group();
    pivot.position.set(wc.x, 0.76, wc.z);
    const spin = new THREE.Group();
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    spin.add(tire, rim);
    pivot.add(spin);
    group.add(pivot);
    wheels.push({ pivot, spin, front: wc.front });
  }

  let headlightGroup = null;
  if (withLights) {
    headlightGroup = attachHeadlightsAndTaillights(group, 3.72, 1.25);
  }
  return { group, wheels, headlightGroup, isGlb: false };
}

function attachHeadlightsAndTaillights(parent, halfLength, yPos = 1.2) {
  const hlGroup = new THREE.Group();
  const lensMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const coneGeo = new THREE.ConeGeometry(2.6, 12.0, 14, 1, true);
  coneGeo.rotateZ(Math.PI / 2);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  for (const zOff of [-1.1, 1.1]) {
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 0.65), lensMat);
    lens.position.set(halfLength, yPos, zOff);
    hlGroup.add(lens);

    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(halfLength + 6.0, yPos * 0.65, zOff);
    hlGroup.add(cone);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.62), tailMat);
    tail.position.set(-halfLength, yPos, zOff);
    hlGroup.add(tail);
  }
  parent.add(hlGroup);
  return hlGroup;
}

function buildProceduralCharacterMesh(colorHex, capHex, tallSlim = false, gradientMap) {
  const g = new THREE.Group();
  const skinMat = makeToonMat(0xf4c7a5, gradientMap);
  const topMat = makeToonMat(colorHex, gradientMap);
  const bottomMat = makeToonMat(tallSlim ? 0x3b6ea5 : 0x334155, gradientMap);
  const hairMat = makeToonMat(tallSlim ? 0x6b4423 : 0x3f2d20, gradientMap);
  const capMat = makeToonMat(capHex, gradientMap);

  const legH = tallSlim ? 1.95 : 1.7;
  const legW = tallSlim ? 0.36 : 0.48;
  const torsoH = tallSlim ? 1.35 : 1.55;
  const torsoW = tallSlim ? 0.92 : 1.25;

  for (const z of [-0.28, 0.28]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(legW, legH, legW), tallSlim ? skinMat : bottomMat);
    leg.position.set(0, legH * 0.5, z);
    addInkEdges(leg);
    g.add(leg);
  }

  if (tallSlim) {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.68, 0.72, 10), bottomMat);
    skirt.position.y = legH + 0.08;
    addInkEdges(skirt);
    g.add(skirt);
  }

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, torsoH, torsoW), topMat);
  torso.position.y = legH + torsoH * 0.5 + (tallSlim ? 0.2 : 0);
  addInkEdges(torso);
  g.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.56, 12, 10), skinMat);
  head.position.y = legH + torsoH + 0.66 + (tallSlim ? 0.15 : 0);
  g.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.59, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hair.position.copy(head.position);
  g.add(hair);

  if (tallSlim) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.62, 0.24, 12), capMat);
    cap.position.set(0, head.position.y + 0.36, 0);
    g.add(cap);
  }
  return g;
}

function normalizeAndOrientGlb(gltfScene, spec) {
  const wrapper = new THREE.Group();
  const root = gltfScene.clone(true);
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      // Preserve Tripo3D PBR base color texture cleanly with slightly crisp saturation
      if (obj.material && obj.material.map) {
        obj.material.map.colorSpace = THREE.SRGBColorSpace;
        obj.material.roughness = 0.65;
        obj.material.metalness = 0.15;
        obj.material.needsUpdate = true;
      }
    }
  });

  // Measure initial bounds
  const box0 = new THREE.Box3().setFromObject(root);
  const size0 = new THREE.Vector3();
  const center0 = new THREE.Vector3();
  box0.getSize(size0);
  box0.getCenter(center0);

  // Align car longest horizontal axis along +X (game heading=0 faces +X)
  if (spec.targetLength) {
    if (size0.z > size0.x * 1.15) {
      root.rotation.y = Math.PI / 2;
    }
  }
  if (spec.rotateY) {
    root.rotation.y += spec.rotateY;
  }

  root.updateMatrixWorld(true);
  const box1 = new THREE.Box3().setFromObject(root);
  const size1 = new THREE.Vector3();
  const center1 = new THREE.Vector3();
  box1.getSize(size1);
  box1.getCenter(center1);

  const scale = spec.targetHeight
    ? spec.targetHeight / Math.max(0.01, size1.y)
    : spec.targetLength / Math.max(0.01, Math.max(size1.x, size1.z));
  root.scale.setScalar(scale);

  // Center X/Z and rest feet/tires cleanly at y = 0
  root.position.set(-center1.x * scale, -box1.min.y * scale, -center1.z * scale);
  wrapper.add(root);

  return { wrapper, box: new THREE.Box3().setFromObject(wrapper) };
}

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const REGION_ROOF_COLORS = {
  munich: [0xd946ef, 0xf97316, 0xef4444, 0x3b82f6, 0x10b981, 0xfacc15],
  heidelberg: [0xb91c1c, 0xc2410c, 0x9333ea],
  deggendorf_wald: [0x15803d, 0x92400e, 0x166534],
  algarve: [0x0ea5e9, 0xf59e0b, 0xec4899, 0x14b8a6],
};

export function createOverworld3DController(canvas2D, zdGetter, deps = {}) {
  let mode = 'tilt3d';
  try {
    const saved = window.sessionStorage?.getItem('plf_3d_mode');
    if (saved && CAMERA_MODES.includes(saved)) mode = saved;
  } catch {
    // Ignore storage issues
  }

  let destroyed = false;
  let webglAvailable = true;
  let canvas3D = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let groundTexture = null;
  let gradientMap = null;
  let rafId = null;
  let lastTime = performance.now();
  let fpsSmooth = 60;

  const glbPrototypes = { tobi: null, anni: null, ford_mustang: null, vw_eos: null };
  const glbLoaded = { tobi: false, anni: false, ford_mustang: false, vw_eos: false };
  const playerActors = [null, null]; // { group, currentKind, wheels, headlights, spinAngle }
  const waterMeshes = [];
  const buildingEntries = []; // { id, mesh, sprite, tileX, tileY }
  let houseMeshCount = 0;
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

  const camTarget = new THREE.Vector3(WORLD_W * 0.5, 0, WORLD_H * 0.5);
  const camDesiredPos = new THREE.Vector3(WORLD_W * 0.5, 55, WORLD_H * 0.5 + 48);
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  const wrap = canvas2D?.parentElement;
  if (!wrap || !canvas2D) {
    return null;
  }

  wrap.style.position = 'relative';
  canvas3D = document.createElement('canvas');
  canvas3D.id = 'overworld-3d-canvas';
  canvas3D.style.cssText =
    'position:absolute;inset:0;width:100%;height:100%;display:block;z-index:2;border-radius:inherit;cursor:pointer;';
  wrap.appendChild(canvas3D);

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
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = false;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c4a6e);
    scene.fog = new THREE.Fog(0x0c4a6e, 145, 360);

    camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.5, 800);
    gradientMap = createToonGradientTexture();

    // Neo-Retro Daylight + Sunset Rim lighting
    const hemi = new THREE.HemisphereLight(0xfef9c3, 0x1e3a8a, 1.35);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfffbeb, 1.65);
    sun.position.set(140, 190, 110);
    scene.add(sun);

    const rim = new THREE.DirectionalLight(0xf472b6, 0.45);
    rim.position.set(-120, 70, -90);
    scene.add(rim);

    buildWorldGeometry();
    scene.add(trafficGroup, pedGroup, pokeGroup, driftGroup);

    // Load Tripo3D pilot GLB models asynchronously
    loadPilotGlbs();

    resize();
    bindEvents();
    applyModeVisibility();
    updateHudButton();
    return true;
  }

  function buildWorldGeometry() {
    const zd = zdGetter();
    const srcCanvas = zd?.staticWorldCanvas;

    if (srcCanvas) {
      groundTexture = new THREE.CanvasTexture(srcCanvas);
      groundTexture.colorSpace = THREE.SRGBColorSpace;
      groundTexture.anisotropy = 4;
      groundTexture.needsUpdate = true;
    }

    const groundGeo = new THREE.PlaneGeometry(WORLD_W, WORLD_H, 1, 1);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = groundTexture
      ? new THREE.MeshBasicMaterial({ map: groundTexture })
      : new THREE.MeshToonMaterial({ color: 0x3f8f4d, gradientMap });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.set(WORLD_W * 0.5, -0.05, WORLD_H * 0.5);
    scene.add(ground);

    // Ocean skirt extending beyond edges so camera never sees void
    const oceanSkirt = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD_W * 3, WORLD_H * 3).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x0284c7 })
    );
    oceanSkirt.position.set(WORLD_W * 0.5, -0.25, WORLD_H * 0.5);
    scene.add(oceanSkirt);

    // Animated 3D water sheen planes over '~' tiles & stylized 3D trees on grassy borders
    const waterGeo = new THREE.PlaneGeometry(TILE_SIZE + 0.15, TILE_SIZE + 0.15);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.22,
    });

    const coniferGeo = new THREE.ConeGeometry(1.9, 5.2, 6);
    const trunkGeo = new THREE.CylinderGeometry(0.32, 0.44, 2.2, 6);
    const trunkMat = makeToonMat(0x78350f, gradientMap);
    const leafMat = makeToonMat(0x16a34a, gradientMap);
    const palmLeafMat = makeToonMat(0x22c55e, gradientMap);
    const treePositions = [];
    const palmPositions = [];

    for (let y = 0; y < FROZEN_MAP_GRID.length; y++) {
      const row = FROZEN_MAP_GRID[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '~') {
          if ((x + y) % 2 === 0) {
            const wm = new THREE.Mesh(waterGeo, waterMat);
            wm.position.set((x + 0.5) * TILE_SIZE, 0.08, (y + 0.5) * TILE_SIZE);
            wm.userData.phase = (x * 0.7 + y * 0.5) % (Math.PI * 2);
            scene.add(wm);
            waterMeshes.push(wm);
          }
        } else if (ch === '.') {
          // Sparse Pop-Art trees on green land away from road center
          if (hashStr(`tree_${x}_${y}`) % 7 === 0) {
            treePositions.push({ x, y, conifer: x >= 27 || y <= 3 });
          }
        } else if (ch === ',') {
          if (y >= 19 && hashStr(`palm_${x}_${y}`) % 5 === 0) {
            palmPositions.push({ x, y });
          }
        }
      }
    }

    // Named 3D Landmarks
    const buildings = deps.getBuildings?.() || [];
    const occupiedTiles = new Set();
    for (const b of buildings) {
      occupiedTiles.add(`${b.tileX},${b.tileY}`);
      const bGroup = createLandmarkBuilding3D(b, gradientMap);
      bGroup.position.set((b.tileX + 0.5) * TILE_SIZE, 0, (b.tileY + 0.5) * TILE_SIZE);
      bGroup.userData.buildingId = b.id;
      bGroup.userData.tileX = b.tileX;
      bGroup.userData.tileY = b.tileY;
      scene.add(bGroup);

      const badge = createTextSprite(
        `${b.icon || '📍'} ${b.shortName || b.name}`,
        b.accentColor || '#fbbf24'
      );
      badge.position.set(0, bGroup.userData.labelHeight || 11.5, 0);
      bGroup.add(badge);

      buildingEntries.push({ id: b.id, group: bGroup, sprite: badge, tileX: b.tileX, tileY: b.tileY });
    }

    // 40+ Enterable 3D Residential Houses + Coastal Bungalows
    const houses = deps.getResidentialHouses?.() || [];
    for (const h of houses) {
      if (occupiedTiles.has(`${h.tileX},${h.tileY}`)) continue;
      occupiedTiles.add(`${h.tileX},${h.tileY}`);
      const hm = createResidentialHouse3D(h, gradientMap);
      hm.position.set((h.tileX + 0.5) * TILE_SIZE, 0, (h.tileY + 0.5) * TILE_SIZE);
      scene.add(hm);
      houseMeshCount++;
    }

    // Place trees & palms avoiding occupied tiles
    for (const tp of treePositions) {
      if (occupiedTiles.has(`${tp.x},${tp.y}`)) continue;
      const tg = new THREE.Group();
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 1.1;
      const crown = tp.conifer
        ? new THREE.Mesh(coniferGeo, makeToonMat(0x14532d, gradientMap))
        : new THREE.Mesh(new THREE.DodecahedronGeometry(2.1, 0), leafMat);
      crown.position.y = tp.conifer ? 4.1 : 3.4;
      addInkEdges(crown, 42);
      tg.add(trunk, crown);
      const jitterX = ((hashStr(`jx_${tp.x}_${tp.y}`) % 50) - 25) * 0.08;
      const jitterZ = ((hashStr(`jz_${tp.x}_${tp.y}`) % 50) - 25) * 0.08;
      tg.position.set((tp.x + 0.5) * TILE_SIZE + jitterX, 0, (tp.y + 0.5) * TILE_SIZE + jitterZ);
      scene.add(tg);
    }

    for (const pp of palmPositions) {
      if (occupiedTiles.has(`${pp.x},${pp.y}`)) continue;
      const pg = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 5.2, 6), trunkMat);
      trunk.position.y = 2.6;
      trunk.rotation.z = 0.14;
      pg.add(trunk);
      for (let i = 0; i < 5; i++) {
        const frond = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.18, 0.8), palmLeafMat);
        const ang = (i / 5) * Math.PI * 2;
        frond.position.set(Math.cos(ang) * 1.45 - 0.3, 5.1, Math.sin(ang) * 1.45);
        frond.rotation.y = -ang;
        frond.rotation.z = -0.35;
        pg.add(frond);
      }
      pg.position.set((pp.x + 0.5) * TILE_SIZE, 0, (pp.y + 0.5) * TILE_SIZE);
      scene.add(pg);
    }
  }

  function createLandmarkBuilding3D(b, gMap) {
    const g = new THREE.Group();
    const regionPalette = REGION_ROOF_COLORS[b.archRegion] || REGION_ROOF_COLORS.munich;
    const roofColor = regionPalette[hashStr(b.id) % regionPalette.length];
    const wallColor = b.archRegion === 'algarve' ? 0xfef3c7 : b.archRegion === 'deggendorf_wald' ? 0xd6c7b2 : 0xf1f5f9;

    const baseMat = makeToonMat(wallColor, gMap);
    const roofMat = makeToonMat(roofColor, gMap);
    const accentMat = makeToonMat(b.accentColor ? new THREE.Color(b.accentColor).getHex() : roofColor, gMap);

    let labelHeight = 11.5;

    if (b.id === 'therme_erding') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.6, 2.8, 18), baseMat);
      base.position.y = 1.4;
      addInkEdges(base);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(4.2, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
        new THREE.MeshToonMaterial({ color: 0x38bdf8, gradientMap: gMap, transparent: true, opacity: 0.85 })
      );
      dome.position.y = 2.8;
      g.add(base, dome);
      labelHeight = 9.5;
    } else if (b.id === 'tum' || b.id === 'rathaus') {
      const hall = new THREE.Mesh(new THREE.BoxGeometry(7.8, 5.2, 6.4), baseMat);
      hall.position.y = 2.6;
      addInkEdges(hall);
      const tower = new THREE.Mesh(new THREE.BoxGeometry(2.6, 11.5, 2.6), makeToonMat(0xe2e8f0, gMap));
      tower.position.set(0, 5.75, -0.5);
      addInkEdges(tower);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(1.9, 3.6, 4), roofMat);
      spire.rotation.y = Math.PI / 4;
      spire.position.set(0, 13.3, -0.5);
      addInkEdges(spire);
      g.add(hall, tower, spire);
      labelHeight = 17.5;
    } else if (b.id === 'werners_hof') {
      const barn = new THREE.Mesh(new THREE.BoxGeometry(7.4, 4.2, 5.8), baseMat);
      barn.position.y = 2.1;
      addInkEdges(barn);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 3.0, 4), makeToonMat(0x9a3412, gMap));
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 5.7;
      addInkEdges(roof);
      const dish = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.2, 12), makeToonMat(0xe2e8f0, gMap));
      dish.position.set(2.4, 7.6, 0.8);
      dish.rotation.z = -0.65;
      dish.userData.spinDish = true;
      g.add(barn, roof, dish);
      labelHeight = 11.5;
    } else if (b.id === 'bahnwaerter_thiel') {
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.6, 3.2), makeToonMat(0xec4899, gMap));
      c1.position.set(0, 1.3, 1.1);
      addInkEdges(c1);
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2.6, 3.0), makeToonMat(0x06b6d4, gMap));
      c2.position.set(-0.3, 3.9, -0.8);
      c2.rotation.y = 0.22;
      addInkEdges(c2);
      const c3 = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.2, 2.6), makeToonMat(0xfacc15, gMap));
      c3.position.set(1.2, 6.3, 0.4);
      addInkEdges(c3);
      g.add(c1, c2, c3);
      labelHeight = 10.5;
    } else {
      const h = 4.6 + (hashStr(b.id) % 5) * 1.1;
      const body = new THREE.Mesh(new THREE.BoxGeometry(7.2, h, 6.2), baseMat);
      body.position.y = h * 0.5;
      addInkEdges(body);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.85, 6.8), roofMat);
      roof.position.y = h + 0.42;
      addInkEdges(roof);
      const neonBand = new THREE.Mesh(new THREE.BoxGeometry(7.35, 0.45, 6.35), accentMat);
      neonBand.position.y = h - 0.6;
      g.add(body, roof, neonBand);
      labelHeight = h + 3.4;
    }

    // Subtle ground highlight ring
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(4.4, 5.1, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: accentMat.color, transparent: true, opacity: 0.42 })
    );
    ring.position.y = 0.14;
    ring.userData.isRing = true;
    g.add(ring);

    g.userData.labelHeight = labelHeight;
    return g;
  }

  function createResidentialHouse3D(h, gMap) {
    const g = new THREE.Group();
    const palette = REGION_ROOF_COLORS[h.region] || REGION_ROOF_COLORS.munich;
    const roofCol = palette[hashStr(h.houseId) % palette.length];
    const wallCol = h.region === 'algarve' ? 0xfffbeb : h.region === 'deggendorf_wald' ? 0xe7d9c4 : 0xe2e8f0;
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.8, 4.2), makeToonMat(wallCol, gMap));
    body.position.y = 1.4;
    addInkEdges(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.8, 2.1, 4), makeToonMat(roofCol, gMap));
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 3.85;
    addInkEdges(roof);
    g.add(body, roof);
    return g;
  }

  function loadPilotGlbs() {
    const loader = new GLTFLoader();
    for (const [key, spec] of Object.entries(PILOT_MODEL_CONFIGS)) {
      loader.load(
        spec.url,
        (gltf) => {
          if (destroyed) return;
          const norm = normalizeAndOrientGlb(gltf.scene, spec);
          glbPrototypes[key] = norm;
          glbLoaded[key] = true;
          // Force rebuild of player actors so they swap immediately into the real Tripo3D model
          playerActors[0] && scene.remove(playerActors[0].group);
          playerActors[1] && scene.remove(playerActors[1].group);
          playerActors[0] = null;
          playerActors[1] = null;
          syncStateSnapshot();
        },
        undefined,
        () => {
          glbLoaded[key] = false;
        }
      );
    }
  }

  function createPlayerActor(playerIdx, playerObj) {
    const vId = playerObj?.vehicleId || 'foot';
    const isTobi = playerObj?.id === 'prollo' || playerIdx === 0;
    const charKey = isTobi ? 'tobi' : 'anni';

    const root = new THREE.Group();
    let wheels = [];
    let headlights = null;
    let isGlb = false;

    if (vId === 'foot') {
      if (glbPrototypes[charKey]) {
        const clone = glbPrototypes[charKey].wrapper.clone(true);
        // Align character front facing +X
        clone.rotation.y = Math.PI / 2;
        root.add(clone);
        isGlb = true;
      } else {
        root.add(
          buildProceduralCharacterMesh(isTobi ? 0x7c5b43 : 0x111827, isTobi ? 0xf59e0b : 0xec4899, !isTobi, gradientMap)
        );
      }
      // Subtle Pop-Art selection ring under character feet
      const pRing = new THREE.Mesh(
        new THREE.RingGeometry(1.6, 2.05, 24).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: isTobi ? 0xf59e0b : 0xec4899, side: THREE.DoubleSide })
      );
      pRing.position.y = 0.16;
      root.add(pRing);
    } else if ((vId === 'ford_mustang' || vId === 'vw_eos') && glbPrototypes[vId]) {
      const carClone = glbPrototypes[vId].wrapper.clone(true);
      carClone.position.y = 0.18;
      root.add(carClone);
      isGlb = true;

      // Attach 4 animated spinning Pop-Art wheel rings + headlights/taillights over the GLB silhouette
      const box = glbPrototypes[vId].box;
      const sz = new THREE.Vector3();
      box.getSize(sz);
      const halfL = Math.max(3.6, sz.x * 0.48);
      const halfW = Math.max(1.55, sz.z * 0.47);
      const wheelGeo = new THREE.CylinderGeometry(0.72, 0.72, 0.42, 12).rotateX(Math.PI / 2);
      const tireMat = makeToonMat(0x090d16, gradientMap);
      const rimMat = makeToonMat(0xe2e8f0, gradientMap);
      const rimGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.46, 6).rotateX(Math.PI / 2);

      for (const wc of [
        { x: halfL * 0.62, z: halfW, front: true },
        { x: halfL * 0.62, z: -halfW, front: true },
        { x: -halfL * 0.62, z: halfW, front: false },
        { x: -halfL * 0.62, z: -halfW, front: false },
      ]) {
        const pivot = new THREE.Group();
        pivot.position.set(wc.x, 0.72, wc.z);
        const spin = new THREE.Group();
        spin.add(new THREE.Mesh(wheelGeo, tireMat), new THREE.Mesh(rimGeo, rimMat));
        pivot.add(spin);
        root.add(pivot);
        wheels.push({ pivot, spin, front: wc.front });
      }
      headlights = attachHeadlightsAndTaillights(root, halfL, 1.35);
    } else {
      const vehicles = deps.getVehicles?.() || {};
      const vSpec = vehicles[vId];
      const bodyHex = vSpec?.bodyColor ? new THREE.Color(vSpec.bodyColor).getHex() : isTobi ? 0x111827 : 0x64748b;
      const accentHex = vSpec?.accentColor ? new THREE.Color(vSpec.accentColor).getHex() : isTobi ? 0xf59e0b : 0xec4899;
      const proc = buildProceduralCarMesh(bodyHex, accentHex, gradientMap, true);
      root.add(proc.group);
      wheels = proc.wheels;
      headlights = proc.headlightGroup;
    }

    scene.add(root);
    return { group: root, currentKind: `${vId}_${isGlb ? 'glb' : 'proc'}`, wheels, headlights, spinAngle: 0 };
  }

  function spawnDriftSmoke(x, z, heading) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9, transparent: true, opacity: 0.72 });
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.65, 6, 5), mat);
    puff.position.set(
      x - Math.cos(heading) * 3.1 + (Math.random() - 0.5) * 1.4,
      0.55,
      z - Math.sin(heading) * 3.1 + (Math.random() - 0.5) * 1.4
    );
    driftGroup.add(puff);
    driftPuffs.push({ mesh: puff, life: 0.65, maxLife: 0.65 });

    const skid = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 0.42).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x090d16, transparent: true, opacity: 0.45 })
    );
    skid.position.set(x - Math.cos(heading) * 2.5, 0.12, z - Math.sin(heading) * 2.5);
    skid.rotation.y = -heading;
    driftGroup.add(skid);
    skidMarks.push(skid);
    if (skidMarks.length > 70) {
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

    const p0 = new THREE.Vector3((pl.wx ?? pl.x + 0.5) * TILE_SIZE, 0.45, (pl.wy ?? pl.y + 0.5) * TILE_SIZE);
    const p1 = new THREE.Vector3((b.tileX + 0.5) * TILE_SIZE, 0.45, (b.tileY + 0.5) * TILE_SIZE);
    const curve = new THREE.LineCurve3(p0, p1);
    const tubeGeo = new THREE.TubeGeometry(curve, 12, 0.38, 5, false);
    const tubeMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.8 });
    gpsRibbonMesh = new THREE.Mesh(tubeGeo, tubeMat);
    scene.add(gpsRibbonMesh);
  }

  function stepAndRender(nowMs) {
    if (destroyed) return;
    rafId = requestAnimationFrame(stepAndRender);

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

    // 1. Animate shimmering 3D water & satellite dishes
    const tSec = nowMs * 0.001;
    for (let i = 0; i < waterMeshes.length; i++) {
      const wm = waterMeshes[i];
      wm.position.y = 0.07 + Math.sin(tSec * 2.1 + wm.userData.phase) * 0.06;
    }
    for (const be of buildingEntries) {
      const isGps = zd.gpsEnabled && zd.gpsTargetId === be.id;
      const isHover = zd.hoveredTile && zd.hoveredTile.x === be.tileX && zd.hoveredTile.y === be.tileY;
      const distToCam = camera ? camera.position.distanceTo(be.group.position) : 70;
      // Keep badges compact and legible in chase3d without blocking the view
      const nearFade = mode === 'chase3d' ? Math.max(0.32, Math.min(1, (distToCam - 22) / 36)) : 1;
      const baseScale = isGps || isHover ? 13.5 : 11.2;
      be.sprite.scale.set(baseScale * (distToCam > 100 ? 1.25 : 0.92), (baseScale * 0.22) * (distToCam > 100 ? 1.25 : 0.92), 1);
      be.sprite.material.opacity = mode === 'chase3d' && distToCam < 38 ? 0.55 : nearFade;
      be.group.traverse((c) => {
        if (c.userData?.spinDish) c.rotation.y += dt * 0.8;
      });
    }

    // 2. Sync Players (Tobi & Anni) with real GLB meshes, spinning wheels, drift smoke & headlights
    for (let i = 0; i < 2; i++) {
      const pl = state.players?.[i];
      const vis = zd.tokenVisuals?.[i];
      if (!pl || !vis) continue;
      const desiredKind = pl.vehicleId || 'foot';
      const hasGlb =
        desiredKind === 'foot'
          ? !!glbPrototypes[pl.id === 'prollo' ? 'tobi' : 'anni']
          : !!glbPrototypes[desiredKind];
      const expectedKey = `${desiredKind}_${hasGlb ? 'glb' : 'proc'}`;
      if (!playerActors[i] || playerActors[i].currentKind !== expectedKey) {
        if (playerActors[i]) scene.remove(playerActors[i].group);
        playerActors[i] = createPlayerActor(i, pl);
      }
      const actor = playerActors[i];
      let wx = (vis.x ?? pl.wx ?? pl.x + 0.5) * TILE_SIZE;
      let wz = (vis.y ?? pl.wy ?? pl.y + 0.5) * TILE_SIZE;
      // Offset companion slightly when both share the same tile on foot so both real 3D models shine side by side!
      if (i !== (state.activePlayerIndex ?? 0) && desiredKind === 'foot') {
        const activeVis = zd.tokenVisuals?.[state.activePlayerIndex ?? 0];
        if (activeVis && Math.hypot((activeVis.x ?? 0) - (vis.x ?? 0), (activeVis.y ?? 0) - (vis.y ?? 0)) < 0.35) {
          wx += 3.2;
          wz += 1.4;
        }
      }
      const heading = vis.heading ?? pl.heading ?? 0;

      actor.group.position.set(wx, 0, wz);
      actor.group.rotation.y = -heading;

      const speed = Math.abs(vis.speed ?? (i === state.activePlayerIndex ? cd?.playerSpeed ?? 0 : 0));
      const steer = vis.steer ?? 0;

      if (desiredKind === 'foot') {
        const bob = speed > 0.05 ? Math.abs(Math.sin(tSec * 10 + i)) * 0.32 : Math.sin(tSec * 2 + i) * 0.05;
        actor.group.position.y = bob;
      } else {
        actor.spinAngle += speed * dt * 2.2;
        for (const w of actor.wheels) {
          w.spin.rotation.z = -actor.spinAngle;
          if (w.front) w.pivot.rotation.y = steer * 0.48;
        }
        // Subtle body roll during turns
        actor.group.rotation.x = steer * Math.min(1, speed * 0.15) * 0.08;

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
      p.mesh.position.y += dt * 2.2;
      const s = 1 + (1 - p.life / p.maxLife) * 1.6;
      p.mesh.scale.setScalar(s);
      p.mesh.material.opacity = Math.max(0, (p.life / p.maxLife) * 0.65);
      if (p.life <= 0) {
        driftGroup.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
        driftPuffs.splice(i, 1);
      }
    }

    // 4. Sync Traffic Cars (capped for crisp performance)
    const cars = cd?.traffic || [];
    const maxCars = Math.min(cars.length, 24);
    while (trafficPool.length < maxCars) {
      const colors = [0xef4444, 0xfacc15, 0x3b82f6, 0x10b981, 0xf97316, 0xe2e8f0];
      const proc = buildProceduralCarMesh(colors[trafficPool.length % colors.length], 0x090d16, gradientMap, false);
      proc.group.scale.setScalar(0.86);
      trafficGroup.add(proc.group);
      trafficPool.push(proc);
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
      for (const w of tc.wheels) w.spin.rotation.z -= dt * 4.5;
    }

    // 5. Sync Pedestrians
    const peds = cd?.pedestrians || [];
    const maxPeds = Math.min(peds.length, 28);
    while (pedPool.length < maxPeds) {
      const col = [0xec4899, 0x38bdf8, 0xf59e0b, 0xa855f7, 0x22c55e][pedPool.length % 5];
      const pm = buildProceduralCharacterMesh(col, 0x0f172a, pedPool.length % 2 === 1, gradientMap);
      pm.scale.setScalar(0.72);
      pedGroup.add(pm);
      pedPool.push(pm);
    }
    for (let i = 0; i < pedPool.length; i++) {
      const pm = pedPool[i];
      if (i >= maxPeds) {
        pm.visible = false;
        continue;
      }
      const pd = peds[i];
      pm.visible = true;
      pm.position.set(pd.x * TILE_SIZE, Math.abs(Math.sin(tSec * 6 + i)) * 0.14, pd.y * TILE_SIZE);
      pm.rotation.y = -(pd.heading ?? pd.angle ?? 0);
    }

    // 6. Sync Wild Pokémon spawns
    const pokes = state.wildPokemonSpawns || [];
    const maxPokes = Math.min(pokes.length, 16);
    while (pokePool.length < maxPokes) {
      const pg = new THREE.Group();
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(1.15, 10, 8),
        makeToonMat(0xfacc15, gradientMap)
      );
      sphere.position.y = 1.4;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.5, 1.95, 18).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide })
      );
      ring.position.y = 0.2;
      pg.add(sphere, ring);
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
      pg.position.set(pk.wx * TILE_SIZE, Math.sin(tSec * 4 + i) * 0.22, pk.wy * TILE_SIZE);
      pg.rotation.y = tSec * 1.4 + i;
    }

    updateGpsRibbon(zd, state);

    // 7. Camera Mode Update
    const activeIdx = state.activePlayerIndex ?? 0;
    const ap = state.players?.[activeIdx];
    const vis = zd.tokenVisuals?.[activeIdx];
    const focusX = (vis?.x ?? ap?.wx ?? 9.5) * TILE_SIZE;
    const focusZ = (vis?.y ?? ap?.wy ?? 7.5) * TILE_SIZE;
    const heading = vis?.heading ?? ap?.heading ?? 0;

    if (zd.fullOverviewActive) {
      camTarget.lerp(new THREE.Vector3(WORLD_W * 0.5, 0, WORLD_H * 0.5), 0.14);
      camDesiredPos.set(WORLD_W * 0.5, 225, WORLD_H * 0.5 + 88);
    } else if (mode === 'chase3d') {
      const dist = ap?.vehicleId === 'foot' ? 19 : 27;
      const height = ap?.vehicleId === 'foot' ? 11 : 14;
      const aheadX = focusX + Math.cos(heading) * 9;
      const aheadZ = focusZ + Math.sin(heading) * 9;
      camTarget.lerp(new THREE.Vector3(aheadX, 1.8, aheadZ), 0.16);
      camDesiredPos.set(
        focusX - Math.cos(heading) * dist,
        height,
        focusZ - Math.sin(heading) * dist
      );
    } else if (mode === 'top3d') {
      camTarget.lerp(new THREE.Vector3(focusX, 0, focusZ), 0.15);
      const zoomDist = 82 / Math.max(0.45, Math.min(2.2, zd.camScale || 1));
      camDesiredPos.set(focusX, zoomDist, focusZ + 18);
    } else {
      // tilt3d (default Neo-Retro GTA isometric tilt)
      camTarget.lerp(new THREE.Vector3(focusX, 0, focusZ), 0.14);
      const scaleInv = 1 / Math.max(0.42, Math.min(2.4, zd.camScale || 1));
      camDesiredPos.set(focusX + 8, 52 * scaleInv + 12, focusZ + 48 * scaleInv + 10);
    }

    camera.position.lerp(camDesiredPos, 0.14);
    camera.lookAt(camTarget);

    renderer.render(scene, camera);
    syncStateSnapshot();
  }

  function syncStateSnapshot() {
    window.__PLF_3D_STATE__ = {
      mode,
      webglAvailable,
      glbLoaded: { ...glbLoaded },
      buildingMeshCount: buildingEntries.length,
      houseMeshCount,
      fps: Math.round(fpsSmooth),
      setMode,
      cycleMode,
      openShowcase: () => openV3ModelShowcaseModal(),
    };
  }

  function applyModeVisibility() {
    if (!canvas3D) return;
    if (mode === 'classic2d' || !webglAvailable) {
      canvas3D.style.display = 'none';
      canvas2D.style.opacity = '1';
    } else {
      canvas3D.style.display = 'block';
      // Keep 2D canvas active underneath for simulation ticks and GPS overlay switching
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

    // 1. Check direct click on a 3D named building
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

    // 2. Check wild Pokémon click
    if (deps.tryPokemonClick?.(res.wx, res.wy)) return;

    // 3. Check residential house click
    if (deps.tryResidentialClick?.(res.tx, res.ty)) return;

    // 4. Default move/enter tile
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
    if (rafId !== null) cancelAnimationFrame(rafId);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('keydown', onKeyDown);
    canvas3D?.removeEventListener('pointermove', onPointerMove);
    canvas3D?.removeEventListener('click', onClick);
    canvas3D?.removeEventListener('wheel', onWheel);
    canvas3D?.remove();
    renderer?.dispose();
  }

  return { start, destroy, setMode, cycleMode, resize, getMode: () => mode };
}

/**
 * Interactive 360° Turntable Modal to inspect all 4 Tripo3D pilot .glb models up close.
 */
export function openV3ModelShowcaseModal() {
  const existing = document.querySelector('#plf-3d-showcase-backdrop');
  if (existing) existing.remove();

  const backdrop = document.createElement('div');
  backdrop.id = 'plf-3d-showcase-backdrop';
  backdrop.className = 'modal-backdrop';
  backdrop.style.cssText =
    'position:fixed;inset:0;z-index:10050;background:rgba(9,13,22,0.82);display:flex;align-items:center;justify-content:center;padding:16px;';

  const keys = Object.keys(PILOT_MODEL_CONFIGS);
  let activeKey = 'anni';

  backdrop.innerHTML = `
    <div style="width:min(820px,96vw);background:linear-gradient(180deg,#0f172a,#1e293b);border:4px solid #090d16;box-shadow:8px 8px 0 #090d16;border-radius:16px;overflow:hidden;color:#f8fafc;font-family:'Space Grotesk',sans-serif;">
      <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 18px;background:linear-gradient(90deg,#1e1b4b,#0f172a);border-bottom:3px solid #38bdf8;">
        <div>
          <div style="font-size:20px;font-weight:900;color:#fde047;">🧊 V3 · 3D-MODELLE SHOWCASE (TRIPO3D PILOT)</div>
          <div id="plf-3d-sub" style="font-size:12.5px;color:#cbd5e1;">Ziehen zum Drehen · Alle 4 Modelle live als .glb geladen</div>
        </div>
        <button type="button" id="plf-3d-close" class="btn btn-amber" style="font-weight:900;">✖ Schließen [ESC]</button>
      </div>
      <div style="display:flex;gap:8px;padding:10px 16px;background:#090d16;flex-wrap:wrap;" id="plf-3d-tabs">
        ${keys
          .map(
            (k) =>
              `<button type="button" data-model-key="${k}" class="btn" style="font-weight:800;border:2px solid ${PILOT_MODEL_CONFIGS[k].accent};">${PILOT_MODEL_CONFIGS[k].label}</button>`
          )
          .join('')}
      </div>
      <div style="position:relative;height:400px;background:radial-gradient(circle at 50% 42%, #1e3a8a 0%, #090d16 78%);">
        <canvas id="plf-3d-showcase-canvas" style="width:100%;height:100%;display:block;cursor:grab;"></canvas>
        <div id="plf-3d-status" style="position:absolute;bottom:10px;left:14px;background:rgba(9,13,22,0.86);border:2px solid #38bdf8;border-radius:8px;padding:4px 10px;font-size:12px;font-weight:800;color:#bae6fd;">Lade 3D-Modell…</div>
      </div>
    </div>
  `;
  document.body.appendChild(backdrop);

  const canvas = backdrop.querySelector('#plf-3d-showcase-canvas');
  const statusEl = backdrop.querySelector('#plf-3d-status');
  const subEl = backdrop.querySelector('#plf-3d-sub');
  const closeBtn = backdrop.querySelector('#plf-3d-close');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setSize(canvas.clientWidth || 780, canvas.clientHeight || 400, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, (canvas.clientWidth || 780) / (canvas.clientHeight || 400), 0.1, 100);
  camera.position.set(0, 2.8, 9.5);
  camera.lookAt(0, 1.8, 0);

  scene.add(new THREE.HemisphereLight(0xfffbeb, 0x1e293b, 1.55));
  const key = new THREE.DirectionalLight(0xffffff, 1.9);
  key.position.set(6, 10, 8);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xec4899, 0.9);
  rim.position.set(-7, 5, -6);
  scene.add(rim);

  const stage = new THREE.Mesh(
    new THREE.CylinderGeometry(3.8, 4.1, 0.35, 32),
    new THREE.MeshToonMaterial({ color: 0x1e293b, gradientMap: createToonGradientTexture() })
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
  let modelCache = {};
  let dragging = false;
  let lastX = 0;
  let rotY = 0.35;
  let closed = false;
  let raf = 0;

  function loadAndShow(keyName) {
    activeKey = keyName;
    const spec = PILOT_MODEL_CONFIGS[keyName];
    subEl.textContent = spec.subtitle;
    neonRing.material.color.set(spec.accent);
    backdrop.querySelectorAll('[data-model-key]').forEach((b) => {
      const sel = b.getAttribute('data-model-key') === keyName;
      b.style.background = sel ? spec.accent : '#1e293b';
      b.style.color = sel ? '#090d16' : '#f8fafc';
    });
    while (turntable.children.length > 0) turntable.remove(turntable.children[0]);

    if (modelCache[keyName]) {
      turntable.add(modelCache[keyName]);
      statusEl.textContent = `✅ ${spec.label} · Tripo3D .glb aktiv`;
      return;
    }
    statusEl.textContent = `⏳ Lade ${spec.url}…`;
    loader.load(
      spec.url,
      (gltf) => {
        if (closed) return;
        const norm = normalizeAndOrientGlb(gltf.scene, {
          targetHeight: spec.targetHeight ? 4.2 : undefined,
          targetLength: spec.targetLength ? 5.6 : undefined,
          rotateY: spec.rotateY || 0,
        });
        modelCache[keyName] = norm.wrapper;
        if (activeKey === keyName) {
          turntable.add(norm.wrapper);
          statusEl.textContent = `✅ ${spec.label} · Tripo3D .glb geladen`;
        }
      },
      undefined,
      () => {
        if (!closed) statusEl.textContent = `⚠️ ${spec.url} noch nicht verfügbar`;
      }
    );
  }

  function renderLoop() {
    if (closed) return;
    raf = requestAnimationFrame(renderLoop);
    if (!dragging) rotY += 0.008;
    turntable.rotation.y = rotY;
    renderer.render(scene, camera);
  }

  const onDown = (e) => {
    dragging = true;
    lastX = e.clientX;
    canvas.style.cursor = 'grabbing';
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
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  backdrop.querySelectorAll('[data-model-key]').forEach((btn) => {
    btn.addEventListener('click', () => loadAndShow(btn.getAttribute('data-model-key')));
  });

  loadAndShow(activeKey);
  raf = requestAnimationFrame(renderLoop);
  return { close, showModel: loadAndShow };
}
