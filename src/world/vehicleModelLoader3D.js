// Project Love Fighter v3.11 — Central 3D Vehicle GLB Loader, Normalizer & Variant Cloner
// Loads each optimized .glb once into a shared Promise cache, clones via SkeletonUtils when
// skinned meshes are present, normalizes scale/grounding/orientation via THREE.Box3, applies
// body-paint color variants cleanly, binds optional wheel meshes, and supports clean dispose().

import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { VEHICLE_REGISTRY, resolveValidVehicleId } from '../core/vehicleRegistry.js';

const SHADOW_HEX = 0x090d16;
const _bundleCache = new Map();

function hasSkinnedMesh(root) {
  let found = false;
  root.traverse((o) => {
    if (o.isSkinnedMesh) found = true;
  });
  return found;
}

export function clearVehicleBundleCache() {
  _bundleCache.clear();
}

export function loadVehicleBundle(loader, rawVehicleId) {
  const carId = resolveValidVehicleId(rawVehicleId, null);
  const cfg = carId ? VEHICLE_REGISTRY[carId] : null;
  if (!cfg) {
    return Promise.reject(new Error(`Unknown vehicle GLB id: ${rawVehicleId}`));
  }
  if (_bundleCache.has(carId)) return _bundleCache.get(carId);

  const p = new Promise((resolve, reject) => {
    loader.load(
      cfg.url,
      (gltf) => {
        // Normalize textures & basic PBR flags once on the cached prototype scene
        const scene = gltf.scene;
        scene.traverse((obj) => {
          if (!obj.isMesh) return;
          if (obj.geometry && !obj.geometry.attributes.normal) {
            obj.geometry.computeVertexNormals();
          }
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (!m) continue;
            if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
            if (m.emissiveMap) m.emissiveMap.colorSpace = THREE.SRGBColorSpace;
          }
        });
        scene.updateMatrixWorld(true);
        const box0 = new THREE.Box3().setFromObject(scene);
        const size0 = new THREE.Vector3();
        const center0 = new THREE.Vector3();
        box0.getSize(size0);
        box0.getCenter(center0);

        resolve({
          carId,
          cfg,
          baseScene: scene,
          isSkinned: hasSkinnedMesh(scene),
          protoSize: size0,
          protoCenter: center0,
          protoMinY: box0.min.y,
        });
      },
      undefined,
      (err) => {
        _bundleCache.delete(carId);
        reject(err);
      }
    );
  });

  _bundleCache.set(carId, p);
  return p;
}

export function instantiateVehicle3D(
  bundle,
  { paintColor = null, withHeadlights = false, showShadow = true, castShadow = true } = {}
) {
  const { baseScene, cfg, carId, isSkinned, protoSize, protoCenter, protoMinY } = bundle;
  const wrapper = new THREE.Group();
  wrapper.name = `Vehicle_${carId}`;

  const root = isSkinned ? SkeletonUtils.clone(baseScene) : baseScene.clone(true);
  const ownedMaterials = [];
  const paintNames = new Set((cfg.paintMaterialNames || []).map((s) => s.toLowerCase()));
  const wantTint = Boolean(paintColor && paintNames.size > 0);
  const tintColor = wantTint ? new THREE.Color(paintColor) : null;

  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = Boolean(castShadow);
    obj.receiveShadow = true;

    const isArr = Array.isArray(obj.material);
    const mats = isArr ? obj.material : [obj.material];
    const nextMats = mats.map((m) => {
      if (!m) return m;
      const matNameLower = String(m.name || '').toLowerCase();
      const shouldTint = wantTint && tintColor && paintNames.has(matNameLower);
      if (shouldTint) {
        const cloned = m.clone();
        cloned.color.copy(tintColor);
        if (cloned.isMeshStandardMaterial) {
          cloned.envMapIntensity = 1.25;
          cloned.metalness = Math.min(0.52, cloned.metalness ?? 0.35);
          cloned.roughness = Math.max(0.22, Math.min(0.45, cloned.roughness ?? 0.28));
        }
        ownedMaterials.push(cloned);
        return cloned;
      }
      if (m.isMeshStandardMaterial && (m.envMapIntensity ?? 1) < 1.15) {
        m.envMapIntensity = 1.25;
      }
      return m;
    });
    if (wantTint) {
      obj.material = isArr ? nextMats : nextMats[0];
    }
  });

  // Strict uniform scaling by THREE.Box3 longest horizontal axis (zero squashing!)
  const targetLen = (cfg.targetLength || 4.4) * (cfg.scaleMultiplier ?? 1.0);
  const maxHoriz = Math.max(0.25, protoSize.x, protoSize.z);
  const scale = targetLen / maxHoriz;
  root.scale.setScalar(scale);

  // Center in X/Z, sit tire bottom exactly at y = 0 (+ optional yOffset)
  root.position.set(
    -protoCenter.x * scale,
    -protoMinY * scale + (cfg.yOffset ?? 0),
    -protoCenter.z * scale
  );

  // Optional per-vehicle orientation override (+X forward in Three.js)
  const orientPivot = new THREE.Group();
  if (cfg.rotationYOffset) {
    orientPivot.rotation.y = cfg.rotationYOffset;
  }
  orientPivot.add(root);
  wrapper.add(orientPivot);

  // Soft ground ambient contact shadow matching scaled vehicle footprint
  const ownedGeometries = [];
  if (showShadow) {
    const shadowW = Math.max(1.2, targetLen * 0.94);
    const shadowD = Math.max(1.0, (cfg.targetWidth || 1.8) * 1.04);
    const sGeo = new THREE.PlaneGeometry(shadowW, shadowD).rotateX(-Math.PI / 2);
    const sMat = new THREE.MeshBasicMaterial({
      color: SHADOW_HEX,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    });
    ownedGeometries.push(sGeo);
    ownedMaterials.push(sMat);
    const contactShadow = new THREE.Mesh(sGeo, sMat);
    contactShadow.position.y = 0.025;
    wrapper.add(contactShadow);
  }

  // Bind optional named wheel nodes if present
  const wheels = [];
  for (const wName of ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR']) {
    const node = root.getObjectByName(wName);
    if (!node || !node.parent) continue;
    const isFront = wName === 'Wheel_FL' || wName === 'Wheel_FR';
    const pivot = new THREE.Group();
    pivot.position.copy(node.position);
    const spin = new THREE.Group();
    node.position.set(0, 0, 0);
    node.parent.add(pivot);
    pivot.add(spin);
    spin.add(node);
    wheels.push({ pivot, spin, front: isFront });
  }

  // Subtle emissive headlight beams for player vehicle
  let headlightGroup = null;
  if (withHeadlights) {
    headlightGroup = new THREE.Group();
    const beamGeo = new THREE.ConeGeometry(0.62, 3.6, 12, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    ownedGeometries.push(beamGeo);
    ownedMaterials.push(beamMat);
    const spread = Math.max(0.45, (cfg.targetWidth || 1.8) * 0.34);
    for (const side of [-spread, spread]) {
      const cone = new THREE.Mesh(beamGeo, beamMat);
      cone.rotation.z = Math.PI / 2;
      cone.position.set(targetLen * 0.5 + 1.75, 0.50, side);
      headlightGroup.add(cone);
    }
    wrapper.add(headlightGroup);
  }

  return {
    group: wrapper,
    carId,
    paintColor: paintColor || cfg.bodyColor,
    wheels,
    headlightGroup,
    isBlenderGlb: true,
    _ownedGeometries: ownedGeometries,
    _ownedMaterials: ownedMaterials,
  };
}

export function disposeVehicleInstance(inst) {
  if (!inst) return;
  if (Array.isArray(inst._ownedGeometries)) {
    for (const g of inst._ownedGeometries) {
      try { g.dispose(); } catch {}
    }
    inst._ownedGeometries.length = 0;
  }
  if (Array.isArray(inst._ownedMaterials)) {
    for (const m of inst._ownedMaterials) {
      try { m.dispose(); } catch {}
    }
    inst._ownedMaterials.length = 0;
  }
}
