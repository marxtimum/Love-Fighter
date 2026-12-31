// Project Love Fighter v3.5.0 — Bespoke 3D Estates Assembler (41 Special Buildings, 10 Landmarks, 62 3D Houses & Interactive Props)
// Loads EVERY real Blender 4.0 GLB (`flatWallpaperBoxCount = 0`), applies Palworld Stylized-PBR shading,
// auto-grounds `min.y = 0`, aligns front entrances (+Z) with `item.yaw` -> `(doorX, doorY)`,
// mounts subtle glowing entrance threshold mats, animated `spinWheel` / `spinDish` parts,
// live interactive `cd.props` (`firehydrant`, `vending_machine`, `bbq_grill`, smoking car),
// flying 3D `travel_jet.glb`, and 3D `haus_coup` residential houses!

import * as THREE from 'three';
import * as HeightField from '../schema/heightField.js';
import {
  createObb,
  obbContainsPoint,
  pointInPolygon,
  projectPointToPolyline,
} from '../spline/splineMath.js';
import {
  applyPalworldStyle,
  attachPalworldRimShader,
  ensureArchitecturalUVs,
  getPalworldSurfaceMaps,
} from './palworldMaterials.js';
import { createCompactBadgeSprite } from '../cityArchitecture3D.js';
import {
  WAVE2_CUSTOM_BUILDING_IDS,
  buildWave2CustomSpecialBuilding3D,
  setWave2BuildingsCityLightIntensity,
} from './wave2Buildings3D.js';
import { getHoneyGraphicsState, onHoneyGraphicsChange } from '../honeyPostProcessing3D.js';

const TILE = 10;

const getBaseElev = (wx, wy, bp) =>
  typeof HeightField.getTerrainBaseElevation === 'function'
    ? HeightField.getTerrainBaseElevation(wx, wy, bp)
    : 0;

const getGroundElev = (wx, wy, bp) =>
  typeof HeightField.getGroundElevation === 'function'
    ? HeightField.getGroundElevation(wx, wy, bp)
    : getBaseElev(wx, wy, bp);

let _sharedBastionWallMat = null;
let _sharedBastionCopingMat = null;

function getFoundationBastionMaterials() {
  if (_sharedBastionWallMat && _sharedBastionCopingMat) {
    return { wallMat: _sharedBastionWallMat, copingMat: _sharedBastionCopingMat };
  }
  const ashlarMaps = getPalworldSurfaceMaps('stone_ashlar');
  _sharedBastionWallMat = new THREE.MeshStandardMaterial({
    color: 0xd8cab2,
    map: ashlarMaps?.map || null,
    bumpMap: ashlarMaps?.bumpMap || null,
    roughnessMap: ashlarMaps?.roughnessMap || null,
    bumpScale: ashlarMaps?.bumpScale ?? 0.095,
    roughness: 0.89,
    metalness: 0.0,
  });
  attachPalworldRimShader(_sharedBastionWallMat, { strength: 0.12, power: 2.9 });

  _sharedBastionCopingMat = new THREE.MeshStandardMaterial({
    color: 0xe6dac4,
    map: ashlarMaps?.map || null,
    bumpMap: ashlarMaps?.bumpMap || null,
    roughnessMap: ashlarMaps?.roughnessMap || null,
    bumpScale: 0.045,
    roughness: 0.84,
    metalness: 0.0,
  });
  attachPalworldRimShader(_sharedBastionCopingMat, { strength: 0.14, power: 2.8 });

  return { wallMat: _sharedBastionWallMat, copingMat: _sharedBastionCopingMat };
}

// 12 perimeter sample points at 100% full footprint (4 corners + 4 edge midpoints + 4 quarter-edge points)
const PERIMETER_12_OFFSETS = [
  [-1.0, -1.0],
  [-0.5, -1.0],
  [0.0, -1.0],
  [0.5, -1.0],
  [1.0, -1.0],
  [1.0, 0.0],
  [1.0, 1.0],
  [0.5, 1.0],
  [0.0, 1.0],
  [-0.5, 1.0],
  [-1.0, 1.0],
  [-1.0, 0.0],
];

function isPointOnAnyPlaza(wx, wy, blueprint) {
  const plazas = blueprint?.plazas || [];
  for (let i = 0; i < plazas.length; i++) {
    const poly = plazas[i]?.polygon || plazas[i];
    if (poly && pointInPolygon(wx, wy, poly)) return true;
  }
  return false;
}

function computeBuildingSeating(wx, wy, footprintW, footprintD, yaw, blueprint, opts = {}) {
  const baseY = getBaseElev(wx, wy, blueprint);
  const hasDoor = Number.isFinite(opts?.doorX) && Number.isFinite(opts?.doorY);
  const doorY = hasDoor ? getBaseElev(opts.doorX, opts.doorY, blueprint) : baseY;
  const onPlaza = Boolean(opts?.onPlaza) || isPointOnAnyPlaza(wx, wy, blueprint);

  const hw = (footprintW || 1.0) * 0.50;
  const hd = (footprintD || 0.8) * 0.50;
  const cy = Math.cos(yaw || 0);
  const sy = Math.sin(yaw || 0);

  let minCornerY = baseY;
  let maxCornerY = baseY;
  let perimSum = 0;

  for (let i = 0; i < PERIMETER_12_OFFSETS.length; i++) {
    const lx = PERIMETER_12_OFFSETS[i][0] * hw;
    const lz = PERIMETER_12_OFFSETS[i][1] * hd;
    const cx = wx + lx * cy + lz * sy;
    const cz = wy - lx * sy + lz * cy;
    const e = getBaseElev(cx, cz, blueprint);
    perimSum += e;
    if (e < minCornerY) minCornerY = e;
    if (e > maxCornerY) maxCornerY = e;
  }

  const avgPerimeterY = perimSum / PERIMETER_12_OFFSETS.length;
  const elevSpread = maxCornerY - minCornerY;

  // When a building's center and front entrance sit on a level terrace/plaza (e.g. helmut_huette on
  // HELMUT_PLAZA at +1.85 m or airport_ost on FLUGPLATZ_DEGGENDORF_PLAZA at 0.00 m), prevent a single
  // rear corner touching a hill bluff behind the building from lifting the front entrance into the air.
  const isLevelEntranceTerrace = Math.abs(baseY - doorY) <= 0.08;
  const effectiveMaxCornerY = isLevelEntranceTerrace
    ? Math.min(maxCornerY, Math.max(baseY, doorY) + 0.14)
    : maxCornerY;

  const isHillside = elevSpread > 0.08 || baseY > 0.20;
  let seatY;
  if (onPlaza && elevSpread <= 0.06) {
    // Flat stone plaza (+0.045 m deck): seat building podium/base flush on the plaza surface
    seatY = Math.max(0, baseY) + 0.042;
  } else if (isHillside) {
    seatY = Math.max(0, baseY - 0.06, effectiveMaxCornerY - 0.14);
  } else {
    seatY = Math.max(0, baseY, effectiveMaxCornerY - 0.08);
  }

  const needsPlinth =
    isHillside ||
    (!onPlaza && seatY > 0.055) ||
    seatY - minCornerY > 0.055;

  return {
    baseY,
    minCornerY,
    maxCornerY,
    avgPerimeterY,
    elevSpread,
    isHillside,
    onPlaza,
    seatY,
    needsPlinth,
  };
}

function pushOutwardQuad(positions, a, b, c, d) {
  positions.push(
    a[0], a[1], a[2],
    b[0], b[1], b[2],
    c[0], c[1], c[2],
    a[0], a[1], a[2],
    c[0], c[1], c[2],
    d[0], d[1], d[2]
  );
}

function buildFrustumRingBand(positions, wBot, dBot, yBot, wTop, dTop, yTop) {
  const hbx = wBot * 0.5;
  const hbz = dBot * 0.5;
  const htx = wTop * 0.5;
  const htz = dTop * 0.5;

  // +Z front face
  pushOutwardQuad(
    positions,
    [-hbx, yBot, hbz],
    [hbx, yBot, hbz],
    [htx, yTop, htz],
    [-htx, yTop, htz]
  );
  // -Z back face
  pushOutwardQuad(
    positions,
    [hbx, yBot, -hbz],
    [-hbx, yBot, -hbz],
    [-htx, yTop, -htz],
    [htx, yTop, -htz]
  );
  // +X right face
  pushOutwardQuad(
    positions,
    [hbx, yBot, hbz],
    [hbx, yBot, -hbz],
    [htx, yTop, -htz],
    [htx, yTop, htz]
  );
  // -X left face
  pushOutwardQuad(
    positions,
    [-hbx, yBot, -hbz],
    [-hbx, yBot, hbz],
    [-htx, yTop, htz],
    [-htx, yTop, -htz]
  );
}

function buildBatteredBastionGeometries(topW, topD, botW, botD, yTop, yBot) {
  // 1) Main battered trapezoidal stone-ashlar frustum (top flush at yTop = +0.04, bottom plunged to yBot)
  const wallPos = [];
  buildFrustumRingBand(wallPos, botW, botD, yBot, topW, topD, yTop);

  // Top cap (+Y)
  const htx = topW * 0.5;
  const htz = topD * 0.5;
  pushOutwardQuad(
    wallPos,
    [-htx, yTop, htz],
    [htx, yTop, htz],
    [htx, yTop, -htz],
    [-htx, yTop, -htz]
  );
  // Bottom cap (-Y)
  const hbx = botW * 0.5;
  const hbz = botD * 0.5;
  pushOutwardQuad(
    wallPos,
    [-hbx, yBot, -hbz],
    [hbx, yBot, -hbz],
    [hbx, yBot, hbz],
    [-hbx, yBot, hbz]
  );

  const wallGeo = new THREE.BufferGeometry();
  wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(wallPos, 3));
  wallGeo.computeVertexNormals();
  ensureArchitecturalUVs(wallGeo, 1.0, 2.2);

  // 2) Subtle beveled sandstone coping ledge (0.14m tall) framing the top rim right beneath the GLB walls
  const copeH = 0.14;
  const yCopeTop = yTop; // +0.04m
  const yCopeUpperBevel = yTop - 0.035;
  const yCopeLowerBevel = yTop - copeH + 0.035;
  const yCopeBot = yTop - copeH; // -0.10m

  const wFlush = topW + 0.02;
  const dFlush = topD + 0.02;
  const wProud = topW + 0.15;
  const dProud = topD + 0.15;
  const tFrac = Math.min(0.2, copeH / Math.max(1.0, yTop - yBot));
  const wUnder = topW + (botW - topW) * tFrac + 0.01;
  const dUnder = topD + (botD - topD) * tFrac + 0.01;

  const copePos = [];
  // Lower corbel chamfer from battered wall out to coping fascia
  buildFrustumRingBand(copePos, wUnder, dUnder, yCopeBot, wProud, dProud, yCopeLowerBevel);
  // Vertical sandstone coping fascia
  buildFrustumRingBand(copePos, wProud, dProud, yCopeLowerBevel, wProud, dProud, yCopeUpperBevel);
  // Upper weather-bevel chamfer back flush to GLB outer wall base
  buildFrustumRingBand(copePos, wProud, dProud, yCopeUpperBevel, wFlush, dFlush, yCopeTop);
  // Top coping seal cap (+Y)
  const hcx = wFlush * 0.5;
  const hcz = dFlush * 0.5;
  pushOutwardQuad(
    copePos,
    [-hcx, yCopeTop + 0.002, hcz],
    [hcx, yCopeTop + 0.002, hcz],
    [hcx, yCopeTop + 0.002, -hcz],
    [-hcx, yCopeTop + 0.002, -hcz]
  );

  const copingGeo = new THREE.BufferGeometry();
  copingGeo.setAttribute('position', new THREE.Float32BufferAttribute(copePos, 3));
  copingGeo.computeVertexNormals();
  ensureArchitecturalUVs(copingGeo, 1.0, 2.2);

  return { wallGeo, copingGeo };
}

function computeSafeBastionDimensions(
  wx,
  wy,
  topW,
  topD,
  seatY,
  minCornerY,
  yaw,
  blueprint,
  localCx = 0,
  localCz = 0
) {
  let plinthH = Math.max(1.8, seatY - minCornerY + 1.45);
  const flare = Math.max(0.8, plinthH * 0.52);
  const botW = topW + flare;
  const botD = topD + flare;

  // Verify the 4 flared outer toe corners also plunge deep below the curved hill mantle
  if (blueprint && Number.isFinite(wx) && Number.isFinite(wy)) {
    const cy = Math.cos(yaw || 0);
    const sy = Math.sin(yaw || 0);
    const hbxU = (botW * 0.5) / TILE;
    const hbzU = (botD * 0.5) / TILE;
    const ocxU = localCx / TILE;
    const oczU = localCz / TILE;
    let minToeY = minCornerY;
    const signs = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    for (let i = 0; i < 4; i++) {
      const lx = ocxU + signs[i][0] * hbxU;
      const lz = oczU + signs[i][1] * hbzU;
      const tx = wx + lx * cy + lz * sy;
      const tz = wy - lx * sy + lz * cy;
      const te = getBaseElev(tx, tz, blueprint);
      if (te < minToeY) minToeY = te;
    }
    plinthH = Math.max(plinthH, seatY - minToeY + 0.75);
  }

  return {
    topW,
    topD,
    botW,
    botD,
    plinthH,
    yTop: 0.04,
    yBot: -plinthH + 0.04,
  };
}

function createFoundationBastion(
  footprintW,
  footprintD,
  seatY,
  minCornerY,
  yaw = 0,
  wx = null,
  wy = null,
  blueprint = null,
  exactBase = null
) {
  const initTopW = exactBase?.lowW ? exactBase.lowW : footprintW * TILE * 0.96;
  const initTopD = exactBase?.lowD ? exactBase.lowD : footprintD * TILE * 0.96;
  const localCx = exactBase?.lowCx ?? 0;
  const localCz = exactBase?.lowCz ?? 0;

  const dims = computeSafeBastionDimensions(
    wx,
    wy,
    initTopW,
    initTopD,
    seatY,
    minCornerY,
    yaw,
    blueprint,
    localCx,
    localCz
  );
  const { wallMat, copingMat } = getFoundationBastionMaterials();
  const { wallGeo, copingGeo } = buildBatteredBastionGeometries(
    dims.topW,
    dims.topD,
    dims.botW,
    dims.botD,
    dims.yTop,
    dims.yBot
  );

  const bastionGroup = new THREE.Group();
  bastionGroup.name = 'foundation_bastion';

  const wallMesh = new THREE.Mesh(wallGeo, wallMat);
  wallMesh.name = 'foundation_bastion_wall';
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  bastionGroup.add(wallMesh);

  const copingMesh = new THREE.Mesh(copingGeo, copingMat);
  copingMesh.name = 'foundation_bastion_coping';
  copingMesh.castShadow = true;
  copingMesh.receiveShadow = true;
  bastionGroup.add(copingMesh);

  const cy = Math.cos(yaw || 0);
  const sy = Math.sin(yaw || 0);
  bastionGroup.position.set(localCx * cy + localCz * sy, 0, -localCx * sy + localCz * cy);
  bastionGroup.rotation.y = yaw || 0;

  return {
    mesh: bastionGroup,
    wallMesh,
    copingMesh,
    plinthH: dims.plinthH,
    wx,
    wy,
    seatY,
    minCornerY,
    yaw,
  };
}

/**
 * Once a GLB loads and is scaled/grounded, locks the stone bastion's top X/Z dimensions and center
 * to 100% of the GLB's actual ground-level outer wall bounding box (`y in [0, 0.6]`), eliminating
 * any overhanging ledge or aspect-ratio mismatch on hills.
 */
function syncBastionToFittedGlb(bastionRecord, fitted, blueprint) {
  if (!bastionRecord || !fitted || !Number.isFinite(fitted.lowW) || !Number.isFinite(fitted.lowD)) {
    return false;
  }
  const { wx, wy, seatY, minCornerY, yaw, wallMesh, copingMesh, mesh: bastionGroup } = bastionRecord;
  const dims = computeSafeBastionDimensions(
    wx,
    wy,
    fitted.lowW,
    fitted.lowD,
    seatY,
    minCornerY,
    yaw,
    blueprint,
    fitted.lowCx,
    fitted.lowCz
  );
  const { wallGeo, copingGeo } = buildBatteredBastionGeometries(
    dims.topW,
    dims.topD,
    dims.botW,
    dims.botD,
    dims.yTop,
    dims.yBot
  );

  const oldWallGeo = wallMesh.geometry;
  const oldCopingGeo = copingMesh.geometry;
  wallMesh.geometry = wallGeo;
  copingMesh.geometry = copingGeo;
  oldWallGeo?.dispose?.();
  oldCopingGeo?.dispose?.();

  const cy = Math.cos(yaw || 0);
  const sy = Math.sin(yaw || 0);
  bastionGroup.position.set(
    fitted.lowCx * cy + fitted.lowCz * sy,
    0,
    -fitted.lowCx * sy + fitted.lowCz * cy
  );
  bastionRecord.plinthH = dims.plinthH;
  return true;
}

function measurePostFitLowWallBox(wrap, fullBox) {
  wrap.updateMatrixWorld(true);
  const fullSz = fullBox.getSize(new THREE.Vector3());
  const fullCtr = fullBox.getCenter(new THREE.Vector3());

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let lowVertCount = 0;
  const tmpV = new THREE.Vector3();

  wrap.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry?.attributes?.position) return;
    const pos = obj.geometry.attributes.position;
    const matW = obj.matrixWorld;
    for (let i = 0; i < pos.count; i++) {
      tmpV.fromBufferAttribute(pos, i).applyMatrix4(matW);
      if (tmpV.y >= -0.08 && tmpV.y <= 0.60) {
        if (tmpV.x < minX) minX = tmpV.x;
        if (tmpV.x > maxX) maxX = tmpV.x;
        if (tmpV.z < minZ) minZ = tmpV.z;
        if (tmpV.z > maxZ) maxZ = tmpV.z;
        lowVertCount++;
      }
    }
  });

  if (lowVertCount < 4 || !Number.isFinite(minX) || !Number.isFinite(minZ)) {
    return {
      lowW: Math.max(1.0, fullSz.x * 0.96),
      lowD: Math.max(1.0, fullSz.z * 0.96),
      lowCx: fullCtr.x,
      lowCz: fullCtr.z,
    };
  }

  const rawW = maxX - minX;
  const rawD = maxZ - minZ;
  const useW = rawW >= fullSz.x * 0.68;
  const useD = rawD >= fullSz.z * 0.68;

  return {
    lowW: Math.max(1.0, useW ? rawW : fullSz.x * 0.94),
    lowD: Math.max(1.0, useD ? rawD : fullSz.z * 0.94),
    lowCx: useW ? (minX + maxX) * 0.5 : fullCtr.x,
    lowCz: useD ? (minZ + maxZ) * 0.5 : fullCtr.z,
  };
}

function fitAndGroundGlb(sceneObj, targetW, targetD, maxScaleH = null) {
  const wrap = new THREE.Group();
  const inner = sceneObj.clone(true);
  wrap.add(inner);

  const box0 = new THREE.Box3().setFromObject(inner);
  const sz = box0.getSize(new THREE.Vector3());
  const ctr = box0.getCenter(new THREE.Vector3());

  // Scale gracefully so the Blender model fills ~94% of its blueprint parcel footprint without ever clipping neighbors!
  const scaleX = sz.x > 0.1 ? (targetW * TILE * 0.94) / sz.x : 1;
  const scaleZ = sz.z > 0.1 ? (targetD * TILE * 0.94) / sz.z : 1;
  let scale = Math.min(scaleX, scaleZ);
  if (!Number.isFinite(scale) || scale <= 0) scale = 1;
  if (maxScaleH && sz.y > 0.1) scale = Math.min(scale, maxScaleH / sz.y);

  inner.scale.setScalar(scale);
  inner.position.set(-ctr.x * scale, -box0.min.y * scale, -ctr.z * scale);

  const box1 = new THREE.Box3().setFromObject(wrap);
  const topY = box1.max.y;
  const lowBox = measurePostFitLowWallBox(wrap, box1);
  return {
    group: wrap,
    topY,
    scale,
    lowW: lowBox.lowW,
    lowD: lowBox.lowD,
    lowCx: lowBox.lowCx,
    lowCz: lowBox.lowCz,
  };
}

function collectSpinners(root, spinWheels, spinDishes) {
  root.traverse((obj) => {
    const nm = String(obj.name || '');
    if (nm.includes('spinWheel') || obj.userData?.spinWheel) {
      obj.userData.spinWheel = true;
      obj.userData.spinAxis = obj.userData.spinAxis || 'z';
      obj.userData.spinSpeed = obj.userData.spinSpeed || 0.55;
      spinWheels.push(obj);
    }
    if (nm.includes('spinDish') || obj.userData?.spinDish) {
      obj.userData.spinDish = true;
      obj.userData.spinAxis = 'y';
      obj.userData.spinSpeed = obj.userData.spinSpeed || 0.95;
      spinDishes.push(obj);
    }
  });
}

const _thresholdMatCache = new Map();

function getThresholdMatMaterial(accentColorHex) {
  const key = String(accentColorHex || '#fbbf24').toLowerCase();
  if (_thresholdMatCache.has(key)) return _thresholdMatCache.get(key);

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 128);

  // Subtle translucent inner doormat fill
  ctx.fillStyle = 'rgba(255, 251, 235, 0.22)';
  ctx.beginPath();
  ctx.roundRect(10, 10, 236, 108, 12);
  ctx.fill();

  // Soft outer glow halo
  ctx.strokeStyle = key;
  ctx.globalAlpha = 0.36;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.roundRect(10, 10, 236, 108, 12);
  ctx.stroke();

  // Crisp glowing rectangular doorstep border frame
  ctx.globalAlpha = 0.88;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(12, 12, 232, 104, 10);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  mat.userData.tex = tex;
  _thresholdMatCache.set(key, mat);
  return mat;
}

function createEntranceThresholdMat(
  accentColorHex,
  width = 1.15,
  depth = 0.58,
  hillConform = null
) {
  const segs = hillConform ? 2 : 1;
  const geo = new THREE.PlaneGeometry(width, depth, segs, segs).rotateX(-Math.PI / 2);
  const mat = getThresholdMatMaterial(accentColorHex);
  const mesh = new THREE.Mesh(geo, mat);
  if (hillConform) {
    const { doorX, doorY, seatY, yaw, blueprint } = hillConform;
    const pos = geo.attributes.position;
    const cy = Math.cos(yaw || 0);
    const sy = Math.sin(yaw || 0);
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i);
      const wDx = (lx * cy + lz * sy) / TILE;
      const wDz = (-lx * sy + lz * cy) / TILE;
      pos.setY(i, getBaseElev(doorX + wDx, doorY + wDz, blueprint) - seatY + 0.12);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  } else {
    mesh.position.y = 0.13;
  }
  mesh.renderOrder = 3;
  return mesh;
}

export function buildLandmarksAndEstates3D(scene, blueprint, gltfLoader, spatialField = null) {
  const group = new THREE.Group();
  group.name = 'Stage2LandmarksAndEstates3D';
  const propsGroup = new THREE.Group();
  propsGroup.name = 'Stage2InteractiveProps3D';
  group.add(propsGroup);

  const buildingEntries = [];
  const spinWheels = [];
  const spinDishes = [];
  const customUpdaters = [];
  const burglaryBeacons = [];
  const unsubHoneyLights = onHoneyGraphicsChange((st) => {
    setWave2BuildingsCityLightIntensity(st.cityLights);
  });
  setWave2BuildingsCityLightIntensity(getHoneyGraphicsState().cityLights);
  const burglaryGemGeo = new THREE.OctahedronGeometry(0.28, 0);
  const burglaryGemReadyMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 2.35,
    roughness: 0.2,
    metalness: 0.35,
  });
  const burglaryGemLockMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    emissive: new THREE.Color(0x334155),
    emissiveIntensity: 0.45,
    roughness: 0.6,
    metalness: 0.2,
  });
  const specialLoaded = new Set();
  const landmarkLoaded = new Set();
  const houseProtoCache = new Map();
  let houseInstanceCount = 0;
  let rowHouseInstanceCount = 0;
  let foundationPlinthCount = 0;
  let bastionSyncedToGlbCount = 0;

  // 1) All 41 Bespoke Special Buildings (`public/assets/models/special_buildings/<id>.glb`)
  for (const b of blueprint.specialBuildings || []) {
    const fw = b.footprintW || 1.2;
    const fd = b.footprintD || 0.95;
    const yaw = b.yaw || 0;
    const seating = computeBuildingSeating(b.wx, b.wy, fw, fd, yaw, blueprint, {
      doorX: b.doorX,
      doorY: b.doorY,
    });
    const { seatY, minCornerY, needsPlinth } = seating;

    const slot = new THREE.Group();
    slot.name = `special_${b.id}`;
    slot.position.set(b.wx * TILE, seatY, b.wy * TILE);
    slot.userData.buildingId = b.id;
    slot.userData.tileX = b.tileX;
    slot.userData.tileY = b.tileY;
    slot.userData.doorX = b.doorX;
    slot.userData.doorY = b.doorY;
    group.add(slot);

    let bastionRecord = null;
    if (needsPlinth) {
      bastionRecord = createFoundationBastion(fw, fd, seatY, minCornerY, yaw, b.wx, b.wy, blueprint);
      slot.add(bastionRecord.mesh);
      foundationPlinthCount++;
    }

    // Subtle doorstep threshold indicator (`1.15m × 0.58m`) right at `(doorX, doorY)` conformed to terrain
    const conformDoor = { doorX: b.doorX, doorY: b.doorY, seatY, yaw, blueprint };
    const doorRing = createEntranceThresholdMat(
      b.accentColor || (b.isEndboss ? '#ef4444' : '#fbbf24'),
      1.15,
      0.58,
      conformDoor
    );
    doorRing.position.set(
      (b.doorX - b.wx) * TILE,
      0,
      (b.doorY - b.wy) * TILE
    );
    doorRing.rotation.y = yaw;
    slot.add(doorRing);

    const badge = createCompactBadgeSprite(
      b.shortName || b.shortLabel || b.name || b.id,
      b.accentColor || '#fbbf24',
      b.isEndboss ? 'rgba(69,10,10,0.92)' : 'rgba(15,23,42,0.9)',
      '#f8fafc'
    );
    badge.position.set(0, 12.5, 0);
    slot.add(badge);

    const entry = {
      id: b.id,
      group: slot,
      doorRing,
      sprite: badge,
      tileX: b.tileX,
      tileY: b.tileY,
      wx: b.wx,
      wy: b.wy,
      doorX: b.doorX,
      doorY: b.doorY,
      seatY,
      baseWidth: badge.userData?.baseWidth || badge.scale.x,
      baseHeight: badge.userData?.baseHeight || badge.scale.y,
      ready: false,
    };
    buildingEntries.push(entry);

    if (WAVE2_CUSTOM_BUILDING_IDS.has(b.id)) {
      const built = buildWave2CustomSpecialBuilding3D(b);
      if (built?.group) {
        built.group.rotation.y = yaw;
        built.group.userData.buildingId = b.id;
        slot.add(built.group);
        badge.position.set(0, Math.max(8.5, (built.topY || 8.5) + 2.1), 0);
        if (typeof built.update === 'function') {
          customUpdaters.push(built.update);
        }
        entry.ready = true;
        specialLoaded.add(b.id);
      }
      continue;
    }

    gltfLoader.load(
      `./assets/models/special_buildings/${b.id}.glb`,
      (gltf) => {
        const fitted = fitAndGroundGlb(gltf.scene, fw, fd);
        if (bastionRecord && syncBastionToFittedGlb(bastionRecord, fitted, blueprint)) {
          bastionSyncedToGlbCount++;
        }
        applyPalworldStyle(fitted.group, 'building', { meterScale: fitted.scale, rimStrength: 0.16 });
        fitted.group.rotation.y = yaw;
        fitted.group.userData.buildingId = b.id;
        slot.add(fitted.group);
        collectSpinners(fitted.group, spinWheels, spinDishes);
        badge.position.set(0, Math.max(8.5, fitted.topY + 2.2), 0);
        entry.ready = true;
        specialLoaded.add(b.id);
      },
      undefined,
      () => {}
    );
  }

  // 2) All 10 Panoramic Landmarks (`public/assets/models/landmarks/<id>.glb`)
  for (const lm of blueprint.landmarks || []) {
    const fw = lm.footprintW || 1.4;
    const fd = lm.footprintD || 1.0;
    const yaw = lm.yaw || 0;
    const isOffshore = Boolean(lm.isOffshore || lm.id === 'barranco_sea_arch');
    const seating = isOffshore
      ? { baseY: -0.35, seatY: -0.35, minCornerY: -0.35, maxCornerY: -0.35, elevSpread: 0, needsPlinth: false }
      : computeBuildingSeating(lm.wx, lm.wy, fw, fd, yaw, blueprint, {
          doorX: lm.doorX ?? lm.wx,
          doorY: lm.doorY ?? lm.wy,
        });

    const slot = new THREE.Group();
    slot.name = `landmark_${lm.id}`;
    slot.position.set(lm.wx * TILE, seating.seatY, lm.wy * TILE);
    group.add(slot);

    let bastionRecord = null;
    if (!isOffshore && seating.needsPlinth && !lm.isPassThroughArch) {
      bastionRecord = createFoundationBastion(
        fw,
        fd,
        seating.seatY,
        seating.minCornerY,
        yaw,
        lm.wx,
        lm.wy,
        blueprint
      );
      slot.add(bastionRecord.mesh);
      foundationPlinthCount++;
    }

    const badge =
      lm.id !== 'barranco_sea_arch'
        ? createCompactBadgeSprite(lm.shortName || lm.name, '#38bdf8', 'rgba(15,23,42,0.86)', '#e0f2fe')
        : null;
    if (badge) {
      badge.position.set(0, (lm.height3D || 18) + 2, 0);
      slot.add(badge);
      buildingEntries.push({
        id: lm.id,
        group: slot,
        doorRing: null,
        sprite: badge,
        tileX: lm.tileX ?? Math.round(lm.wx),
        tileY: lm.tileY ?? Math.round(lm.wy),
        wx: lm.wx,
        wy: lm.wy,
        doorX: lm.wx,
        doorY: lm.wy,
        seatY: seating.seatY,
        baseWidth: badge.userData?.baseWidth || badge.scale.x,
        baseHeight: badge.userData?.baseHeight || badge.scale.y,
        ready: true,
      });
    }

    gltfLoader.load(
      `./assets/models/landmarks/${lm.id}.glb`,
      (gltf) => {
        const fitted = fitAndGroundGlb(
          gltf.scene,
          fw,
          fd,
          lm.height3D ? lm.height3D * 0.92 : null
        );
        // olympiaturm.glb has a built-in -0.25 m foundation skirt (auto-grounded by +0.2524 m in node space).
        // Sink that underground skirt beneath OLYMPIA_CAMPUS_PLAZA (+0.042 m) so the stepped stone podium
        // and front/rear entrance steps sit flush on the plaza rather than floating +0.19 m in the air!
        let skirtOffsetY = 0;
        if (lm.id === 'olympiaturm') {
          skirtOffsetY = -(0.2524 * fitted.scale);
          fitted.group.position.y = skirtOffsetY;
        }
        if (bastionRecord && syncBastionToFittedGlb(bastionRecord, fitted, blueprint)) {
          bastionSyncedToGlbCount++;
        }
        applyPalworldStyle(fitted.group, 'building', { meterScale: fitted.scale, rimStrength: 0.18 });
        fitted.group.rotation.y = yaw;
        slot.add(fitted.group);
        collectSpinners(fitted.group, spinWheels, spinDishes);
        if (badge) badge.position.set(0, Math.max(12, fitted.topY + skirtOffsetY + 2.4), 0);
        landmarkLoaded.add(lm.id);
      },
      undefined,
      () => {}
    );
  }

  // 3) ALL 32 Residential Houses (`Haus-Coup`) + 30 Perimeter Row Houses — 100% real 3D GLBs!
  const allHouses = [
    ...(blueprint.residentialHouses || []).map((h) => ({ ...h, isRes: true })),
    ...(blueprint.rowHouses || []).map((h) => ({ ...h, isRes: false })),
  ];
  const housesByKey = new Map();
  const apronByBuildingId = new Map((blueprint.buildingAprons || []).map((ap) => [ap.buildingId, ap]));
  for (const h of allHouses) {
    const k = h.modelKey || 'house_munich_1';
    if (!housesByKey.has(k)) housesByKey.set(k, []);
    housesByKey.get(k).push(h);
  }
  for (const [modelKey, items] of housesByKey.entries()) {
    gltfLoader.load(
      `./assets/models/houses/${modelKey}.glb`,
      (gltf) => {
        houseProtoCache.set(modelKey, gltf.scene);
        for (const h of items) {
          const fw = h.footprintW || 0.92;
          const fd = h.footprintD || 0.7;
          const yaw = h.yaw || 0;
          const seating = computeBuildingSeating(h.wx, h.wy, fw, fd, yaw, blueprint, {
            doorX: h.doorX,
            doorY: h.doorY,
          });
          const { seatY, minCornerY, needsPlinth } = seating;

          const houseSlot = new THREE.Group();
          houseSlot.position.set(h.wx * TILE, seatY, h.wy * TILE);
          houseSlot.userData.houseId = h.houseId || h.id;
          group.add(houseSlot);

          const fitted = fitAndGroundGlb(gltf.scene, fw, fd);
          if (needsPlinth) {
            const bastion = createFoundationBastion(
              fw,
              fd,
              seatY,
              minCornerY,
              yaw,
              h.wx,
              h.wy,
              blueprint,
              fitted
            );
            houseSlot.add(bastion.mesh);
            foundationPlinthCount++;
            bastionSyncedToGlbCount++;
          }

          applyPalworldStyle(fitted.group, 'building', { meterScale: fitted.scale, rimStrength: 0.14 });
          fitted.group.rotation.y = yaw;
          fitted.group.userData.houseId = h.houseId || h.id;
          houseSlot.add(fitted.group);

          if (h.isRes) {
            houseInstanceCount++;
            // Entrance marker + visual burglary highlight beacon & proximity badge so break-in houses stand out clearly!
            const hid = h.houseId || h.id;
            const ap = apronByBuildingId.get(hid);
            const markX = ap && ap.glbDoorStoop && Number.isFinite(ap.doorX) ? ap.doorX : h.doorX;
            const markY = ap && ap.glbDoorStoop && Number.isFinite(ap.doorY) ? ap.doorY : h.doorY;
            const conformDoor = { doorX: markX, doorY: markY, seatY, yaw, blueprint };
            const mat = createEntranceThresholdMat('#fbbf24', 1.32, 0.68, conformDoor);
            const localMarkX = (markX - h.wx) * TILE;
            const localMarkZ = (markY - h.wy) * TILE;
            mat.position.set(localMarkX, 0, localMarkZ);
            mat.rotation.y = yaw;
            houseSlot.add(mat);

            const gem = new THREE.Mesh(burglaryGemGeo, burglaryGemReadyMat);
            gem.position.set(localMarkX, 1.55, localMarkZ);
            houseSlot.add(gem);

            const hBadge = createCompactBadgeSprite(
              `🔓 ${h.shortLabel || 'Haus-Coup'}`,
              '#fbbf24',
              'rgba(30, 27, 75, 0.92)',
              '#fef08a'
            );
            hBadge.scale.multiplyScalar(0.54);
            const hbW = hBadge.scale.x;
            const hbH = hBadge.scale.y;
            hBadge.position.set(0, Math.max(5.8, fitted.topY + 1.25), 0);
            houseSlot.add(hBadge);

            burglaryBeacons.push({
              houseId: hid,
              slot: houseSlot,
              gem,
              mat,
              badge: hBadge,
              baseW: hbW,
              baseH: hbH,
              phase: houseInstanceCount * 0.85,
            });
          } else {
            rowHouseInstanceCount++;
          }
        }
      },
      undefined,
      () => {}
    );
  }

  // 4) Interactive Street Props (`firehydrant`, `vending_machine`, `bbq_grill`, `travel_jet`)
  const hydrantCollarMat = new THREE.MeshStandardMaterial({
    color: 0x4b5563,
    roughness: 0.72,
    metalness: 0.25,
  });
  attachPalworldRimShader(hydrantCollarMat, { strength: 0.1, power: 2.9 });

  const propProtos = {};
  const loadPropProto = (key, url, targetSize = 1.4) => {
    gltfLoader.load(
      url,
      (gltf) => {
        const inner = gltf.scene.clone(true);
        applyPalworldStyle(inner, 'building', { rimStrength: 0.18 });
        const box = new THREE.Box3().setFromObject(inner);
        const sz = box.getSize(new THREE.Vector3());
        const ctr = box.getCenter(new THREE.Vector3());
        const sc = sz.y > 0.05 ? targetSize / sz.y : 1;
        inner.scale.setScalar(sc);
        inner.position.set(-ctr.x * sc, -box.min.y * sc, -ctr.z * sc);

        const wrap = new THREE.Group();
        wrap.add(inner);

        if (key === 'hydrant') {
          // Buried cast-iron mounting flange collar (-0.16 m .. +0.015 m) so sidewalk hydrants
          // sit 100% watertight on raised outer sidewalks & curbs with zero underside gap.
          const collarGeo = new THREE.CylinderGeometry(0.105, 0.128, 0.175, 10);
          const collar = new THREE.Mesh(collarGeo, hydrantCollarMat);
          collar.position.y = -0.0725;
          collar.castShadow = true;
          collar.receiveShadow = true;
          wrap.add(collar);
        }

        propProtos[key] = wrap;
      },
      undefined,
      () => {}
    );
  };
  loadPropProto('hydrant', './assets/models/props/firehydrant.glb', 1.15);
  loadPropProto('vending', './assets/models/transit/vending_machine.glb', 2.25);
  loadPropProto('burning_grill', './assets/models/transit/bbq_grill.glb', 1.35);
  loadPropProto('travel_jet', './assets/models/transit/travel_jet.glb', 4.6);

  const livePropMeshes = new Map();
  let jetMesh = null;

  const propRoadSplines = blueprint?.roadSplines || [];
  const propParkPaths = blueprint?.parkPaths || [];
  const propPlazaPolys = (blueprint?.plazas || []).filter(Boolean);
  const propHydrantCatalog = blueprint?.fireHydrants || [];
  const propPierObbs = (blueprint?.piers || [])
    .filter((pr) => Number.isFinite(pr?.x) && Number.isFinite(pr?.y))
    .map((pr) => createObb(pr.x, pr.y, pr.width || 0.3, pr.length || 0.9, pr.yaw || 0));
  const propApronObbs = (blueprint?.buildingAprons || [])
    .filter((ap) => Number.isFinite(ap?.cx) && Number.isFinite(ap?.cy))
    .map((ap) => createObb(ap.cx, ap.cy, ap.w || 0.4, ap.d || 0.4, ap.yaw || 0));

  function resolveInteractivePropSurface(wx, wy, kind) {
    const baseE = getBaseElev(wx, wy, blueprint);
    const groundE = getGroundElev(wx, wy, blueprint);

    if (kind === 'smoking_car') {
      return { y: Math.max(baseE, groundE > baseE + 0.2 ? groundE : baseE) + 0.04, yaw: null };
    }

    // Check if seated on a raised sidewalk (including promenade sidewalks like algarve_prom)
    let onSidewalk = Boolean(spatialField && spatialField.isSidewalk(wx, wy));
    let sidewalkYaw = null;
    for (let i = 0; i < propRoadSplines.length; i++) {
      const rd = propRoadSplines[i];
      if (rd.isBridge || rd.style === 'country' || rd.style === 'sand_road' || !rd?._table?.points?.length) {
        continue;
      }
      const sw = rd.sidewalkWidth ?? 0;
      if (sw <= 0.02) continue;
      const hw = rd.halfWidth ?? 0.36;
      const proj = projectPointToPolyline(wx, wy, rd._table.points);
      if (proj.dist >= hw - 0.02 && proj.dist <= hw + sw + 0.035) {
        onSidewalk = true;
        sidewalkYaw = Math.atan2(proj.x - wx, proj.y - wy);
        break;
      }
    }

    if (kind === 'hydrant') {
      for (let i = 0; i < propHydrantCatalog.length; i++) {
        const fh = propHydrantCatalog[i];
        if (Math.hypot((fh.wx ?? fh.x) - wx, (fh.wy ?? fh.y) - wy) < 0.06 && Number.isFinite(fh.yaw)) {
          sidewalkYaw = fh.yaw;
          break;
        }
      }
    }

    if (onSidewalk) {
      // Raised 3D sidewalk deck sits at baseE + 0.06..0.07 m (while getGroundElevation is baseE + 0.14 m).
      // Seat hydrant/vending flange right at +0.07 m on the 3D sidewalk surface!
      const swLift = groundE > baseE + 0.03 ? Math.min(groundE - baseE, 0.072) : 0.07;
      return { y: baseE + swLift, yaw: sidewalkYaw };
    }

    for (let i = 0; i < propPlazaPolys.length; i++) {
      if (pointInPolygon(wx, wy, propPlazaPolys[i]?.polygon || propPlazaPolys[i])) {
        return { y: baseE + 0.045, yaw: sidewalkYaw };
      }
    }

    return { y: baseE + (kind === 'hydrant' ? 0.04 : 0.03), yaw: sidewalkYaw };
  }

  function isGrillLocationForbidden(wx, wy) {
    if (!Number.isFinite(wx) || !Number.isFinite(wy)) return true;
    if (spatialField) {
      if (
        spatialField.isOnRoad(wx, wy) ||
        spatialField.isSidewalk(wx, wy) ||
        spatialField.isWaterExact(wx, wy) ||
        spatialField.containsAnyBuilding(wx, wy, 0.22)
      ) {
        return true;
      }
    }
    for (let i = 0; i < propPlazaPolys.length; i++) {
      if (pointInPolygon(wx, wy, propPlazaPolys[i])) return true;
    }
    for (let i = 0; i < propApronObbs.length; i++) {
      if (obbContainsPoint(propApronObbs[i], wx, wy, 0.18)) return true;
    }
    for (let i = 0; i < propPierObbs.length; i++) {
      if (obbContainsPoint(propPierObbs[i], wx, wy, 0.25)) return true;
    }
    for (let i = 0; i < propRoadSplines.length; i++) {
      const rd = propRoadSplines[i];
      if (!rd?._table?.points?.length) continue;
      const proj = projectPointToPolyline(wx, wy, rd._table.points);
      if (proj.dist < (rd.halfWidth || 0.36) + (rd.sidewalkWidth || 0.18) + 0.25) {
        return true;
      }
    }
    for (let i = 0; i < propParkPaths.length; i++) {
      const pp = propParkPaths[i];
      if (!pp?.points?.length) continue;
      const proj = projectPointToPolyline(wx, wy, pp.points);
      if (proj.dist < (pp.width || 0.16) * 0.5 + 0.22) {
        return true;
      }
    }
    return false;
  }

  function snapCarToRoadShoulder(wx, wy) {
    let best = null;
    for (let i = 0; i < propRoadSplines.length; i++) {
      const rd = propRoadSplines[i];
      if (rd.isBridge || !rd?._table?.points?.length) continue;
      const proj = projectPointToPolyline(wx, wy, rd._table.points);
      if (!best || proj.dist < best.dist) {
        best = { ...proj, road: rd };
      }
    }
    if (!best) return null;
    const hw = best.road.halfWidth || 0.36;
    const shoulderOff = Math.max(0.06, hw - 0.16);
    if (best.dist <= hw - 0.14 && (!spatialField || (!spatialField.isWaterExact(wx, wy) && !spatialField.containsAnyBuilding(wx, wy, 0.08)))) {
      return { x: wx, y: wy, heading: best.road._table.tangents?.[best.segIndex] ? Math.atan2(best.road._table.tangents[best.segIndex].y, best.road._table.tangents[best.segIndex].x) : null };
    }
    const n = best.road._table.normals?.[best.segIndex] || { x: 0, y: 1 };
    const t = best.road._table.tangents?.[best.segIndex] || { x: 1, y: 0 };
    let cx = best.x + n.x * shoulderOff;
    let cy = best.y + n.y * shoulderOff;
    if (spatialField && (spatialField.isWaterExact(cx, cy) || spatialField.containsAnyBuilding(cx, cy, 0.08))) {
      cx = best.x - n.x * shoulderOff;
      cy = best.y - n.y * shoulderOff;
    }
    return {
      x: Number(cx.toFixed(3)),
      y: Number(cy.toFixed(3)),
      heading: Math.atan2(t.y, t.x),
    };
  }

  function syncDynamicProps(cd, activeFlight, tSec = 0) {
    // Sync interactive props (`cd.props`)
    const props = cd?.props || [];
    const seenIds = new Set();
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (!p || p.broken || p.resolved) continue;
      const id = p.id || `prop_${i}`;
      let px = p.wx;
      let py = p.wy;

      // Strict guard: never render burning_grill on/near roads, sidewalks, plazas, aprons, park paths, piers, water or buildings
      if (p.kind === 'burning_grill') {
        if (isGrillLocationForbidden(px, py)) {
          const existing = livePropMeshes.get(id);
          if (existing) existing.visible = false;
          continue;
        }
      } else if (p.kind === 'smoking_car') {
        // Strict guard: keep smoking_car on a valid road spline right-hand lane shoulder (within halfWidth - 0.14)
        const snapped = snapCarToRoadShoulder(px, py);
        if (snapped) {
          px = snapped.x;
          py = snapped.y;
          p.wx = px;
          p.wy = py;
          if (Number.isFinite(snapped.heading)) {
            p.heading = snapped.heading;
          }
        }
      } else if (
        p.kind === 'hydrant' &&
        getBaseElev(px, py, blueprint) > 0.08 &&
        typeof blueprint?.snapHydrantToFlatSidewalk === 'function'
      ) {
        const snappedH = blueprint.snapHydrantToFlatSidewalk(px, py);
        if (snappedH) {
          px = snappedH.x;
          py = snappedH.y;
          p.wx = px;
          p.wy = py;
          p.yaw = snappedH.yaw;
        }
      } else if (
        spatialField &&
        (spatialField.isWaterExact(px, py) ||
          spatialField.containsAnyBuilding(px, py, 0.08) ||
          spatialField.isOnRoad(px, py))
      ) {
        let relocated = null;
        for (let r = 0.28; r <= 1.45 && !relocated; r += 0.18) {
          for (let a = 0; a < 16; a++) {
            const ang = (a / 16) * Math.PI * 2;
            const cx = px + Math.cos(ang) * r;
            const cy = py + Math.sin(ang) * r;
            if (
              !spatialField.isOnRoad(cx, cy) &&
              !spatialField.isWaterExact(cx, cy) &&
              !spatialField.containsAnyBuilding(cx, cy, 0.14)
            ) {
              relocated = { x: Number(cx.toFixed(3)), y: Number(cy.toFixed(3)) };
              break;
            }
          }
        }
        if (relocated) {
          px = relocated.x;
          py = relocated.y;
          p.wx = px;
          p.wy = py;
        }
      }

      seenIds.add(id);
      let m = livePropMeshes.get(id);
      if (!m) {
        const proto = propProtos[p.kind];
        if (!proto) continue;
        m = proto.clone(true);
        propsGroup.add(m);
        livePropMeshes.set(id, m);
      }
      m.visible = true;
      const surf = resolveInteractivePropSurface(px, py, p.kind);
      m.position.set(px * TILE, surf.y, py * TILE);
      if (p.kind === 'smoking_car' && Number.isFinite(p.heading)) {
        m.rotation.y = -p.heading;
      } else if (Number.isFinite(p.yaw)) {
        m.rotation.y = p.yaw;
      } else if (Number.isFinite(surf.yaw)) {
        m.rotation.y = surf.yaw;
      }
    }
    for (const [id, m] of livePropMeshes.entries()) {
      if (!seenIds.has(id)) {
        m.visible = false;
      }
    }

    // Sync active flight `travel_jet.glb` overhead
    if (activeFlight && propProtos.travel_jet) {
      if (!jetMesh) {
        jetMesh = propProtos.travel_jet.clone(true);
        group.add(jetMesh);
      }
      jetMesh.visible = true;
      const u = Math.max(0, Math.min(1, activeFlight.progress ?? 0.5));
      const x = ((activeFlight.fromX ?? 13) + ((activeFlight.toX ?? 23) - (activeFlight.fromX ?? 13)) * u) * TILE;
      const z = ((activeFlight.fromY ?? 14) + ((activeFlight.toY ?? 20) - (activeFlight.fromY ?? 14)) * u) * TILE;
      const y = 12 + Math.sin(u * Math.PI) * 28;
      jetMesh.position.set(x, y, z);
      jetMesh.rotation.y = -Math.atan2((activeFlight.toY ?? 20) - (activeFlight.fromY ?? 14), (activeFlight.toX ?? 23) - (activeFlight.fromX ?? 13));
      jetMesh.rotation.z = Math.sin(tSec * 2.0) * 0.04;
    } else if (jetMesh) {
      jetMesh.visible = false;
    }
  }

  function update(dt, tSec, cd, activeFlight, gameState = null, camera = null) {
    for (let i = 0; i < spinWheels.length; i++) {
      const sw = spinWheels[i];
      sw.rotation[sw.userData.spinAxis || 'z'] += dt * (sw.userData.spinSpeed || 0.55);
    }
    for (let i = 0; i < spinDishes.length; i++) {
      spinDishes[i].rotation.y += dt * (spinDishes[i].userData.spinSpeed || 0.95);
    }
    const activePlayer = gameState?.players?.[gameState.activePlayerIndex ?? 0] || null;
    for (let i = 0; i < customUpdaters.length; i++) {
      customUpdaters[i](tSec, activePlayer, dt);
    }
    if (burglaryBeacons.length > 0) {
      const month = Number(gameState?.roundMonth ?? gameState?.month ?? 1);
      const lastGlobalBurg = Number(activePlayer?.lastBurglaryMonth ?? -99);
      const globalCd = Math.max(0, 3 - (month - lastGlobalBurg));
      for (let i = 0; i < burglaryBeacons.length; i++) {
        const bb = burglaryBeacons[i];
        const houseLast = Number(activePlayer?.burgledHouses?.[bb.houseId] ?? -99);
        const onCooldown = globalCd > 0 || month - houseLast < 3;
        bb.gem.material = onCooldown ? burglaryGemLockMat : burglaryGemReadyMat;
        bb.gem.rotation.y = tSec * 1.9 + bb.phase;
        bb.gem.position.y = 1.48 + Math.sin(tSec * 2.8 + bb.phase) * 0.14;
        if (camera) {
          const dist = camera.position.distanceTo(bb.slot.position);
          const vis = dist < 56;
          bb.badge.visible = vis;
          if (vis) {
            const fade = Math.max(0.18, Math.min(0.95, (56 - dist) / 20));
            bb.badge.material.opacity = onCooldown ? fade * 0.48 : fade;
            const sc = dist < 24 ? 0.85 : 1.0;
            bb.badge.scale.set(bb.baseW * sc, bb.baseH * sc, 1);
          }
        }
      }
    }
    syncDynamicProps(cd, activeFlight, tSec);
  }

  function getStats() {
    return {
      specialBuildingTotal: (blueprint.specialBuildings || []).length,
      specialBuildingGlbsLoaded: specialLoaded.size,
      landmarkTotal: (blueprint.landmarks || []).length,
      landmarkGlbsLoaded: landmarkLoaded.size,
      houseInstanceCount,
      rowHouseInstanceCount,
      foundationPlinthCount,
      foundationBastionCount: foundationPlinthCount,
      bastionSyncedToGlbCount,
      slopedAoPadCount: 0,
      rigid2dPlateCount: 0,
      flatWallpaperBoxCount: 0,
    };
  }

  function dispose() {
    unsubHoneyLights();
    burglaryGemGeo.dispose();
    burglaryGemReadyMat.dispose();
    burglaryGemLockMat.dispose();
    livePropMeshes.clear();
  }

  return {
    group,
    buildingEntries,
    update,
    getStats,
    dispose,
  };
}
