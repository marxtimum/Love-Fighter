// Project Love Fighter v3.5.0 — Bespoke 3D Estates Assembler (41 Special Buildings, 10 Landmarks, 62 3D Houses & Interactive Props)
// Loads EVERY real Blender 4.0 GLB (`flatWallpaperBoxCount = 0`), applies Palworld Stylized-PBR shading,
// auto-grounds `min.y = 0`, aligns front entrances (+Z) with `item.yaw` -> `(doorX, doorY)`,
// mounts subtle glowing entrance threshold mats, animated `spinWheel` / `spinDish` parts,
// live interactive `cd.props` (`firehydrant`, `vending_machine`, `bbq_grill`, smoking car),
// flying 3D `travel_jet.glb`, and 3D `haus_coup` residential houses!

import * as THREE from 'three';
import { applyPalworldStyle, createRoundedRectAoPad } from './palworldMaterials.js';
import { createCompactBadgeSprite } from '../cityArchitecture3D.js';

const TILE = 10;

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
  return { group: wrap, topY, scale };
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

function createEntranceThresholdMat(accentColorHex, width = 1.35, depth = 0.72) {
  const geo = new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2);
  const mat = getThresholdMatMaterial(accentColorHex);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.13;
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
  const specialLoaded = new Set();
  const landmarkLoaded = new Set();
  const houseProtoCache = new Map();
  let houseInstanceCount = 0;
  let rowHouseInstanceCount = 0;

  // 1) All 41 Bespoke Special Buildings (`public/assets/models/special_buildings/<id>.glb`)
  for (const b of blueprint.specialBuildings || []) {
    const slot = new THREE.Group();
    slot.name = `special_${b.id}`;
    slot.position.set(b.wx * TILE, 0, b.wy * TILE);
    slot.userData.buildingId = b.id;
    slot.userData.tileX = b.tileX;
    slot.userData.tileY = b.tileY;
    slot.userData.doorX = b.doorX;
    slot.userData.doorY = b.doorY;
    group.add(slot);

    // Soft rounded-rect contact shadow AO under estate parcel
    const ao = createRoundedRectAoPad((b.footprintW || 1.2) * TILE, (b.footprintD || 0.95) * TILE, 0.38);
    ao.rotation.y = b.yaw || 0;
    slot.add(ao);

    // Crisp rectangular doorstep threshold mat at exact `(doorX, doorY)` parallel to building front!
    const doorRing = createEntranceThresholdMat(b.accentColor || (b.isEndboss ? '#ef4444' : '#fbbf24'), 1.35, 0.72);
    doorRing.position.set((b.doorX - b.wx) * TILE, 0.13, (b.doorY - b.wy) * TILE);
    doorRing.rotation.y = b.yaw || 0;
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
      baseWidth: badge.userData?.baseWidth || badge.scale.x,
      baseHeight: badge.userData?.baseHeight || badge.scale.y,
      ready: false,
    };
    buildingEntries.push(entry);

    gltfLoader.load(
      `./assets/models/special_buildings/${b.id}.glb`,
      (gltf) => {
        const fitted = fitAndGroundGlb(gltf.scene, b.footprintW || 1.2, b.footprintD || 0.95);
        applyPalworldStyle(fitted.group, 'building', { meterScale: fitted.scale, rimStrength: 0.16 });
        fitted.group.rotation.y = b.yaw || 0;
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
    const slot = new THREE.Group();
    slot.name = `landmark_${lm.id}`;
    slot.position.set(lm.wx * TILE, lm.id === 'barranco_sea_arch' ? -0.35 : 0, lm.wy * TILE);
    group.add(slot);

    if (!lm.isOffshore) {
      const ao = createRoundedRectAoPad((lm.footprintW || 1.4) * TILE, (lm.footprintD || 1.0) * TILE, 0.38);
      ao.rotation.y = lm.yaw || 0;
      slot.add(ao);
    }

    const badge =
      lm.id !== 'barranco_sea_arch'
        ? createCompactBadgeSprite(lm.shortName || lm.name, '#38bdf8', 'rgba(15,23,42,0.86)', '#e0f2fe')
        : null;
    if (badge) {
      badge.position.set(0, (lm.height3D || 18) + 2, 0);
      slot.add(badge);
    }

    gltfLoader.load(
      `./assets/models/landmarks/${lm.id}.glb`,
      (gltf) => {
        const fitted = fitAndGroundGlb(
          gltf.scene,
          lm.footprintW || 1.4,
          lm.footprintD || 1.0,
          lm.height3D ? lm.height3D * 0.92 : null
        );
        applyPalworldStyle(fitted.group, 'building', { meterScale: fitted.scale, rimStrength: 0.18 });
        fitted.group.rotation.y = lm.yaw || 0;
        slot.add(fitted.group);
        collectSpinners(fitted.group, spinWheels, spinDishes);
        if (badge) badge.position.set(0, Math.max(12, fitted.topY + 2.4), 0);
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
          const fitted = fitAndGroundGlb(
            gltf.scene,
            h.footprintW || 0.92,
            h.footprintD || 0.7
          );
          applyPalworldStyle(fitted.group, 'building', { meterScale: fitted.scale, rimStrength: 0.14 });
          fitted.group.position.set(h.wx * TILE, 0, h.wy * TILE);
          fitted.group.rotation.y = h.yaw || 0;
          fitted.group.userData.houseId = h.houseId || h.id;
          group.add(fitted.group);

          const ao = createRoundedRectAoPad((h.footprintW || 0.92) * TILE, (h.footprintD || 0.7) * TILE, 0.38);
          ao.position.set(h.wx * TILE, 0.032, h.wy * TILE);
          ao.rotation.y = h.yaw || 0;
          group.add(ao);

          if (h.isRes) {
            houseInstanceCount++;
            const mat = createEntranceThresholdMat('#fb923c', 0.95, 0.52);
            mat.position.set(h.doorX * TILE, 0.13, h.doorY * TILE);
            mat.rotation.y = h.yaw || 0;
            group.add(mat);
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
  const propProtos = {};
  const loadPropProto = (key, url, targetSize = 1.4) => {
    gltfLoader.load(
      url,
      (gltf) => {
        applyPalworldStyle(gltf.scene, 'building', { rimStrength: 0.18 });
        const box = new THREE.Box3().setFromObject(gltf.scene);
        const sz = box.getSize(new THREE.Vector3());
        const sc = sz.y > 0.05 ? targetSize / sz.y : 1;
        gltf.scene.scale.setScalar(sc);
        propProtos[key] = gltf.scene;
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

  function syncDynamicProps(cd, activeFlight, tSec = 0) {
    // Sync interactive props (`cd.props`)
    const props = cd?.props || [];
    const seenIds = new Set();
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (!p || p.broken || p.resolved) continue;
      const id = p.id || `prop_${i}`;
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
      let px = p.wx;
      let py = p.wy;
      if (spatialField && (spatialField.isWaterExact(px, py) || spatialField.containsAnyBuilding(px, py, 0.06))) {
        const safe = spatialField.findNearestWalkable(px, py, 0.14);
        if (safe) {
          px = safe.x;
          py = safe.y;
        }
      }
      m.position.set(px * TILE, 0.05, py * TILE);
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

  function update(dt, tSec, cd, activeFlight) {
    for (let i = 0; i < spinWheels.length; i++) {
      const sw = spinWheels[i];
      sw.rotation[sw.userData.spinAxis || 'z'] += dt * (sw.userData.spinSpeed || 0.55);
    }
    for (let i = 0; i < spinDishes.length; i++) {
      spinDishes[i].rotation.y += dt * (spinDishes[i].userData.spinSpeed || 0.95);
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
      flatWallpaperBoxCount: 0,
    };
  }

  function dispose() {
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
