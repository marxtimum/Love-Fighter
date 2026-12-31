// Project Love Fighter v4.0 (Wave 2) — Bespoke 3D Stylized-PBR Architecture for the 4 New/Rebuilt Locations:
// 1. `cafe_schwabing` -> Ganswoanders (Crooked wooden Munich Hexenhaus with asymmetric shingle gables, pizza oven & fairy lights)
// 2. `helmut_huette`  -> Enlarged 3D IKEA-Filiale (Swedish blue/yellow mega-store, glass vestibule, cart bay & 3D Helmut NPC on 2x80)
// 3. `pokecenter`     -> Pokécenter / Krankenhaus (Curved red-dome clinic, glowing healing cross/Poké-band, glass doors & wheelchair ramp)
// 4. `kredithai_2`    -> Kreditstube West „Don Matteo“ (Harbourside brick loan office, brass window bars & HDR neon KREDIT sign)

import * as THREE from 'three';
import {
  attachPalworldRimShader,
  ensureArchitecturalUVs,
  getPalworldSurfaceMaps,
} from './palworldMaterials.js';
import { createCompactBadgeSprite } from '../cityArchitecture3D.js';

export const WAVE2_CUSTOM_BUILDING_IDS = new Set([
  'cafe_schwabing',
  'helmut_huette',
  'pokecenter',
  'kredithai_2',
]);

let _cityLightsFactor = 1.0;
const _dynamicEmissiveMats = new Set();

export function setWave2BuildingsCityLightIntensity(factor = 1.0) {
  _cityLightsFactor = Math.max(0, Math.min(1.6, Number(factor) || 0));
  for (const entry of _dynamicEmissiveMats) {
    if (entry?.mat) {
      entry.mat.emissiveIntensity = entry.baseIntensity * (0.22 + 0.78 * _cityLightsFactor);
    }
  }
}

function registerEmissiveMat(mat, baseIntensity) {
  _dynamicEmissiveMats.add({ mat, baseIntensity });
  mat.emissiveIntensity = baseIntensity * (0.22 + 0.78 * _cityLightsFactor);
  return mat;
}

function makePbrMat(surfaceKind, colorHex, opts = {}) {
  const maps = getPalworldSurfaceMaps(surfaceKind);
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    map: maps?.map || null,
    bumpMap: maps?.bumpMap || null,
    roughnessMap: maps?.roughnessMap || null,
    bumpScale: opts.bumpScale ?? (maps?.bumpScale ?? 0.045),
    roughness: opts.roughness ?? 0.84,
    metalness: opts.metalness ?? 0.04,
    side: opts.side ?? THREE.FrontSide,
  });
  if (!opts.noRim) {
    attachPalworldRimShader(mat, { strength: opts.rimStrength ?? 0.14, power: 2.8 });
  }
  return { mat, repeatMeters: maps?.repeatMeters ?? 2.2 };
}

function makeEmissiveMat(colorHex, emissiveHex, baseIntensity = 1.9, roughness = 0.25) {
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: new THREE.Color(emissiveHex),
    emissiveIntensity: baseIntensity,
    roughness,
    metalness: 0.08,
  });
  return registerEmissiveMat(mat, baseIntensity);
}

function addMesh(parent, geo, matInfo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const mat = matInfo?.mat ? matInfo.mat : matInfo;
  const rep = matInfo?.repeatMeters ?? 2.2;
  ensureArchitecturalUVs(geo, 1.0, rep);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function createSignPlaqueTexture({ bgHex, borderHex, text, subText = '', textHex = '#ffffff', subHex = '#fde047', w = 512, h = 160 }) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  ctx.fillStyle = bgHex;
  ctx.beginPath();
  ctx.roundRect(6, 6, w - 12, h - 12, 22);
  ctx.fill();

  ctx.lineWidth = 10;
  ctx.strokeStyle = borderHex;
  ctx.stroke();

  ctx.fillStyle = textHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${subText ? 58 : 76}px "Space Grotesk", "Inter", Arial, sans-serif`;
  ctx.fillText(text, w * 0.5, subText ? h * 0.41 : h * 0.52);

  if (subText) {
    ctx.fillStyle = subHex;
    ctx.font = '800 28px "Space Grotesk", "Inter", Arial, sans-serif';
    ctx.fillText(subText, w * 0.5, h * 0.76);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createGableRoofGeo(w, h, d, skewX = 0) {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const positions = new Float32Array([
    // Front (+Z)
    -hw, 0, hd,  hw, 0, hd,  hw + skewX, h, 0,
    -hw, 0, hd,  hw + skewX, h, 0,  -hw + skewX, h, 0,
    // Back (-Z)
    hw, 0, -hd,  -hw, 0, -hd,  -hw + skewX, h, 0,
    hw, 0, -hd,  -hw + skewX, h, 0,  hw + skewX, h, 0,
    // Right (+X)
    hw, 0, hd,  hw, 0, -hd,  hw + skewX, h, 0,
    // Left (-X)
    -hw, 0, -hd,  -hw, 0, hd,  -hw + skewX, h, 0,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------------------
// 1. Ganswoanders (`cafe_schwabing`) — Crooked Wooden Munich Hexenhaus
// ---------------------------------------------------------------------------
function buildGanswoandersHexenhaus3D(targetW = 10.5, targetD = 6.4) {
  const root = new THREE.Group();
  root.name = 'Wave2_Ganswoanders_Hexenhaus';

  const woodDark = makePbrMat('wood_planks', 0x6b3e26, { roughness: 0.86 });
  const woodHoney = makePbrMat('wood_planks', 0x9c5a2e, { roughness: 0.82 });
  const woodTrim = makePbrMat('wood_planks', 0x3f2212, { roughness: 0.88 });
  const shingleRoof = makePbrMat('roof_tile', 0x4e3529, { roughness: 0.84 });
  const shingleAccent = makePbrMat('roof_tile', 0x7c3f23, { roughness: 0.82 });
  const stoneBase = makePbrMat('stone_ashlar', 0x9a8c7a, { roughness: 0.88 });
  const brickOven = makePbrMat('brick_course', 0x9b3b28, { roughness: 0.85 });
  const warmWin = makeEmissiveMat(0xffe4a0, 0xffa733, 2.05, 0.22);
  const ovenFire = makeEmissiveMat(0xffcf70, 0xff5a1f, 2.65, 0.2);
  const fairyBulb = makeEmissiveMat(0xfff3c4, 0xffbe4d, 2.45, 0.18);

  // Stone plinth foundation
  addMesh(root, new THREE.BoxGeometry(8.8, 0.42, 5.2), stoneBase, 0, 0.21, 0);

  // Main ground timber hall + crooked overhanging upper witch-house story
  addMesh(root, new THREE.BoxGeometry(5.6, 2.9, 4.6), woodHoney, -0.5, 1.85, 0);
  addMesh(root, new THREE.BoxGeometry(6.1, 2.4, 4.9), woodDark, -0.35, 4.35, 0.1, 0, 0.03, -0.045);

  // Asymmetric crooked side wing (+X pizza wood-oven parlor)
  addMesh(root, new THREE.BoxGeometry(3.2, 2.7, 4.1), woodDark, 3.1, 1.75, -0.1, 0, -0.035, 0.03);
  addMesh(root, createGableRoofGeo(3.7, 1.95, 4.6, 0.28), shingleAccent, 3.15, 3.08, -0.1, 0, -0.035, 0.03);

  // Steep crooked main witch-gable roof + crooked hexagonal witch turret spire (-X/+Z corner)
  addMesh(root, createGableRoofGeo(6.8, 3.25, 5.6, -0.38), shingleRoof, -0.35, 5.48, 0.1, 0, 0.02, -0.04);

  const turretX = -3.1;
  const turretZ = 1.45;
  addMesh(root, new THREE.CylinderGeometry(1.12, 1.02, 5.3, 7), woodHoney, turretX, 2.85, turretZ, 0.03, 0, 0.04);
  const spireGeo = new THREE.ConeGeometry(1.52, 3.35, 7);
  addMesh(root, spireGeo, shingleRoof, turretX - 0.1, 7.05, turretZ + 0.06, 0.05, 0.2, 0.07);

  // Brick wood-fired pizza chimney on right wing
  addMesh(root, new THREE.BoxGeometry(0.92, 4.8, 0.92), brickOven, 4.15, 2.8, -1.25, 0, 0, -0.03);
  addMesh(root, new THREE.BoxGeometry(1.12, 0.26, 1.12), stoneBase, 4.22, 5.25, -1.25);
  // Glowing wood-oven mouth visible under porch
  addMesh(root, new THREE.BoxGeometry(0.85, 0.58, 0.18), ovenFire, 3.2, 1.18, 1.98);

  // Crooked wooden upper balcony on +Z front facade
  addMesh(root, new THREE.BoxGeometry(4.4, 0.22, 1.18), woodTrim, -0.35, 3.22, 2.75, 0, 0, -0.03);
  addMesh(root, new THREE.BoxGeometry(4.4, 0.68, 0.14), woodHoney, -0.35, 3.62, 3.28, 0, 0, -0.03);

  // Arched front wooden entrance door (+Z) & timber awning
  addMesh(root, new THREE.BoxGeometry(1.55, 2.35, 0.24), woodTrim, -0.35, 1.38, 2.32);
  addMesh(root, new THREE.BoxGeometry(1.22, 2.1, 0.28), woodDark, -0.35, 1.3, 2.36);

  // Warm glowing crooked Hexenhaus windows (front, back, sides, turret)
  const winGeo = new THREE.BoxGeometry(0.84, 1.02, 0.14);
  const frameGeo = new THREE.BoxGeometry(1.0, 1.18, 0.1);
  const winPlacements = [
    [-2.05, 1.75, 2.32, 0.05],
    [1.35, 1.75, 2.32, -0.04],
    [-1.75, 4.35, 2.56, -0.06],
    [0.95, 4.38, 2.56, 0.05],
    [2.85, 1.85, 1.98, -0.03],
    [-0.4, 1.85, -2.32, 0.04],
    [1.4, 4.3, -2.38, -0.05],
    [-3.1, 4.35, 2.52, 0.07],
  ];
  for (const [wx, wy, wz, tilt] of winPlacements) {
    addMesh(root, frameGeo, woodTrim, wx, wy, wz, 0, 0, tilt);
    addMesh(root, winGeo, warmWin, wx, wy, wz + (wz >= 0 ? 0.03 : -0.03), 0, 0, tilt);
  }

  // GANSWOANDERS wooden sign plaque above front porch
  const signTex = createSignPlaqueTexture({
    bgHex: '#3b1d0e',
    borderHex: '#f59e0b',
    text: 'GANSWOANDERS',
    subText: 'HEXENHAUS · HOLZOFEN-PIZZA',
    textHex: '#fef3c7',
    subHex: '#fbbf24',
  });
  const signMat = registerEmissiveMat(
    new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: new THREE.Color('#ffb84d'),
      emissiveIntensity: 1.15,
      roughness: 0.45,
    }),
    1.15
  );
  const signMesh = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.92, 0.14), signMat);
  signMesh.position.set(-0.35, 2.86, 3.38);
  signMesh.rotation.z = -0.03;
  root.add(signMesh);

  // Warm fairy-light garland bulbs across front balcony & porch
  const bulbGeo = new THREE.SphereGeometry(0.095, 8, 6);
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const bx = -3.1 + t * 6.4;
    const sag = Math.sin(t * Math.PI) * 0.32;
    const by = 2.95 - sag;
    const bulb = new THREE.Mesh(bulbGeo, fairyBulb);
    bulb.position.set(bx, by, 3.22);
    root.add(bulb);
  }

  // Scale cleanly to parcel footprint if needed
  const fitScale = Math.min(1.05, (targetW * 0.94) / 9.4, (targetD * 0.96) / 6.2);
  root.scale.setScalar(fitScale);
  return { group: root, topY: 8.8 * fitScale, update: null };
}

// ---------------------------------------------------------------------------
// 2. Enlarged 3D `IKEA-Filiale` (`helmut_huette`) + Waving 3D Helmut NPC (`2x80`)
// ---------------------------------------------------------------------------
function buildHelmutNpcMesh() {
  const g = new THREE.Group();
  g.name = 'Helmut_3D_Outside_IKEA';

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.72 });
  const beardMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.85 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.82 }); // Classic Bavarian checkered/red flannel
  const vestMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.78 });
  const jeansMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.86 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85 });
  const bagMat = makeEmissiveMat(0xffdb00, 0xffb800, 0.85, 0.38); // Iconic yellow FRAKTA shopping bag!

  // Boots & legs
  for (const sx of [-0.15, 0.15]) {
    addMesh(g, new THREE.BoxGeometry(0.21, 0.18, 0.32), bootMat, sx, 0.09, 0.04);
    addMesh(g, new THREE.CylinderGeometry(0.11, 0.10, 0.68, 10), jeansMat, sx, 0.50, 0);
  }
  // Torso + vest
  addMesh(g, new THREE.CylinderGeometry(0.28, 0.26, 0.66, 12), shirtMat, 0, 1.15, 0);
  addMesh(g, new THREE.BoxGeometry(0.58, 0.62, 0.38), vestMat, 0, 1.15, -0.01);

  // Head + silver-brown beard & hair
  addMesh(g, new THREE.SphereGeometry(0.22, 14, 12), skinMat, 0, 1.70, 0);
  addMesh(g, new THREE.SphereGeometry(0.232, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), beardMat, 0, 1.72, -0.02);
  addMesh(g, new THREE.BoxGeometry(0.28, 0.18, 0.18), beardMat, 0, 1.60, 0.11);

  // Left arm holding bright yellow IKEA shopping bag
  addMesh(g, new THREE.CylinderGeometry(0.085, 0.075, 0.56, 8), shirtMat, -0.36, 1.14, 0.04, 0, 0, 0.18);
  addMesh(g, new THREE.BoxGeometry(0.38, 0.42, 0.22), bagMat, -0.46, 0.72, 0.08);

  // Right arm (pivoted at shoulder so Helmut waves excitedly!)
  const wavePivot = new THREE.Group();
  wavePivot.position.set(0.33, 1.40, 0);
  addMesh(wavePivot, new THREE.CylinderGeometry(0.085, 0.075, 0.56, 8), shirtMat, 0.12, 0.24, 0, 0, 0, -0.42);
  addMesh(wavePivot, new THREE.SphereGeometry(0.09, 10, 8), skinMat, 0.24, 0.50, 0);
  g.add(wavePivot);

  // Glowing golden readiness ring under Helmut's boots
  const ringMat = makeEmissiveMat(0xffdb00, 0xffb800, 2.2, 0.2);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.62, 24).rotateX(-Math.PI / 2), ringMat);
  ring.position.y = 0.03;
  g.add(ring);

  // Floating "Helmut · 2×80!" badge on Layer 2
  const badge = createCompactBadgeSprite('👋 Helmut: IKEA-Einkauf!', '#ffdb00', 'rgba(0, 88, 163, 0.95)', '#ffdb00');
  badge.scale.multiplyScalar(0.55);
  badge.position.set(0, 2.38, 0);
  g.add(badge);

  return { group: g, wavePivot, ring };
}

function buildIkeaFiliale3D(targetW = 18.4, targetD = 12.6) {
  const root = new THREE.Group();
  root.name = 'Wave2_IKEA_Filiale';

  const ikeaBlue = makePbrMat('brushed_metal', 0x0058a3, { roughness: 0.44, metalness: 0.22 });
  const ikeaYellow = makePbrMat('brushed_metal', 0xffdb00, { roughness: 0.36, metalness: 0.16 });
  const concretePlinth = makePbrMat('stone_ashlar', 0xcbd5e1, { roughness: 0.85 });
  const darkRoof = makePbrMat('stucco_plaster', 0x1e293b, { roughness: 0.88 });
  const steelMat = makePbrMat('brushed_metal', 0x94a3b8, { roughness: 0.32, metalness: 0.65 });
  const showroomGlow = makeEmissiveMat(0xfff3c4, 0xffc45c, 1.95, 0.18);
  const yellowBeacon = makeEmissiveMat(0xfff08a, 0xffcf33, 2.35, 0.2);

  const W = 16.4;
  const D = 10.2;
  const H = 7.4;

  // Concrete plinth + giant blue corrugated box-store hall
  addMesh(root, new THREE.BoxGeometry(W + 0.6, 0.36, D + 0.6), concretePlinth, 0, 0.18, 0);
  addMesh(root, new THREE.BoxGeometry(W, H, D), ikeaBlue, 0, 0.36 + H * 0.5, -0.35);

  // Iconic top yellow fascia band & flat industrial roof deck with HVAC skylights
  addMesh(root, new THREE.BoxGeometry(W + 0.24, 0.92, D + 0.24), ikeaYellow, 0, 0.36 + H - 0.32, -0.35);
  addMesh(root, new THREE.BoxGeometry(W - 0.8, 0.28, D - 0.8), darkRoof, 0, 0.36 + H + 0.25, -0.35);
  for (const sx of [-4.2, 0, 4.2]) {
    addMesh(root, new THREE.BoxGeometry(2.4, 0.45, 2.1), showroomGlow, sx, 0.36 + H + 0.45, -0.6);
  }

  // Protruding signature yellow IKEA entrance portal frame (+Z) & illuminated sliding glass vestibule
  addMesh(root, new THREE.BoxGeometry(5.6, 5.2, 1.5), ikeaYellow, 0, 2.95, D * 0.5 + 0.15);
  addMesh(root, new THREE.BoxGeometry(4.3, 3.65, 1.62), showroomGlow, 0, 2.18, D * 0.5 + 0.18);
  // Sliding glass door mullions
  for (const mx of [-1.42, 0, 1.42]) {
    addMesh(root, new THREE.BoxGeometry(0.11, 3.65, 1.68), steelMat, mx, 2.18, D * 0.5 + 0.18);
  }
  // Entrance canopy visor
  addMesh(root, new THREE.BoxGeometry(6.4, 0.26, 2.1), ikeaBlue, 0, 4.05, D * 0.5 + 0.92);

  // Huge illuminated blue-and-yellow IKEA facade sign plaque on front & back
  const ikeaSignTex = createSignPlaqueTexture({
    bgHex: '#0058a3',
    borderHex: '#ffdb00',
    text: 'IKEA',
    subText: 'EINRICHTUNGSHAUS · KÖTTBULLAR',
    textHex: '#ffdb00',
    subHex: '#ffffff',
    w: 512,
    h: 176,
  });
  const ikeaSignMat = registerEmissiveMat(
    new THREE.MeshStandardMaterial({
      map: ikeaSignTex,
      emissiveMap: ikeaSignTex,
      emissive: new THREE.Color('#ffd84d'),
      emissiveIntensity: 1.55,
      roughness: 0.3,
    }),
    1.55
  );
  const frontSign = new THREE.Mesh(new THREE.BoxGeometry(5.4, 1.85, 0.22), ikeaSignMat);
  frontSign.position.set(0, 6.05, D * 0.5 - 0.18);
  root.add(frontSign);

  // Upper showroom ribbon windows flanking the entrance
  for (const sideX of [-5.3, 5.3]) {
    addMesh(root, new THREE.BoxGeometry(3.8, 1.75, 0.18), showroomGlow, sideX, 4.35, D * 0.5 - 0.30);
    addMesh(root, new THREE.BoxGeometry(3.96, 0.16, 0.24), steelMat, sideX, 3.45, D * 0.5 - 0.30);
  }

  // Covered shopping-cart corral on left forecourt (-X, +Z)
  addMesh(root, new THREE.BoxGeometry(3.4, 2.25, 1.8), steelMat, -5.2, 1.48, D * 0.5 + 0.55);
  addMesh(root, new THREE.BoxGeometry(3.15, 1.95, 1.58), showroomGlow, -5.2, 1.36, D * 0.5 + 0.56);

  // Tall IKEA pylon totem sign on right forecourt (+X, +Z)
  addMesh(root, new THREE.CylinderGeometry(0.18, 0.22, 8.8, 12), steelMat, 6.6, 4.4, D * 0.5 + 0.75);
  const totemBox = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.15, 0.65), ikeaSignMat);
  totemBox.position.set(6.6, 8.6, D * 0.5 + 0.75);
  root.add(totemBox);
  addMesh(root, new THREE.SphereGeometry(0.24, 10, 8), yellowBeacon, 6.6, 9.35, D * 0.5 + 0.75);

  // 3D Helmut NPC standing right outside the IKEA entrance (+Z) when active player meets 2x 80!
  const helmut = buildHelmutNpcMesh();
  helmut.group.name = 'helmut_ikea_3d_npc';
  helmut.group.position.set(2.15, 0.36, D * 0.5 + 1.55);
  helmut.group.visible = false; // toggled dynamically in update() when active player has >= 2 stats at 80+!
  root.add(helmut.group);

  const fitScale = Math.min(1.04, (targetW * 0.95) / (W + 1.4), (targetD * 0.95) / (D + 2.4));
  root.scale.setScalar(fitScale);

  const update = (tSec, activePlayer) => {
    const s = activePlayer?.stats;
    const count80 = s
      ? [Number(s.kraft) || 0, Number(s.hirn) || 0, Number(s.charme) || 0].filter((v) => v >= 80).length
      : 0;
    const ready = count80 >= 2;
    helmut.group.visible = ready;
    if (ready) {
      helmut.wavePivot.rotation.z = Math.sin(tSec * 6.5) * 0.42 - 0.35;
      helmut.group.rotation.y = Math.sin(tSec * 1.8) * 0.18;
      helmut.ring.scale.setScalar(1 + Math.sin(tSec * 4.2) * 0.08);
    }
  };

  return { group: root, topY: 9.7 * fitScale, update, helmutNpc: helmut.group };
}

// ---------------------------------------------------------------------------
// 3. `Pokécenter / Krankenhaus` (`pokecenter`)
// ---------------------------------------------------------------------------
function buildPokecenterClinic3D(targetW = 12.2, targetD = 8.4) {
  const root = new THREE.Group();
  root.name = 'Wave2_Pokecenter_Krankenhaus';

  const whiteStucco = makePbrMat('stucco_plaster', 0xf8fafc, { roughness: 0.72 });
  const redRoof = makePbrMat('brushed_metal', 0xdc2626, { roughness: 0.34, metalness: 0.18 });
  const slateTrim = makePbrMat('brushed_metal', 0x1e293b, { roughness: 0.42, metalness: 0.45 });
  const stonePlinth = makePbrMat('stone_ashlar', 0xdbeafe, { roughness: 0.82 });
  const clinicGlass = makeEmissiveMat(0xe0f2fe, 0x7dd3fc, 1.55, 0.16);
  const warmWardWin = makeEmissiveMat(0xfff1c9, 0xffb85c, 1.75, 0.2);
  const redCrossGlow = makeEmissiveMat(0xff4d4d, 0xff1e1e, 2.85, 0.18);
  const whiteDomeGlow = makeEmissiveMat(0xffffff, 0xfff7ed, 2.15, 0.2);

  // Plinth + wheelchair-accessible ramp on +X front right
  addMesh(root, new THREE.BoxGeometry(11.2, 0.38, 7.2), stonePlinth, 0, 0.19, 0);
  addMesh(root, new THREE.BoxGeometry(2.8, 0.28, 1.15), stonePlinth, 3.6, 0.16, 4.05, 0.08, 0, -0.07);

  // Central cylindrical Pokécenter rotunda + curved side hospital wings
  addMesh(root, new THREE.CylinderGeometry(3.45, 3.55, 4.5, 24), whiteStucco, 0, 2.6, 0.15);
  addMesh(root, new THREE.BoxGeometry(10.8, 4.1, 5.8), whiteStucco, 0, 2.4, -0.2);

  // Signature crimson Pokécenter dome roof + white Pokéball equatorial band + glowing healing skylight
  addMesh(root, new THREE.BoxGeometry(11.3, 0.55, 6.3), redRoof, 0, 4.65, -0.2);
  const domeGeo = new THREE.SphereGeometry(3.48, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5);
  addMesh(root, domeGeo, redRoof, 0, 4.78, 0.15);
  addMesh(root, new THREE.CylinderGeometry(3.54, 3.54, 0.38, 24), whiteDomeGlow, 0, 4.92, 0.15);
  addMesh(root, new THREE.CylinderGeometry(1.15, 1.35, 0.34, 20), whiteDomeGlow, 0, 8.15, 0.15);

  // Front sliding glass emergency / Pokécenter entrance (+Z)
  addMesh(root, new THREE.BoxGeometry(3.4, 3.0, 0.55), slateTrim, 0, 1.88, 3.45);
  addMesh(root, new THREE.BoxGeometry(3.05, 2.75, 0.62), clinicGlass, 0, 1.82, 3.48);
  addMesh(root, new THREE.BoxGeometry(4.2, 0.24, 1.45), redRoof, 0, 3.48, 3.92);

  // Glowing 3D Red Cross + Pokéball emblem above entrance canopy
  addMesh(root, new THREE.CylinderGeometry(0.88, 0.88, 0.22, 20), whiteDomeGlow, 0, 4.55, 3.65, Math.PI / 2, 0, 0);
  addMesh(root, new THREE.BoxGeometry(1.12, 0.36, 0.28), redCrossGlow, 0, 4.55, 3.72);
  addMesh(root, new THREE.BoxGeometry(0.36, 1.12, 0.28), redCrossGlow, 0, 4.55, 3.72);

  // POKECENTER & KLINIK sign plaque
  const signTex = createSignPlaqueTexture({
    bgHex: '#991b1b',
    borderHex: '#ffffff',
    text: 'POKÉCENTER',
    subText: 'KRANKENHAUS · 100 HP HEILUNG',
    textHex: '#ffffff',
    subHex: '#fde047',
  });
  const signMat = registerEmissiveMat(
    new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: new THREE.Color('#ff8a8a'),
      emissiveIntensity: 1.35,
      roughness: 0.32,
    }),
    1.35
  );
  const sign = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.05, 0.16), signMat);
  sign.position.set(0, 3.92, 4.55);
  root.add(sign);

  // Warm lit clinic ward windows on left & right wings
  for (const wx of [-4.0, -2.55, 2.55, 4.0]) {
    addMesh(root, new THREE.BoxGeometry(1.02, 1.32, 0.16), warmWardWin, wx, 2.45, 2.74);
    addMesh(root, new THREE.BoxGeometry(1.02, 1.32, 0.16), warmWardWin, wx, 2.45, -3.14);
  }

  const fitScale = Math.min(1.02, (targetW * 0.94) / 11.4, (targetD * 0.94) / 8.2);
  root.scale.setScalar(fitScale);
  return { group: root, topY: 8.5 * fitScale, update: null };
}

// ---------------------------------------------------------------------------
// 4. `Kreditstube West „Don Matteo“` (`kredithai_2`)
// ---------------------------------------------------------------------------
function buildKreditstubeWest3D(targetW = 12.0, targetD = 8.4) {
  const root = new THREE.Group();
  root.name = 'Wave2_Kreditstube_West';

  const darkBrick = makePbrMat('brick_course', 0x3b2f2f, { roughness: 0.85 });
  const sandstoneQuoin = makePbrMat('stone_ashlar', 0xa89f91, { roughness: 0.84 });
  const slateMansard = makePbrMat('roof_tile', 0x1e293b, { roughness: 0.8 });
  const brassMat = makePbrMat('brushed_metal', 0xd4af37, { roughness: 0.28, metalness: 0.72 });
  const emeraldAwning = makePbrMat('stucco_plaster', 0x14532d, { roughness: 0.76 });
  const goldWinGlow = makeEmissiveMat(0xffe599, 0xffb326, 1.95, 0.2);
  const emeraldNeon = makeEmissiveMat(0x86efac, 0x22c55e, 2.75, 0.18);

  // Granite foundation + 2-story harbour brick counting house
  addMesh(root, new THREE.BoxGeometry(10.2, 0.42, 6.8), sandstoneQuoin, 0, 0.21, 0);
  addMesh(root, new THREE.BoxGeometry(9.8, 5.2, 6.4), darkBrick, 0, 3.02, 0);
  addMesh(root, new THREE.BoxGeometry(10.1, 0.28, 6.7), sandstoneQuoin, 0, 3.12, 0);

  // Mansard roof + chimney
  addMesh(root, createGableRoofGeo(10.4, 2.15, 7.0, 0), slateMansard, 0, 5.62, 0);
  addMesh(root, new THREE.BoxGeometry(0.82, 1.9, 0.82), darkBrick, 3.4, 6.7, -1.5);

  // Armored mahogany & brass front entrance (+Z) + emerald awning
  addMesh(root, new THREE.BoxGeometry(2.1, 2.65, 0.34), brassMat, 0, 1.72, 3.22);
  addMesh(root, new THREE.BoxGeometry(1.75, 2.45, 0.38), emeraldAwning, 0, 1.65, 3.25);
  addMesh(root, new THREE.BoxGeometry(3.4, 0.42, 1.25), emeraldAwning, 0, 3.28, 3.65, 0.18, 0, 0);

  // Brass-barred glowing teller windows & upper executive windows
  for (const wx of [-3.1, 3.1]) {
    addMesh(root, new THREE.BoxGeometry(1.65, 1.45, 0.16), goldWinGlow, wx, 1.85, 3.22);
    for (const bx of [-0.48, 0, 0.48]) {
      addMesh(root, new THREE.CylinderGeometry(0.035, 0.035, 1.48, 6), brassMat, wx + bx, 1.85, 3.31);
    }
    addMesh(root, new THREE.BoxGeometry(1.45, 1.35, 0.16), goldWinGlow, wx, 4.35, 3.22);
    addMesh(root, new THREE.BoxGeometry(1.45, 1.35, 0.16), goldWinGlow, wx, 4.35, -3.22);
  }
  addMesh(root, new THREE.BoxGeometry(1.55, 1.35, 0.16), goldWinGlow, 0, 4.35, 3.22);

  // Glowing HDR neon KREDIT 10.000 € sign + emerald neon trim bar
  const signTex = createSignPlaqueTexture({
    bgHex: '#052e16',
    borderHex: '#4ade80',
    text: 'KREDIT 10.000 €',
    subText: 'DON MATTEO · SOFORT-INKASSO WEST',
    textHex: '#fde047',
    subHex: '#86efac',
  });
  const signMat = registerEmissiveMat(
    new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: new THREE.Color('#4ade80'),
      emissiveIntensity: 1.55,
      roughness: 0.28,
    }),
    1.55
  );
  const sign = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.22, 0.18), signMat);
  sign.position.set(0, 5.75, 3.35);
  root.add(sign);
  addMesh(root, new THREE.BoxGeometry(9.9, 0.14, 0.18), emeraldNeon, 0, 5.08, 3.28);

  const fitScale = Math.min(1.02, (targetW * 0.94) / 10.5, (targetD * 0.94) / 7.4);
  root.scale.setScalar(fitScale);
  return { group: root, topY: 7.9 * fitScale, update: null };
}

export function buildWave2CustomSpecialBuilding3D(buildingSpec) {
  const id = buildingSpec?.id;
  const targetW = (buildingSpec?.footprintW || 1.3) * 10;
  const targetD = (buildingSpec?.footprintD || 0.92) * 10;
  if (id === 'cafe_schwabing') return buildGanswoandersHexenhaus3D(targetW, targetD);
  if (id === 'helmut_huette') return buildIkeaFiliale3D(targetW, targetD);
  if (id === 'pokecenter') return buildPokecenterClinic3D(targetW, targetD);
  if (id === 'kredithai_2') return buildKreditstubeWest3D(targetW, targetD);
  return null;
}
